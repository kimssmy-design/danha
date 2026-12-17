// 마당 그림: 계절 배경 + 집(마을 단계) + 가족 + 고양이를 따로 겹쳐 그려요.
// 그림: art/land(배경 4계절) · art/home(집 1~10) · art/snow(겨울 집 1~10)
//       art/decor(계절 장식) · art/people(가족·고양이) · art/outfit_*(옷장 옷)
// 배치 값은 함께 보내주신 yard.js 기준이에요.
import { villageData } from "./store.js";
import { phase } from "./shift.js";
import { yardStage } from "./house.js";
import { decorDone, OUTFITS } from "./closet.js";

const LAND = ["spring", "summer", "autumn", "winter"];
const art = (path) => "art/" + path + ".webp";
// 집 단계별 높이·최대 폭(%) (단계가 오를수록 집이 커져요)
const HOME_H = [43, 47, 46, 49, 63, 65, 70, 72, 76, 79],
  HOME_W = [18, 22, 26, 29, 31, 33, 34, 36, 38, 40];

function img(file, x, h, bottom, cls = "", maxW = 45) {
  return (
    '<img src="' + art(file) + '" alt="" class="' + cls +
    '" style="left:' + x + "%;height:" + h + "%;bottom:" + bottom + "%;max-width:" + maxW + '%">'
  );
}
// 옷장 옷 한 칸 (outfit_*.webp 시트에서 그 사람 칸만)
function suit(o, who, x) {
  const n = o.cells.length,
    i = o.cell ?? o.cells.indexOf(who);
  return (
    '<span class="suit" style="left:' + x + "%;background-image:url(" + art(o.file) +
    ");background-size:" + n * 100 + "% 100%;background-position:" + (n > 1 ? (i * 100) / (n - 1) : 0) + '% 0"></span>'
  );
}
const worn = (who) => OUTFITS.find((o) => o.id === (villageData().wear || {})[who]);

export function yardHTML(s) {
  const stage = yardStage(),
    duty = phase() === "duty",
    mom = worn(0),
    kid = worn("d"),
    dad = worn(1);
  return (
    img("land/" + LAND[s], 50, 100, 0, "vista", 100) +
    // 큰 집은 살짝 왼쪽으로: 좁은 폰(S24·폴드 접은 화면)에서 오른쪽이 잘리지 않게
    img((s === 3 ? "snow/" : "home/") + stage, Math.min(79, 92 - HOME_W[stage - 1] / 2), HOME_H[stage - 1], 17, "building", HOME_W[stage - 1]) +
    // 탐험 아이템 4종을 다 모은 계절 장식
    (decorDone(s) ? img("decor/" + s, 89, 22, 3, "ornament") : "") +
    (mom ? suit(mom, 0, 34) : img("people/mom", 34, 66, 5)) +
    (kid ? suit(kid, "d", 45) : img("people/child", 45, 47, 5)) +
    // 근무 중에는 근무복이 먼저예요
    (duty ? img("people/duty", 56, 69, 5) : dad ? suit(dad, 1, 56) : img("people/dad", 56, 69, 5)) +
    img("people/black", 24, 20, 3) +
    img("people/bengal", 65, 24, 3)
  );
}
// 바뀐 게 있을 때만 다시 그려요 (1분마다 불려도 깜빡이지 않게)
export function paintYard(el, s) {
  const key = JSON.stringify([s, yardStage(), phase() === "duty", decorDone(s), villageData().wear || {}]);
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.innerHTML = yardHTML(s);
}
