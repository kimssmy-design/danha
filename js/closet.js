// 탐험 아이템 · 계절 장식 · 옷장 (커플 옷, 단하 드레스)
// 그림: art/items.webp(5×4), art/decor.webp(2×2), art/outfit_*.webp
import { villageData as state, mutate, data, actor as me } from "./store.js";
import { btn, modal, gem } from "./ui.js";
import { balance } from "./house.js";
import { portrait } from "./village.js";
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
    "<p><small>5분만 탐험하면 1분마다 하나씩, 5분을 채우면 계절 보석(+" + gem + "2)을 찾아요.<br>한 계절 4가지를 가족이 다 모으면 마당에 장식이 생겨요.</small></p>" +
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
const NAMES = { 0: "선영", 1: "현우", d: "단하" };
// 포토존: 지금 입은 옷으로 가족 세 명
function photo() {
  return (
    '<div class="photoZone">' +
    [0, D, 1]
      .map((w) => {
        const o = wearing(w);
        return "<span>" + (o ? figure(o, w, w === D ? 96 : 116) : portrait(w === D ? 2 : w, 48)) + "<small>" + NAMES[w] + "</small></span>";
      })
      .join("") +
    "</div>"
  );
}
export function closet(tab = 0) {
  const list = OUTFITS.filter((o) => (tab ? o.file === "outfit_danha" : o.file !== "outfit_danha")),
    rev = state().revision;
  modal(
    "👗 옷장",
    photo() +
      '<div class="tabs seg" role="group" aria-label="옷 종류">' +
      btn("커플 · 가족 옷", () => closet(0), tab ? "" : "on") +
      btn("단하 드레스", () => closet(1), tab ? "on" : "") +
      '</div><p class="closetWallet">' + gem + " " + balance() + "</p>" +
      '<div class="closetGrid">' +
      list
        .map((o) => {
          const have = owned().includes(o.id),
            on = o.cells.filter((w) => w !== null).every((w) => (state().wear || {})[w] === o.id);
          return (
            // 가족 셋 옷은 그림이 넓어서 한 줄을 다 써요
            '<div class="closetCard' + (on ? " on" : "") + (o.cells.length > 2 ? " full" : "") + '"><div class="figs">' +
            // 그림 칸에 여백이 많아서 크게 그리고 살짝 겹쳐요
            o.cells.filter((w) => w !== null).map((w) => figure(o, w, o.cell != null ? 100 : w === D ? 68 : 84)).join("") +
            "</div><b>" + o.name + "</b><small>" + o.tag + "</small>" +
            (on
              ? btn("벗기", () => dress(o, false, tab, rev), "small")
              : have
                ? btn("입기", () => dress(o, true, tab, rev), "small primary")
                : btn(gem + " " + o.price, () => buy(o, tab, rev), "small")) +
            "</div>"
          );
        })
        .join("") +
      "</div>",
  );
}
async function buy(o, tab, rev) {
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
  closet(tab);
}
async function dress(o, on, tab, rev) {
  await mutate((v) => {
    if (v.revision !== rev) throw Error("옷장을 다시 열어 주세요");
    v.wear ??= {};
    for (const w of o.cells) if (w !== null) v.wear[w] = on ? o.id : null;
  });
  closet(tab);
}
// 단하 탭 위쪽: 지금 입은 드레스의 단하 (누르면 옷장)
export function danhaLook() {
  const o = wearing(D);
  return btn(
    (o ? figure(o, D, 40) : "👗") + "<small>" + (o ? o.name : "옷장") + "</small>",
    () => closet(o?.file === "outfit_danha" || !o ? 1 : 0),
    "danhaLook",
  );
}
