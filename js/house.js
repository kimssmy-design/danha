import { gem } from "./ui.js";
import { villageData as state, mutate } from "./store.js";
import { btn, modal } from "./ui.js";
import { stats, rows, leveling, levelOf, villageXp, xpTo } from "./game.js";
import { testing } from "./mode.js";
import { decorOverlay, closet } from "./closet.js";
import { rooms as roomDecor } from "./rooms.js";
const steps = [1, 5, 10, 15, 20, 30, 40, 50, 70, 100],
  rooms = "거실,주방,단하방,선영방,새 벽지 2탄,새 벽지 3탄,다락방,별채,호숫가,농장".split(",");
const xp = villageXp;
const vlevel = () => leveling(xp(), "village");
export const level = () => Math.min(100, vlevel().level);
// 지금 증축 단계 안에서 얼마나 왔는지 (0~100%)
function progress() {
  const i = stage();
  if (i === steps.length - 1) return 100;
  const v = vlevel();
  return Math.min(
    100,
    (100 * (v.level - steps[i] + v.into / v.need)) / (steps[i + 1] - steps[i]),
  );
}
const stage = () => steps.filter((n) => n <= level()).length - 1;
// 마당 그림에 쓰는 집 단계 1~10
export const yardStage = () => Math.max(1, stage() + 1);
export const balance = () =>
  (state().credit || 0) +
  rows("done").reduce((n, x) => n + (x.gems || 0), 0) +
  rows("bonus").reduce((n, x) => n + x.gems, 0) +
  rows("wish").reduce((n, x) => n + (x.gems || 0), 0) +
  // 5분 탐험을 끝까지 채우면 받는 보석
  rows("find").reduce((n, x) => n + (x.gems || 0), 0) +
  [0, 1].reduce((n, p) => n + 20 * Math.floor(levelOf(p).level / 5), 0) -
  (state().spent || 0);
export function expansion() {
  const i = stage();
  if (i === steps.length - 1) return "<small>모든 공간 개방 완료</small>";
  return `<small>${rooms[i + 1]}까지 ${xpTo(steps[i + 1], xp(), "village")} XP</small><span class="buildTrack"><i style="width:${progress()}%"></i></span>`;
}
export function house(i = stage()) {
  return (
    '<div class="estate" style="background-position:' +
    (i % 2) * 100 +
    "% " +
    Math.floor(i / 2) * 25 +
    '%">' +
    // 탐험 아이템을 다 모은 계절 장식 (마당 왼쪽 아래)
    decorOverlay() +
    "</div>"
  );
}
export function village(i = stage()) {
  modal(
    "우리 마을 · Lv." + level(),
    house(i) +
      '<div class="rline">' +
      btn("◀", () => village((i + 9) % 10)) +
      "<b>Lv." +
      steps[i] +
      " · " +
      rooms[i] +
      (i > stage() ? " 잠김" : " 개방") +
      "</b>" +
      btn("▶", () => village((i + 1) % 10)) +
      "</div><p>공동 경험치 " +
      xp() +
      " XP · " +
      (stage() < 9
        ? "다음 증축까지 " + xpTo(steps[stage() + 1], xp(), "village") + " XP"
        : "마을 완성") +
      '</p><progress max="100" value="' +
      progress() +
      '"></progress><div class="rline">' +
      btn("👗 옷장", () => closet()) +
      btn("🏠 방 꾸미기", () => roomDecor(), "primary") +
      "</div>" +
      (testing
        ? btn("연습용 +10레벨 · 보석 500", async () => {
            await mutate((v) => {
              v.practice = (v.practice || 0) + 1000;
              v.credit = (v.credit || 0) + 500;
            });
            village();
          })
        : ""),
  );
}
