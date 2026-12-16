let promptEvent;
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(console.warn);
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  promptEvent = event;
});
export function installed() {
  return matchMedia("(display-mode: standalone)").matches;
}
export async function install() {
  if (installed()) return;
  if (!promptEvent)
    return alert(
      "Chrome 메뉴 ⋮ → 홈 화면에 추가 → 설치를 선택하세요. PC는 주소창의 설치 아이콘을 눌러 주세요.",
    );
  const event = promptEvent;
  promptEvent = null;
  await event.prompt();
  await event.userChoice;
}
