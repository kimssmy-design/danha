// 맨 위에서 아래로 당기면 새로고침해요.
// (폰의 기본 기능은 화면을 고무줄처럼 늘려서 껐고, 대신 작은 동그라미만 내려와요)
const NEED = 80; // 이만큼 당겼다 놓으면 새로고침
let start = null, dist = 0, el;

function show(d) {
  if (!el) {
    el = document.createElement("div");
    el.className = "pullDot";
    el.setAttribute("aria-hidden", "true");
    el.textContent = "↻";
    document.body.append(el);
  }
  const k = Math.min(1, d / NEED);
  el.style.opacity = k;
  el.style.transform = "translate(-50%," + Math.round(k * 56) + "px) rotate(" + Math.round(k * 270) + "deg)";
  el.classList.toggle("go", d >= NEED);
}
function move(e) {
  if (!start || e.touches.length > 1) return end();
  const t = e.touches[0],
    dy = t.clientY - start.y,
    dx = Math.abs(t.clientX - start.x);
  // 위로 올리거나 옆으로 미는 건 평소대로 스크롤
  if (!dist && (dy <= 0 || dx > dy)) return end();
  if (e.cancelable) e.preventDefault();
  dist = Math.max(0.1, dy);
  show(dist);
}
function end(e) {
  removeEventListener("touchmove", move);
  const go = e?.type === "touchend" && dist >= NEED;
  start = null;
  dist = 0;
  if (!el) return;
  if (go) {
    el.classList.add("spin");
    // 새로고침해도 보던 탭으로 돌아와요
    sessionStorage.backTab = document.querySelector("main").dataset.page || 0;
    location.reload();
  } else show(0);
}
addEventListener("touchstart", (e) => {
  if (scrollY > 0 || e.touches.length > 1 || document.querySelector("dialog[open]") || e.target.closest?.("footer, input, textarea, select")) return;
  start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  dist = 0;
  addEventListener("touchmove", move, { passive: false });
}, { passive: true });
addEventListener("touchend", end);
addEventListener("touchcancel", end);
