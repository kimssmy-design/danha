import { shared } from "./mode.js";
import { gasUrl } from "./calendar-gas.js";
const origin = "https://kimssmy-design.github.io";
export const supported =
  shared &&
  location.origin === origin &&
  location.pathname.startsWith("/danha/");
export const configured =
  /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/.test(
    gasUrl,
  );
const callback = new URLSearchParams(location.hash.slice(1));
export const returned = callback.get("calendar") === "return";
if (returned)
  history.replaceState(null, "", location.pathname + location.search);
let consumed = false;
const base64 = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
const random = () => base64(crypto.getRandomValues(new Uint8Array(32)));
const hash = async (s) =>
  base64(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
  );
async function user() {
  const { getAuth } =
    await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js");
  const u = getAuth().currentUser;
  if (!u) throw Error("등록 기기를 확인해 주세요");
  return u;
}
async function send(u, action, fields = {}) {
  if (!configured)
    throw Error("calendar-gas.js에 본인 GAS 웹 앱 주소를 설정하세요");
  const res = await fetch(gasUrl, {
    method: "POST",
    credentials: "omit",
    redirect: "follow",
    referrerPolicy: "no-referrer",
    headers: { "Content-Type": "text/plain;charset=UTF-8" },
    body: JSON.stringify({ action, ...fields, idToken: await u.getIdToken() }),
    signal: AbortSignal.timeout(35000),
  });
  const result = await res.json().catch(() => {
    throw Error("GAS 웹 앱 배포 권한과 주소를 확인하세요");
  });
  if (
    !res.ok ||
    result.error ||
    (action === "forget"
      ? !result.ok
      : !result.access_token || !(result.expires_in > 0))
  ) {
    const err = Error(
      {
        member: "Firebase 기기 등록과 members 권한을 확인하세요",
        setup: "GAS 스크립트 속성과 Google 리디렉션 주소를 확인하세요",
        temporary: "일시적인 오류입니다. 잠시 후 다시 시도하세요",
        scopes: "달력 목록과 일정 권한을 모두 허용해 주세요",
        reconnect: "자동 연결이 만료됐어요. 다시 승인해 주세요",
        login: "기기 인증을 확인해 주세요",
      }[result.error] || "연결 서버 설정을 확인해 주세요",
    );
    // 화면에서 "다시 시도"와 "다시 승인" 중 무엇을 보여줄지 고를 수 있게 오류 종류를 붙여 둠
    err.code = result.error;
    throw err;
  }
  return result;
}

// ── 액세스 토큰 임시 보관 ──
// 구글 액세스 토큰은 1시간짜리라서, 새로고침할 때마다 GAS를 깨울 필요가 없어요.
// sessionStorage는 앱(탭)을 닫으면 지워져서 localStorage보다 안전해요.
const tokenKey = (u) => prefix(u) + ".token";
function cached(u) {
  try {
    const t = JSON.parse(sessionStorage.getItem(tokenKey(u)) || "null");
    // 만료 2분 전까지만 재사용
    if (t && t.access_token && t.expiresAt - Date.now() > 120000)
      return {
        access_token: t.access_token,
        expires_in: (t.expiresAt - Date.now()) / 1000,
      };
  } catch {}
  return null;
}
function keep(u, session) {
  sessionStorage.setItem(
    tokenKey(u),
    JSON.stringify({
      access_token: session.access_token,
      expiresAt: Date.now() + session.expires_in * 1000,
    }),
  );
}
// 구글이 토큰을 거절(401)했을 때 임시 보관한 토큰을 버림
export async function drop() {
  try {
    sessionStorage.removeItem(tokenKey(await user()));
  } catch {}
}
const prefix = (u) => "danha.gas.v1." + u.uid;
export async function begin(client_id, scope) {
  if (!configured) throw Error("GAS 주소가 필요해요");
  const u = await user();
  const state = random(),
    verifier = random();
  localStorage.setItem(
    prefix(u) + ".pending",
    JSON.stringify({ state, verifier, time: Date.now() }),
  );
  const params = new URLSearchParams({
    client_id,
    scope,
    redirect_uri: origin + "/danha/oauth.html",
    response_type: "code",
    access_type: "offline",
    prompt: "consent select_account",
    state,
    code_challenge: await hash(verifier),
    code_challenge_method: "S256",
  });
  location.assign("https://accounts.google.com/o/oauth2/v2/auth?" + params);
}
export async function resume() {
  const u = await user(),
    name = prefix(u);
  if (returned && !consumed) {
    consumed = true;
    const pending = JSON.parse(
      localStorage.getItem(name + ".pending") || "null",
    );
    localStorage.removeItem(name + ".pending");
    if (
      !callback.get("code") ||
      !pending ||
      pending.state !== callback.get("state") ||
      Date.now() - pending.time > 900000
    )
      throw Error("연결이 취소되었거나 만료됐어요");
    const session = await send(u, "exchange", {
      code: callback.get("code"),
      verifier: pending.verifier,
    });
    callback.delete("code");
    localStorage.setItem(name, "on");
    // 고른 달력(.picks)은 지우지 않아요. 다시 승인해도 달력 선택이 그대로 유지돼요.
    // (다른 계정으로 승인하면 달력 ID가 달라서 자동으로 맞지 않으니 안전해요)
    keep(u, session);
    return { ...session, first: true };
  }
  if (localStorage.getItem(name) !== "on") return null;
  const saved = cached(u);
  if (saved) return saved;
  try {
    const session = await send(u, "refresh");
    keep(u, session);
    return session;
  } catch (e) {
    // 서버에 저장된 열쇠가 만료됨 → 계속 재시도해도 소용없으니 자동 연결 표시를 끔
    if (e.code === "reconnect") {
      localStorage.removeItem(name);
      sessionStorage.removeItem(tokenKey(u));
    }
    throw e;
  }
}
export async function forget() {
  const u = await user(),
    k = prefix(u);
  await send(u, "forget");
  for (const suffix of ["", ".picks", ".pending"])
    localStorage.removeItem(k + suffix);
  sessionStorage.removeItem(tokenKey(u));
}
export async function remember(active) {
  const u = await user();
  const picks = await Promise.all(
    active.map(async (c) => ({ slot: c.slot, key: await hash(u.uid + c.id) })),
  );
  localStorage.setItem(prefix(u) + ".picks", JSON.stringify(picks));
}
export async function restore(lists, who) {
  const u = await user(),
    saved = JSON.parse(localStorage.getItem(prefix(u) + ".picks") || "[]");
  if (!saved.length) return [];
  const result = [];
  for (const c of lists) {
    const h = await hash(u.uid + c.id);
    const choice = saved.find(
      (s) => s.key === h && (who === 0 ? [0, 1, 2] : [1]).includes(s.slot),
    );
    if (choice && ["reader", "writer", "owner"].includes(c.accessRole))
      result.push({
        slot: choice.slot,
        id: c.id,
        write: c.accessRole !== "reader",
      });
  }
  return result;
}
