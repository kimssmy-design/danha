// 게임 손맛 효과: 수확(톡 튀어 오르기) · 아이템 획득 알림(왼쪽 아래 나무 칸)
// 모두 1초 안팎으로 짧게, 누르는 걸 막지 않아요 (pointer-events 없음).
import { esc } from "./ui.js";
import { pluck } from "./audio.js";

// ── 앱에 있던 도트 그림을 그대로 쓰는 장소 아이콘 ──
const sheet = (file, x, y, size) => "background:url(art/" + file + ".webp) " + x + " " + y + " / " + size + " no-repeat";
const one = (file) => sheet(file, "50%", "50%", "contain");
export const ROOM_ICON = {
  kitchen: sheet("icons", "0%", "50%", "300% 300%"),
  laundry: sheet("chores", "0%", "0%", "300% 200%"),
  living: one("living/sofa_2"),
  bath: one("bath"),
  cat: sheet("cats", "0%", "0%", "300% 200%"),
  danha: sheet("icons", "50%", "50%", "300% 300%"),
  etc: sheet("chores", "50%", "100%", "300% 200%"),
  all: sheet("icons", "0%", "0%", "300% 300%"),
  dishes: sheet("chores", "50%", "0%", "300% 200%"),
  star: sheet("chores", "100%", "100%", "300% 200%"),
  ledger: sheet("icons", "100%", "0%", "300% 300%"),
  care: sheet("icons", "0%", "100%", "300% 300%"),
};
export const sprite = (k) => '<i class="rgIcon" aria-hidden="true" style="' + (ROOM_ICON[k] || ROOM_ICON.star) + '"></i>';

// 마지막으로 누른 버튼 자리 (체크하면 화면이 새로 그려져서 미리 기억해요)
let spot = null;
document.addEventListener(
  "click",
  (e) => {
    const b = e.target.closest?.("button");
    if (!b) return;
    const r = b.getBoundingClientRect();
    spot = [r.left + Math.min(r.width / 2, 40), r.top + r.height / 2];
  },
  true,
);
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// 작물을 뽑듯 그림이 톡 튀어 올랐다가 사라져요
export function harvest(icon) {
  pluck();
  if (calm() || !spot) return;
  const el = document.createElement("div");
  el.className = "harvest";
  el.setAttribute("aria-hidden", "true");
  el.style.left = Math.max(30, Math.min(innerWidth - 30, spot[0])) + "px";
  el.style.top = Math.max(80, spot[1]) + "px";
  el.innerHTML =
    '<span class="hvItem">' + icon + "</span>" +
    [[-26, -20], [24, -26], [-34, 4], [32, 2], [-12, -38], [14, -40]]
      .map(([x, y], i) => '<b style="--x:' + x + "px;--y:" + y + "px;--c:" + ["#ffe27a", "#9ed36a", "#fff"][i % 3] + '"></b>')
      .join("");
  document.body.append(el);
  setTimeout(() => el.remove(), 750);
}

// 왼쪽 아래에 "[그림] 설거지 +10 XP". 연달아 얻으면 위로 쌓여요 (최대 4칸)
export function gain(icon, title, amount, big = false) {
  let box = document.querySelector(".gains");
  if (!box) {
    box = document.createElement("div");
    box.className = "gains";
    box.setAttribute("role", "status");
    document.body.append(box);
  }
  // 아래 고정 메뉴 바로 위에
  box.style.bottom = (document.querySelector("footer")?.offsetHeight || 90) + 8 + "px";
  const el = document.createElement("div");
  el.className = "gain" + (big ? " big" : "");
  el.innerHTML = '<span class="gnIcon">' + icon + "</span><b>" + esc(title) + "</b><em>" + esc(amount) + "</em>";
  box.append(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 250);
  }, big ? 3200 : 2200);
}
