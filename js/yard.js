// 마당 그림: 계절 배경 + 집(마을 단계) + 가족 + 고양이를 따로 겹쳐 그려요.
// 그림: art/land(배경 4계절) · art/home(집 1~10) · art/snow(겨울 집 1~10)
//       art/decor(계절 장식) · art/people(가족·고양이) · art/outfit_*(옷장 옷)
// 배치 값은 함께 보내주신 yard.js 기준이에요.
import { villageData } from "./store.js";
import { phase } from "./shift.js";
import { yardStage } from "./house.js";
import { decorDone, danhaArt } from "./closet.js";

const LAND = ["spring", "summer", "autumn", "winter"];
const art = (path) => "art/" + path + ".webp";

function img(file, x, h, bottom, cls = "", maxW = 45) {
  return (
    '<img src="' + art(file) + '" alt="" class="' + cls +
    '" style="left:' + x + "%;height:" + h + "%;bottom:" + bottom + "%;max-width:" + maxW + '%">'
  );
}
// 가족 그림은 같은 크기(1900×900)의 투명 레이어를 사람별로 겹쳐요 (art/holding)
//  cats = 고양이 둘 · mom_* / dad_* / kid_* = 사람별 옷 · danha_0~7 = 단하 기본·드레스
//  h1~4_0~7 = 단하 헤어 4종 × 기본·드레스
//  옷장에서 입힌 옷이 사람마다 따로 반영돼요 (섞어 입어도 손 위치가 맞아요)
const wear = () => villageData().wear || {};
const MOM = { spring: "mom_spring", autumn: "mom_autumn", family: "mom_family" },
  DAD = { summer: "dad_summer", winter: "dad_winter", family: "dad_family" },
  KID = { spring: "kid_spring", summer: "kid_summer", autumn: "kid_autumn", winter: "kid_winter", family: "kid_family" };
function layers(duty) {
  const w = wear(),
    kid = KID[w.d] || danhaArt(),
    // 새 헤어는 길어서 엄마·아빠 손을 가리지 않게 단하를 먼저(뒤에) 그려요
    back = /^h\d/.test(kid);
  return [
    "cats",
    ...(back ? [kid] : []),
    MOM[w[0]] || "mom_base",
    // 근무 중에는 근무복이 먼저예요
    duty ? "dad_duty" : DAD[w[1]] || "dad_base",
    // 손은 엄마·아빠 손 위로: 같은 드레스의 기본 그림에서 팔만 보여줘요 (css .hands)
    back ? danhaArt(0) : kid,
  ];
}
export function yardHTML(s) {
  const stage = yardStage(),
    duty = phase() === "duty";
  return (
    img("land/" + LAND[s], 50, 100, 0, "vista", 100) +
    // B안: 집은 가족 바로 뒤 가운데에 크게 (단계가 오르면 그림 자체가 더 웅장해져요)
    img((s === 3 ? "snow/" : "home/") + stage, 50, 92, 32, "building", 100) +
    // 탐험 아이템 4종을 다 모은 계절 장식
    (decorDone(s) ? img("decor/" + s, 86, 30, 4, "ornament") : "") +
    // 근무 중에는 아빠가 근무복, 단하는 옷장에서 입힌 드레스
    '<div class="family">' +
    layers(duty).map((n, i, l) => '<img src="' + art("holding/" + n) + '" alt=""' + (i === l.length - 1 && /^h\d/.test(l[1]) ? ' class="hands"' : "") + ">").join("") +
    "</div>"
  );
}
// 바뀐 게 있을 때만 다시 그려요 (1분마다 불려도 깜빡이지 않게)
export function paintYard(el, s) {
  const key = JSON.stringify([s, yardStage(), decorDone(s), layers(phase() === "duty")]);
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.innerHTML = yardHTML(s);
}
