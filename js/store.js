import { catalog } from "./catalog.js";
import { shared, key } from "./mode.js";
import { edit } from "./offline.js";
import { firebaseConfig, ENTRIES_COLLECTION } from "./config.js";
export const demo = !shared;
export let me,
  data = [];
let db,
  F,
  refresh,
  uid,
  cache = {};
const collections = ["entries", "items", "claims", "weeks", "targets"];
const PHOTO = "photo_";
const channel =
  demo && typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel(key)
    : null;
if (channel)
  channel.onmessage = async () => {
    if (refresh) {
      data = await edit((v) => v);
      refresh();
    }
  };
export async function local(user, draw) {
  actor = me = user;
  refresh = draw;
  data = await edit((v) => v ?? catalog);
  draw();
}
export async function connect(register, draw, error) {
  refresh = draw;
  const sdk = (n) =>
    import("https://www.gstatic.com/firebasejs/11.10.0/firebase-" + n + ".js");
  const [A, B, C] = await Promise.all(["app", "auth", "firestore"].map(sdk));
  F = C;
  const app = A.initializeApp(firebaseConfig),
    auth = B.getAuth(app);
  db = F.getFirestore(app);
  await auth.authStateReady();
  uid = (auth.currentUser || (await B.signInAnonymously(auth)).user).uid;
  const member = await F.getDocFromServer(F.doc(db, "members", uid));
  if (!member.exists() || ![0, 1].includes(member.data().who))
    return register(uid);
  actor = me = member.data().who;
  localStorage.danhaUser = me;
  await F.runTransaction(db, async (tx) => {
    const marker = F.doc(db, "items", "home-initialized");
    if ((await tx.get(marker)).exists()) return;
    for (const { id, c, ...v } of catalog) tx.set(F.doc(db, c, id), v);
    tx.set(marker, { type: "setup" });
  });
  const loaded = new Set();
  for (const c of collections)
    F.onSnapshot(
      // 큰 사진(targets/photo_…)은 빼고 불러와요. 사진을 눌렀을 때 photoOf 가 한 장씩 받아요.
      c === "targets"
        ? F.query(F.collection(db, c), F.where(F.documentId(), "<", PHOTO))
        : F.collection(db, c === "entries" ? ENTRIES_COLLECTION : c),
      { includeMetadataChanges: true },
      (s) => {
        // 처음 한 번은 서버에서 받은 데이터로 시작해요 (빈 캐시로 그리지 않게).
        // 그 뒤로는 내가 방금 저장한 내용(아직 서버 확인 전)도 바로 화면에 반영해요.
        if (!loaded.has(c)) {
          if (s.metadata.fromCache) return;
          loaded.add(c);
        } else if (!s.docChanges().length) return; // 내용 변화 없는 알림은 건너뛰기
        cache[c] = keepPending(c, s.docs.map((d) => ({ ...d.data(), id: d.id, c })));
        if (loaded.size === collections.length) {
          data = Object.values(cache).flat();
          safeDraw();
        }
      },
      error,
    );
}
// 가족 비밀번호로 이 기기를 등록해요 (Firebase 콘솔에 들어가지 않아도 돼요)
// 보안 규칙이 secrets/family 문서의 비밀번호와 같을 때만 등록을 허락해요.
export async function join(who, pin) {
  try {
    await F.setDoc(F.doc(db, "members", uid), { who, pin: String(pin).trim() });
  } catch (e) {
    if (e.code === "permission-denied")
      throw Error("가족 비밀번호가 맞지 않아요. (또는 보안 규칙이 아직 바뀌지 않았어요)");
    throw e;
  }
}
// 화면 그리기에서 오류가 나면 조용히 멈추지 않고 알려줘요
let shown = "";
function safeDraw() {
  try {
    refresh();
  } catch (e) {
    console.error(e);
    if (shown !== e.message) {
      shown = e.message;
      alert("화면을 그리다 문제가 생겼어요: " + e.message);
    }
  }
}
// ── 아직 서버 목록에 안 나타난 내 저장 ──
// 다른 기록의 소식이 먼저 오면 방금 한 체크가 화면에서 풀려 보이던 문제를 막아요.
// 서버 목록에 내 기록이 보이면 지워요. 저장하고 10초가 지나도 안 보이면 (폰의 연결이 조용히 멈춘 것)
// 기록을 잊지 않고, 연결을 새로 한 뒤 서버에 직접 물어봐서 정해요.
const pending = new Map(), // "c/id" → { v: 기록 또는 null(삭제) }
  sending = new Map(); // "c/id" → 저장 중인 약속
function hold(c, id, v) {
  const p = { v };
  pending.set(c + "/" + id, p);
  return {
    ok: () => void setTimeout(() => verify(c, id, p), 10000),
    drop: () => pending.get(c + "/" + id) === p && pending.delete(c + "/" + id),
  };
}
async function verify(c, id, p) {
  const key = c + "/" + id,
    held = () => pending.get(key) === p;
  if (!held()) return; // 서버 목록에 이미 보여요
  // 연결이 계속 안 되면 답이 영영 안 올 수도 있어서, 20초마다 다시 확인해요
  setTimeout(() => verify(c, id, p), 20000);
  await reconnect();
  try {
    const s = await F.getDocFromServer(F.doc(db, c, id));
    if (!held()) return;
    if (!s.exists()) {
      pending.delete(key); // 그 사이 다른 기기에서 취소했어요
      return patch(c, id, null);
    }
    const old = p.v?.revision || 0;
    p.v = s.data();
    if ((p.v.revision || 0) > old) patch(c, id, p.v);
  } catch {
    // 인터넷이 끊긴 동안에는 내 기록을 그대로 보여줘요
  }
}
// 멈춘 연결 새로 하기 (15초에 한 번까지만)
let linkedAt = 0,
  link = Promise.resolve();
function reconnect() {
  if (!db || Date.now() - linkedAt < 15000) return link;
  linkedAt = Date.now();
  const job = (async () => {
    try {
      await F.disableNetwork(db);
    } finally {
      await F.enableNetwork(db);
    }
  })().catch((e) => console.warn(e));
  return (link = Promise.race([job, new Promise((r) => setTimeout(r, 3000))]));
}
// 앱을 30초 넘게 내려 뒀다가 다시 열면 연결을 새로 해서 최신 기록을 받아요
let hiddenAt = 0;
if (shared)
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > 30000) reconnect();
  });
function keepPending(c, list) {
  for (const [key, p] of pending) {
    if (!key.startsWith(c + "/")) continue;
    const id = key.slice(c.length + 1),
      seen = list.find((x) => x.id === id);
    if (p.v && seen && (seen.revision || 0) >= (p.v.revision || 0))
      pending.delete(key);
    else {
      list = list.filter((x) => x !== seen);
      if (p.v) list.push({ ...p.v, id, c });
    }
  }
  return list;
}
// 서버 확인을 기다리지 않고 내 기기 화면에 먼저 반영 (가족 공유 모드)
function patch(c, id, v) {
  if (!cache[c]) return;
  cache[c] = cache[c].filter((x) => x.id !== id);
  if (v) cache[c].push({ ...v, id, c });
  data = Object.values(cache).flat();
  safeDraw();
}
export async function save(row, remove = false, create = false) {
  const { id = crypto.randomUUID(), c = "items", ...v } = row;
  // 일기를 지우면 따로 둔 큰 사진도 함께 지워요
  if (remove && c === "items" && v.big) {
    await save({ ...row, big: false }, true);
    bigs.delete(id);
    return save({ c: "targets", id: PHOTO + id }, true);
  }
  if (demo) {
    data = await edit((data) => {
      const old = data.find((x) => x.id === id && x.c === c);
      if (c === "claims" && old && old.status !== "대기" && !remove)
        throw Error("이미 처리된 신청이에요");
      if (create && old) throw Error("이미 처리됐어요");
      const next = data.filter((x) => x !== old);
      if (!remove) next.push({ ...v, c, id });
      return next;
    });
    channel?.postMessage(1);
    refresh();
    return;
  }
  const ref = F.doc(db, c, id);
  // 내 화면 먼저 바꾸고(바로 반영), 서버 저장은 뒤에서. 실패하면 원래대로 되돌려요.
  if (remove) {
    const old = cache[c]?.find((x) => x.id === id),
      p = hold(c, id, null);
    patch(c, id, null);
    try {
      // 체크가 아직 저장 중이면 끝난 뒤에 지워요 (취소한 체크가 되살아나지 않게)
      await sending.get(c + "/" + id)?.catch(() => {});
      await F.deleteDoc(ref);
      p.drop();
    } catch (e) {
      p.drop();
      if (old) patch(c, id, old);
      throw e;
    }
    return;
  }
  if (c === "entries" && !row.id) v.createdAt = F.serverTimestamp();
  if (c === "targets" || v.type === "response") return F.setDoc(ref, v);
  if (create) {
    // 완료 체크: 서버 확인(트랜잭션)을 기다리지 않고 화면에 바로 반영해요.
    // 다른 기기에서 이미 처리했으면 그 기록이 그대로 남고, 다른 오류면 되돌려요.
    if (cache[c]?.some((x) => x.id === id)) throw Error("이미 처리됐어요");
    const p = hold(c, id, v),
      key = c + "/" + id;
    patch(c, id, v);
    const job = link.then(() => F.runTransaction(db, async (t) => {
      if ((await t.get(ref)).exists()) throw Error("이미 처리됐어요");
      t.set(ref, v);
    }));
    sending.set(key, job);
    try {
      await job;
      p.ok();
    } catch (e) {
      if (e.message === "이미 처리됐어요") {
        p.ok();
        return "dup"; // 다른 기기가 먼저 했어요 → 추가 보상 없음
      }
      p.drop();
      patch(c, id, null);
      throw e;
    } finally {
      if (sending.get(key) === job) sending.delete(key);
    }
    return;
  }
  // 이름(id)을 정해서 저장할 때: 문서가 없으면 새로 만들고, 있으면 고쳐요.
  // (예전엔 "고치기"만 해서, 처음 만드는 기록은 "No document to update" 오류가 났어요)
  return row.id && !["weeks", "claims"].includes(c)
    ? F.setDoc(ref, v, { merge: true })
    : F.setDoc(ref, v);
}

// ── 일기 사진: 작은 사진은 일기에, 큰 사진은 따로 ──
// 일기(items)의 image 에는 목록용 작은 사진만 두고 big: true 로 표시해요.
// 큰 사진은 targets/photo_{일기 id} 에 있어요. (이미 가족만 읽고 쓸 수 있는 자리라 보안 규칙을 바꾸지 않아도 돼요)
const SMALL = 80000, // 이보다 길면 아직 큰 사진이 그대로 들어 있는 일기
  bigs = new Map();
const photoId = (x) => PHOTO + x.id,
  photoRow = (image) => ({ type: "photo", image });
export const hasBig = (x) => !!x.big && (x.image || "").length < SMALL;
export async function photoOf(x) {
  if (!hasBig(x)) return x.image;
  if (demo) return data.find((d) => d.c === "targets" && d.id === photoId(x))?.image || x.image;
  // 상대가 사진을 바꾸면 작은 사진도 달라지니, 그때는 새로 받아요
  if (bigs.get(x.id)?.[0] !== x.image) {
    const s = await F.getDoc(F.doc(db, "targets", photoId(x)));
    if (!s.exists()) return x.image;
    bigs.set(x.id, [x.image, s.data().image]);
  }
  return bigs.get(x.id)[1];
}
// pic: { small, big } 새 사진 · null 사진 지움 · undefined 그대로
export async function saveNote(row, pic) {
  const id = row.id || crypto.randomUUID(),
    v = pic === undefined ? { ...row, id } : { ...row, id, image: pic?.small || "", big: !!pic?.big };
  if (!pic?.big) {
    await save(v);
    if (pic === undefined || !row.big) return;
    bigs.delete(id);
    return save({ c: "targets", id: PHOTO + id }, true);
  }
  if (demo) {
    await save({ c: "targets", id: PHOTO + id, ...photoRow(pic.big) });
    return save(v);
  }
  // 둘 다 저장되거나 둘 다 안 되게 한 번에
  const { id: _, c: __, ...note } = v,
    b = F.writeBatch(db);
  b.set(F.doc(db, "targets", PHOTO + id), photoRow(pic.big));
  b.set(F.doc(db, "items", id), note, { merge: true });
  bigs.set(id, [pic.small, pic.big]);
  try {
    await b.commit();
  } catch (e) {
    bigs.delete(id);
    throw e;
  }
}
// 예전 일기의 큰 사진을 한 장씩 옮겨요. 큰 사진은 글자 하나 바꾸지 않고 그대로 옮기고,
// 옮기기와 작은 사진으로 바꾸기가 한 번에 되어서, 중간에 꺼져도 사진이 없어지지 않아요.
let moving = false;
export async function movePhotos(makeSmall) {
  if (moving) return;
  moving = true;
  try {
    for (const { id, image } of data.filter((x) => x.c === "items" && x.type === "note" && (x.image || "").length >= SMALL)) {
      const small = await makeSmall(image);
      if (small.length >= SMALL) continue;
      if (demo) {
        data = await edit((list) => {
          const old = list.find((x) => x.c === "items" && x.id === id);
          if (old?.image !== image) return list;
          return [
            ...list.filter((x) => x !== old && !(x.c === "targets" && x.id === PHOTO + id)),
            { ...old, image: small, big: true },
            { c: "targets", id: PHOTO + id, ...photoRow(image) },
          ];
        });
        continue;
      }
      const ref = F.doc(db, "items", id);
      await F.runTransaction(db, async (t) => {
        const now = (await t.get(ref)).data();
        if (now?.image !== image) return; // 그 사이 고쳤거나 다른 폰이 먼저 옮겼어요
        t.set(F.doc(db, "targets", PHOTO + id), photoRow(image));
        t.update(ref, { image: small, big: true });
      });
    }
  } catch (e) {
    console.warn(e); // 다음에 앱을 열 때 이어서 해요
  } finally {
    moving = false;
  }
}
// 백업용: 지금 기록 + 따로 둔 큰 사진
export async function everything() {
  if (demo) return data;
  const s = await F.getDocs(F.query(F.collection(db, "targets"), F.where(F.documentId(), ">=", PHOTO)));
  return [...data, ...s.docs.map((d) => ({ ...d.data(), id: d.id, c: "targets" }))];
}

export let actor;
export function villageData() {
  return data.find((x) => x.c === "items" && x.id === "family-rpg") || {};
}
export async function mutate(change) {
  const id = "family-rpg",
    c = "items",
    expected = villageData().revision || 0;
  function apply(old = {}) {
    if ((old.revision || 0) !== expected)
      throw Error("가족이 먼저 변경했어요. 다시 열어 주세요.");
    const v = structuredClone(old);
    delete v.id;
    delete v.c;
    change(v);
    return { ...v, type: "village", revision: expected + 1 };
  }
  if (demo) {
    data = await edit((list) => {
      const old = list.find((x) => x.c === c && x.id === id);
      return [...list.filter((x) => x !== old), { ...apply(old), c, id }];
    });
    channel?.postMessage(1);
  } else {
    const ref = F.doc(db, c, id);
    const result = await F.runTransaction(db, async (t) => {
      const v = apply((await t.get(ref)).data());
      t.set(ref, v);
      return v;
    });
    if ((villageData().revision || 0) < result.revision) {
      hold(c, id, result).ok();
      return patch(c, id, result);
    }
  }
  refresh();
}
