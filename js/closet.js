// 탐험 아이템 · 계절 장식 · 옷장 (커플 옷, 단하 드레스)
// 그림: art/items.webp(5×4), art/decor.webp(2×2), art/outfit_*.webp
import { villageData as state, mutate, data, actor as me } from "./store.js";
import { btn, modal, gem } from "./ui.js";
import { balance } from "./house.js";
import { now } from "./mode.js";

// ── 계절 ──
export function seasonNow() {
  const m = new Date(now() + 9 * 3600000).getUTCMonth() + 1;
  return m >= 3 && m <= 5 ? 0 : m >= 6 && m <= 8 ? 1 : m >= 9 && m <= 11 ? 2 : 3;
}
export const SEASONS = ["봄", "여름", "가을", "겨울"];

// ── 탐험 아이템: "계절-번호" (번호 4 = 계절 보석) ──
export const ITEM_NAMES = [
  ["벚꽃", "새싹", "리본", "딸기", "봄 보석"],
  ["수박", "조개", "해바라기", "열대어", "여름 보석"],
  ["단풍", "도토리", "호박", "버섯", "가을 보석"],
  ["눈송이", "솔방울", "벙어리장갑", "눈사람", "겨울 보석"],
];
// 예전에 이모지로 저장한 기록도 그대로 인정해요
const OLD = [
  ["🌸", "🍀", "🐞", "🌷"],
  ["🐚", "🍉", "🦋", "🌻"],
  ["🍁", "🌰", "🍄", "🍎"],
  ["❄️", "🧣", "🍊", "⛄"],
];
export function code(it) {
  if (/^\d-\d$/.test(it)) return it;
  for (let s = 0; s < 4; s++) {
    const i = OLD[s].indexOf(it);
    if (i >= 0) return s + "-" + i;
  }
  return it === "💎" ? "3-4" : null;
}
// 이번 계절에 찾는 순서 (1분마다 하나, 5분째 계절 보석)
export const seasonCodes = (s = seasonNow()) => [0, 1, 2, 3, 4].map((i) => s + "-" + i);
export function itemIcon(c, size = 32) {
  const [s, i] = c.split("-").map(Number);
  return (
    '<i class="pxItem" role="img" aria-label="' + ITEM_NAMES[s][i] +
    '" style="--sz:' + size + "px;background-position:" + i * 25 + "% " + (s * 100) / 3 + '%"></i>'
  );
}
// 가족이 찾은 아이템 개수 { "3-0": 2, ... }
export function found(p = null) {
  const count = {};
  for (const x of data.filter((x) => x.c === "items" && x.type === "find" && (p === null || x.owner === p)))
    for (const it of x.items || []) {
      const c = code(it);
      if (c) count[c] = (count[c] || 0) + 1;
    }
  return count;
}

// ── 계절 장식: 그 계절 아이템 4종을 가족이 모두 찾으면 마당에 생겨요 ──
export const DECOR_NAMES = ["벚꽃 화분", "해바라기 물뿌리개", "가을 등불", "크리스마스 트리"];
export function decorDone(s, count = found()) {
  return [0, 1, 2, 3].every((i) => count[s + "-" + i]);
}
export function decorIcon(s, size = 48) {
  return (
    '<i class="pxDecor" role="img" aria-label="' + DECOR_NAMES[s] +
    '" style="--sz:' + size + "px;background-position:" + (s % 2) * 100 + "% " + Math.floor(s / 2) * 100 + '%"></i>'
  );
}
// 마을 카드 그림 위에 올리는 이번 계절 장식 (없으면 빈 문자열)
export function decorOverlay() {
  const s = seasonNow();
  return decorDone(s) ? '<span class="yardDecor">' + decorIcon(s, 40) + "</span>" : "";
}

// ── 탐험 가방 ──
export function bag(p = me) {
  const mine = found(p),
    all = found();
  modal(
    "🎒 탐험 가방",
    // 어떻게 모으고 · 어디에 쓰는지 (게임 안내판)
    '<div class="bagHow">' +
      "<div><i>👣</i><b>5분만</b><small>집안일 옆 버튼</small></div><span>▶</span>" +
      "<div><i>" + itemIcon(seasonNow() + "-0", 24) + "</i><b>1분 = 1개</b><small>계절 아이템</small></div><span>▶</span>" +
      "<div><i>💎</i><b>5분 완주</b><small>가족 보석 +2</small></div>" +
      "</div>" +
      '<p class="bagUse">🌲 한 계절 4가지를 가족이 다 모으면 <b>마당 장식</b>이 생겨요 · 💎 보석은 <b>옷장·방 꾸미기</b>에서 써요</p>' +
      [0, 1, 2, 3]
        .map(
          (s) =>
            '<div class="bagRow' + (s === seasonNow() ? " now" : "") + '"><b>' + SEASONS[s] + "</b>" +
            [0, 1, 2, 3, 4]
              .map((i) => {
                const c = s + "-" + i;
                return '<span class="' + (mine[c] ? "" : "none") + '">' + itemIcon(c, 30) + "<small>" + (mine[c] ? "×" + mine[c] : "") + "</small></span>";
              })
              .join("") +
            '<span class="decorSlot ' + (decorDone(s, all) ? "" : "none") + '" title="' + DECOR_NAMES[s] + '">' + decorIcon(s, 34) + "</span></div>",
        )
        .join("") +
      btn("👗 옷장 가기", () => closet(), "wide"),
  );
}

// ── 옷장 ──
// who: 0 선영, 1 현우, "d" 단하 / cells: 그림 칸 순서
const D = "d";
export const OUTFITS = [
  { id: "spring", file: "outfit_spring", name: "벚꽃 원피스", tag: "엄마랑 단하", cells: [0, D], price: 40 },
  { id: "summer", file: "outfit_summer", name: "수박 티셔츠", tag: "아빠랑 단하", cells: [1, D], price: 40 },
  { id: "autumn", file: "outfit_autumn", name: "단풍 니트", tag: "엄마랑 단하", cells: [0, D], price: 40 },
  { id: "winter", file: "outfit_winter", name: "눈사람 스웨터", tag: "아빠랑 단하", cells: [1, D], price: 40 },
  { id: "family", file: "outfit_family", name: "별 멜빵 세트", tag: "가족 셋", cells: [0, D, 1], price: 70 },
  ...["장미", "눈꽃", "나비", "해바라기", "정원", "루비", "달빛"].map((n, i) => ({
    id: "dress" + i,
    file: "outfit_danha",
    name: n + " 드레스",
    tag: "단하",
    cells: Array(7).fill(null).map((_, j) => (j === i ? D : null)),
    cell: i,
    price: 20,
  })),
];
const byId = (id) => OUTFITS.find((o) => o.id === id);
const owned = () => state().closet || [];
export const wearing = (who) => byId((state().wear || {})[who]);

// 한 사람의 옷 그림 (그림 시트에서 그 사람 칸만 보여줘요)
export function figure(o, who, size = 64) {
  const n = o.cells.length,
    i = o.cell ?? o.cells.indexOf(who);
  return (
    '<i class="pxFig" aria-hidden="true" style="--sz:' + size + "px;background-image:url(art/" + o.file +
    ".webp);background-size:" + n * 100 + "% 100%;background-position:" + (n > 1 ? (i * 100) / (n - 1) : 0) + '% 0"></i>'
  );
}
// ── 단하 헤어 (드레스와 따로 골라요) ──
// 그림: art/holding/h{헤어}_{드레스}.webp · 0 = 원래 머리(danha_*)
export const HAIRS = [
  { name: "원래 머리", price: 0 },
  { name: "생머리", price: 10 },
  { name: "웨이브", price: 10 },
  { name: "쁠리에", price: 20 },
  { name: "오로라핑", price: 20 },
  { name: "브라잇하트", price: 20 },
  { name: "라푼젤", price: 20 },
];
const hairNow = () => (HAIRS[state().hair] ? state().hair : 0);
const hairOwned = (h) => !h || (state().hairs || []).includes(h);
// 지금 입은 드레스 번호 (0 = 기본 옷)
const dressNo = () => {
  const m = /^dress(\d)$/.exec((state().wear || {}).d || "");
  return m ? +m[1] + 1 : 0;
};
export const danhaArt = (h = hairNow(), d = dressNo()) => (h ? "h" + h : "danha") + "_" + d;
// 손잡은 단하 그림에서 단하만 크게 (head: 머리만)
const hairFig = (h, d, size, head = "") =>
  '<i class="pxFig pxHair ' + head + '" aria-hidden="true" style="--sz:' + size + "px;background-image:url(art/holding/" + danhaArt(h, d) + '.webp)"></i>';

const NAMES = { 0: "선영", 1: "현우", d: "단하" };
const SEASON_LAND = ["spring", "summer", "autumn", "winter"];
const people = (o) => o.cells.filter((w) => w !== null);
const isOn = (o) => people(o).every((w) => (state().wear || {})[w] === o.id);

// 옷장 = 레트로 게임 "장비 화면"
// 위: 계절 마당 무대에 고른 옷을 미리 입혀 보기 · 가운데: 아이템 칸 · 아래: 버튼 하나
// tab 0 단하 드레스 / 1 커플·가족 옷 / 2 단하 헤어, sel 고른 칸 번호
const tabs = (tab) =>
  '<div class="gTabs" role="tablist">' +
  ["드레스", "헤어", "커플"].map((n, i) => { const t = [0, 2, 1][i]; return btn(n, () => closet(t), t === tab ? "on" : ""); }).join("") +
  '<span class="gWallet">' + gem + " " + balance() + "</span></div>";
const land = () => '<div class="gStage" style="background-image:url(art/land/' + SEASON_LAND[seasonNow()] + '.webp)">';
const cant = (price) => '<button type="button" class="wide gAct" disabled>' + gem + " " + price + " · 보석 " + (price - balance()) + "개 더 모아요</button>";

function hairTab(sel) {
  const rev = state().revision,
    h = sel ?? hairNow(),
    o = HAIRS[h],
    on = h === hairNow(),
    // 커플 옷에는 새 헤어 그림이 없어서 원래 머리로 보여요
    pair = /^(spring|summer|autumn|winter|family)$/.test((state().wear || {}).d || "");
  modal(
    "👗 옷장",
    '<div class="gCloset">' + tabs(2) +
      land() + hairFig(h, dressNo(), 172) + (on ? '<span class="gBadge">하는 중</span>' : "") + "</div>" +
      '<div class="gPlate"><b>' + o.name + "</b><small>" + (pair ? "커플 옷을 벗으면 보여요" : "단하 헤어") + "</small></div>" +
      '<div class="gSlots gHairs" role="listbox" aria-label="헤어 고르기">' +
      HAIRS.map((x, i) =>
        btn(
          '<span class="gThumb">' + hairFig(i, 0, 60, "head") + "</span>" +
            (i === hairNow() ? '<i class="gMark on">★</i>' : hairOwned(i) ? '<i class="gMark">✓</i>' : '<i class="gPrice">' + gem + x.price + "</i>"),
          () => closet(2, i),
          "gSlot" + (i === h ? " sel" : ""),
        ),
      ).join("") +
      "</div>" +
      (on
        ? '<button type="button" class="wide gAct" disabled>지금 이 머리예요 ★</button>'
        : hairOwned(h)
          ? btn("이 머리로 바꾸기 ✨", () => setHair(h, rev), "wide primary gAct")
          : balance() < o.price
            ? cant(o.price)
            : btn(gem + " " + o.price + " 사고 바꾸기", () => setHair(h, rev), "wide primary gAct")) +
      "</div>",
  );
}
async function setHair(h, rev) {
  if (!hairOwned(h) && balance() < HAIRS[h].price) throw Error("보석이 " + (HAIRS[h].price - balance()) + "개 부족해요");
  await mutate((v) => {
    if (v.revision !== rev) throw Error("옷장을 다시 열어 주세요");
    v.hairs ??= [];
    if (h && !v.hairs.includes(h)) {
      v.hairs.push(h);
      v.spent = (v.spent || 0) + HAIRS[h].price;
    }
    v.hair = h;
  });
  closet(2, h);
}

export function closet(tab = 0, sel = null) {
  if (tab === 2) return hairTab(sel);
  const list = OUTFITS.filter((o) => (tab ? o.file !== "outfit_danha" : o.file === "outfit_danha")),
    rev = state().revision;
  // 처음 열면 지금 입은 옷(없으면 첫 칸)을 골라 둬요
  if (sel === null) sel = Math.max(0, list.findIndex(isOn));
  const o = list[sel],
    have = owned().includes(o.id),
    on = isOn(o),
    money = balance(),
    short = o.price - money;
  const stage =
    land() +
    // 새 헤어를 했으면 드레스도 그 머리로 입혀 봐요
    (!tab && hairNow()
      ? hairFig(hairNow(), o.cell + 1, 172)
      : people(o).map((w) => figure(o, w, w === D ? (tab ? 124 : 196) : 150)).join("")) +
    (on ? '<span class="gBadge">입는 중</span>' : "") +
    "</div>" +
    '<div class="gPlate"><b>' + o.name + "</b><small>" + o.tag + "</small></div>";
  const slots =
    '<div class="gSlots' + (tab ? " gPairs" : "") + '" role="listbox" aria-label="옷 고르기">' +
    list
      .map((x, i) =>
        btn(
          '<span class="gThumb">' + people(x).map((w) => figure(x, w, tab ? (w === D ? 64 : 80) : 100)).join("") + "</span>" +
            (isOn(x) ? '<i class="gMark on">★</i>' : owned().includes(x.id) ? '<i class="gMark">✓</i>' : '<i class="gPrice">' + gem + x.price + "</i>"),
          () => closet(tab, i),
          "gSlot" + (i === sel ? " sel" : ""),
        ),
      )
      .join("") +
    "</div>";
  const action = on
    ? btn("벗기", () => dress(o, false, tab, sel, rev), "wide gAct")
    : have
      ? btn("입기 ✨", () => dress(o, true, tab, sel, rev), "wide primary gAct")
      : short > 0
        ? cant(o.price)
        : btn(gem + " " + o.price + " 사고 입기", () => buy(o, tab, sel, rev), "wide primary gAct");
  modal(
    "👗 옷장",
    '<div class="gCloset">' +
      tabs(tab) +
      stage +
      slots +
      action +
      "</div>",
  );
}
async function buy(o, tab, sel, rev) {
  if (balance() < o.price) throw Error("보석이 " + (o.price - balance()) + "개 부족해요");
  await mutate((v) => {
    if (v.revision !== rev) throw Error("옷장을 다시 열어 주세요");
    v.closet ??= [];
    if (v.closet.includes(o.id)) return;
    v.closet.push(o.id);
    v.spent = (v.spent || 0) + o.price;
    // 사자마자 입혀요
    v.wear ??= {};
    for (const w of o.cells) if (w !== null) v.wear[w] = o.id;
  });
  closet(tab, sel);
}
async function dress(o, on, tab, sel, rev) {
  await mutate((v) => {
    if (v.revision !== rev) throw Error("옷장을 다시 열어 주세요");
    v.wear ??= {};
    for (const w of o.cells) if (w !== null) v.wear[w] = on ? o.id : null;
  });
  closet(tab, sel);
}
// 단하 탭 위쪽: 지금 입은 드레스의 단하 (누르면 옷장)
export function danhaLook() {
  const o = wearing(D);
  return btn(
    (o ? figure(o, D, 40) : "👗") + "<small>" + (o ? o.name : "옷장") + "</small>",
    () => closet(o && o.file !== "outfit_danha" ? 1 : 0),
    "danhaLook",
  );
}
