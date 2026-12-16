// GAS 서버에 요청을 보내는 부분
// 구글 로그인은 없어요. 서버가 선영 계정으로 집안일 달력을 대신 읽고 써요.
// 대신 Firebase에 등록된 가족 기기인지 확인하려고 기기 인증 토큰을 함께 보내요.
import { shared } from "./mode.js";
import { gasUrl } from "./calendar-gas.js";

// 가족 공유 모드이고, GAS 주소가 제대로 들어 있을 때만 구글 달력을 써요
export const configured =
  shared &&
  /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/.test(
    gasUrl,
  );

// 서버가 돌려주는 오류 종류 → 화면에 보여줄 말
const messages = {
  member: "등록된 가족 기기가 아니에요. Firebase members를 확인하세요",
  setup: "GAS에서 집안일 달력을 찾지 못했어요. 달력 이름과 Calendar API 추가를 확인하세요",
  conflict: "다른 곳에서 먼저 바뀐 일정이에요. 새로고침해 주세요",
  gone: "이미 삭제된 일정이에요. 새로고침해 주세요",
  request: "요청 내용이 올바르지 않아요",
  temporary: "일시적인 오류예요. 잠시 후 다시 시도하세요",
};

export async function call(action, fields = {}) {
  if (!configured) throw Error("calendar-gas.js에 GAS 웹 앱 주소를 설정하세요");
  const { getAuth } =
    await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js");
  const u = getAuth().currentUser;
  if (!u) throw Error("등록 기기를 확인해 주세요");
  let res;
  try {
    res = await fetch(gasUrl, {
      method: "POST",
      credentials: "omit",
      redirect: "follow",
      referrerPolicy: "no-referrer",
      // text/plain으로 보내야 GAS가 추가 확인 요청(CORS) 없이 받아요
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ action, ...fields, idToken: await u.getIdToken() }),
      signal: AbortSignal.timeout(35000),
    });
  } catch {
    throw Error("인터넷 연결이나 GAS 배포 상태를 확인해 주세요");
  }
  const result = await res.json().catch(() => {
    throw Error("GAS 웹 앱 배포 권한과 주소를 확인하세요");
  });
  if (!res.ok || result.error) {
    const err = Error(messages[result.error] || "연결 서버 설정을 확인해 주세요");
    err.code = result.error;
    throw err;
  }
  return result;
}
