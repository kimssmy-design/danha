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
  for (const c of collections)
    F.onSnapshot(
      F.collection(db, c === "entries" ? ENTRIES_COLLECTION : c),
      { includeMetadataChanges: true },
      (s) => {
        if (s.metadata.fromCache || s.metadata.hasPendingWrites) return;
        cache[c] = s.docs.map((d) => ({ ...d.data(), id: d.id, c }));
        if (Object.keys(cache).length === collections.length) {
          data = Object.values(cache).flat();
          draw();
        }
      },
      error,
    );
}
export async function save(row, remove = false, create = false) {
  const { id = crypto.randomUUID(), c = "items", ...v } = row;
  if (demo) {
    data = await edit((data) => {
      const old = data.find((x) => x.id === id && x.c === c);
      if (c === "claims" && old && old.status !== "대기")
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
  if (remove) return F.deleteDoc(ref);
  if (c === "entries" && !row.id) v.createdAt = F.serverTimestamp();
  if (c === "targets" || v.type === "response") return F.setDoc(ref, v);
  if (create)
    return F.runTransaction(db, async (t) => {
      if ((await t.get(ref)).exists()) throw Error("이미 처리됐어요");
      t.set(ref, v);
    });
  return row.id && !["weeks", "claims"].includes(c) && !create
    ? F.updateDoc(ref, v)
    : F.setDoc(ref, v);
}

export let actor;
export function switchActor() {
  actor = 1 - actor;
  refresh();
}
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
    if ((villageData().revision || 0) < result.revision)
      data = [...data.filter((x) => x !== villageData()), { ...result, c, id }];
  }
  refresh();
}
