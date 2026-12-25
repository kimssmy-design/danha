// 🎺 레벨 업 팡파르: 나무 간판이 내려오고 짧은 음악이 나와요.
// 집안일·일기·가계부 등 무엇으로 올랐든 화면이 새로 그려질 때 레벨을 견줘서 알아채요.
// 누르는 걸 막지 않고 저절로 사라져요. 같은 레벨은 한 번만 축하해요 (완료를 취소했다 다시 해도).
import { actor as me } from "./store.js";
import { levelOf, names } from "./game.js";
import { key } from "./mode.js";
import { portrait } from "./village.js";
import { fanfare } from "./audio.js";

// 앱을 막 열었을 때는 기록을 불러오는 중이라 숫자가 뛸 수 있어서 조용히 맞춰 두기만 해요
let quietUntil = Date.now() + 8000;
export const arm = () => (quietUntil = 0);

export function watchLevel() {
  if (me !== 0 && me !== 1) return;
  const k = key + "-seenLevel" + me,
    seen = +localStorage[k] || 0,
    { level } = levelOf(me);
  if (level <= seen) return;
  localStorage[k] = level;
  if (seen && Date.now() > quietUntil) levelUp(me, level, seen);
}
function levelUp(p, level, from) {
  document.querySelector(".lvUp")?.remove();
  // 5레벨마다 가족 보석 20개 (house.js의 보석 계산과 같아요)
  const gems = 20 * (Math.floor(level / 5) - Math.floor(from / 5));
  const el = document.createElement("div");
  el.className = "lvUp";
  el.setAttribute("role", "status");
  el.innerHTML =
    '<div class="lvSign"><b>레벨 업!</b><p>' + portrait(p, 44) + "<span>" + names[p] + " <strong>Lv." + level + "</strong></span></p>" +
    (gems > 0 ? "<small>💎 가족 보석 +" + gems + "</small>" : "") +
    "</div>" +
    Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return '<i style="--x:' + Math.round(Math.cos(a) * 140) + "px;--y:" + Math.round(Math.sin(a) * 85) + "px;--c:" + ["#ffd34d", "#9ed36a", "#ff9db0", "#8fd3f0"][i % 4] + '"></i>';
    }).join("");
  document.body.append(el);
  // 창이 열려 있어도 그 위에 보이게
  if (el.showPopover) {
    el.popover = "manual";
    el.showPopover();
  }
  fanfare();
  setTimeout(() => el.classList.add("out"), 2500);
  setTimeout(() => el.remove(), 2800);
}
