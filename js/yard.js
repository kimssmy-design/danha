// 마당 그림: 계절 배경 + 집(마을 단계) + 가족 + 고양이를 따로 겹쳐 그려요.
// 그림: art/land(배경 4계절) · art/home(집 1~10) · art/snow(겨울 집 1~10)
//       art/decor(계절 장식) · art/people(가족·고양이) · art/outfit_*(옷장 옷)
// 배치 값은 함께 보내주신 yard.js 기준이에요.
import { villageData } from "./store.js";
import { phase } from "./shift.js";
import { yardStage } from "./house.js";
import { decorDone } from "./closet.js";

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
// 가족 그림은 같은 크기(1900×900)의 투명 레이어를 겹쳐요 (art/holding)
//  parents = 엄마·아빠·고양이, duty = 아빠가 근무복, danha_0 = 기본 옷, danha_1~7 = 드레스
const danhaLayer = () => {
  const id = (villageData().wear || {}).d || "";
  const m = /^dress(\d)$/.exec(id);
  return m ? +m[1] + 1 : 0;
};
export function yardHTML(s) {
  const stage = yardStage(),
    duty = phase() === "duty";
  return (
    img("land/" + LAND[s], 50, 100, 0, "vista", 100) +
    // 큰 집은 살짝 왼쪽으로: 좁은 폰(S24·폴드 접은 화면)에서 오른쪽이 잘리지 않게
    img((s === 3 ? "snow/" : "home/") + stage, Math.min(79, 92 - HOME_W[stage - 1] / 2), HOME_H[stage - 1], 17, "building", HOME_W[stage - 1]) +
    // 탐험 아이템 4종을 다 모은 계절 장식
    (decorDone(s) ? img("decor/" + s, 89, 22, 3, "ornament") : "") +
    // 근무 중에는 아빠가 근무복, 단하는 옷장에서 입힌 드레스
    '<div class="family">' +
    '<img src="' + art(duty ? "holding/duty" : "holding/parents") + '" alt="">' +
    '<img src="' + art("holding/danha_" + danhaLayer()) + '" alt="">' +
    "</div>"
  );
}
// 바뀐 게 있을 때만 다시 그려요 (1분마다 불려도 깜빡이지 않게)
export function paintYard(el, s) {
  const key = JSON.stringify([s, yardStage(), phase() === "duty", decorDone(s), danhaLayer()]);
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.innerHTML = yardHTML(s);
}
