import { gem } from "./ui.js";
import { villageData as state, mutate } from "./store.js";
import { btn, modal, dialog } from "./ui.js";
import { stats, rows, leveling, levelOf, villageXp, xpTo } from "./game.js";
import { testing } from "./mode.js";
import { decorOverlay, closet } from "./closet.js";
import { pieces, findPiece, tier, picture, width, buy, cost } from "./furniture.js";
const steps = [1, 5, 10, 15, 20, 30, 40, 50, 70, 100],
  rooms = "거실 주방 단하방 고양이방 서재 온실 다락방 별채 호숫가 농장".split(
    " ",
  );
const shops =
    "잡화점 목공소 정원상점 고양이상점 장난감점 의상실 마법상점 왕실가구점".split(
      " ",
    ),
  unlock = [1, 5, 10, 15, 20, 25, 30, 50],
  goods = "화분 책장 가로등 캣타워 인형집 드레스 마법석 소파".split(" "),
  prices = [10, 25, 50, 100, 200];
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
const extras = ["기념 액자", "축제 드레스", "별빛 장식", "왕실 장식"];
function inventory() {
  const high = Math.max(
    ...[0, 1].map((p) => levelOf(p).level),
  );
  return [
    ...(state().owned || []),
    ...[5, 10, 25, 50].flatMap((n, i) =>
      Array.from(
        { length: Math.min(5, Math.floor(high / n)) },
        (_, j) => 40 + i * 5 + j,
      ),
    ),
    ...(state().stamp ? [60] : []),
    // 거실 가구 (산 것만)
    ...pieces.filter((p) => tier(state(), p)).map((p) => p.id),
  ];
}
const icon = (id) => {
  const fp = findPiece(id);
  if (fp) return picture(fp, tier(state(), fp));
  if (id >= 40) {
    const tier = (id - 40) % 5,
      group = Math.floor((id - 40) / 5);
    if (group === 1) return icon(25 + tier);
    if (group === 2) return icon(30 + tier);
    return (
      '<i class="special" style="background-color:' +
      ["#ffc5cd", "#fed37f", "#b7e8cb", "#b4d9ff", "#e2c7fb"][tier] +
      '">' +
      (group === 4 ? "🐾" : group === 3 ? "♛" : "★") +
      "</i>"
    );
  }

  const r = Math.floor(id / 5),
    c = id % 5,
    x = [210, 402, 597, 796, 1012][c],
    y = [0, 151, 320, 498, 672, 816, 974, 1114, 1253],
    h = y[r + 1] - y[r],
    w = c === 4 ? 232 : 191;
  return (
    '<i class="goods" style="aspect-ratio:' +
    w +
    "/" +
    h +
    ";background-size:" +
    124600 / w +
    "% " +
    126300 / h +
    "%;background-position:" +
    ((x - w / 2) / (1246 - w)) * 100 +
    "% " +
    (y[r] / (1263 - h)) * 100 +
    '%"></i>'
  );
};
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
      btn("마을 상점", () => shop()) +
      btn("👗 옷장", () => closet()) +
      btn("집 꾸미기", () => decorate(), "primary") +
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
// 가구는 단계마다 방에서 차지하는 폭이 달라요
const pieceW = (k) => {
  const p = findPiece(k);
  return p ? "width:" + width(p, tier(state(), p)) + "%;" : "";
};
// 상점 맨 위: 거실 가구 3칸 (첫 레벨부터 살 수 있어요)
function livingShelf(r) {
  const v = state(),
    rev = v.revision;
  return (
    '<div class="livingShelf">' +
    pieces
      .map((p) => {
        const n = tier(v, p);
        return (
          "<div>" + picture(p, Math.min(3, n + 1)) + "<b>" + p.name + "</b>" +
          (n === 3
            ? "<small>3단계 완성 ✓</small>"
            : btn((n ? "강화 " : "구매 ") + gem + cost[n], async () => {
                if (balance() < cost[n]) throw Error("보석이 부족해요");
                await mutate((w) => {
                  if (w.revision !== rev) throw Error("상점을 다시 열어 주세요");
                  buy(w, p, n, balance());
                });
                shop(r);
              }, "on")) +
          "</div>"
        );
      })
      .join("") +
    "</div>"
  );
}
function shop(r = 0) {
  const revision = state().revision,
    owned = state().owned || [],
    count = owned.filter((id) => Math.floor(id / 5) === r).length,
    id = r * 5 + count,
    price = prices[count],
    locked = level() < unlock[r];
  modal(
    "마을 상점",
    '<div class="market">' +
      livingShelf(r) +
      '<div class="rline">' +
      btn("◀", () => shop((r + 7) % 8)) +
      '<b class="woodsign">' +
      shops[r] +
      " · " +
      (r + 1) +
      "/8</b>" +
      btn("▶", () => shop((r + 1) % 8)) +
      '</div><div class="showcase"><span class="wallet">' +
      gem +
      " " +
      balance() +
      "</span>" +
      icon(Math.min(id, r * 5 + 4)) +
      "<b>" +
      goods[r] +
      " · " +
      Math.min(5, count + 1) +
      '단계</b></div><div class="shelf tiers">' +
      prices
        .map(
          (p, j) =>
            '<div class="' +
            (j === count ? "chosen" : "") +
            '">' +
            icon(r * 5 + j) +
            (j < count ? "✓" : "" + gem + "" + p) +
            "</div>",
        )
        .join("") +
      "</div>" +
      (locked
        ? "<p>마을 Lv." + unlock[r] + "에서 열려요</p>"
        : count === 5
          ? "<p>모든 단계 수집 완료</p>"
          : btn(
              (count ? "강화" : "구매") + " · " + gem + " " + price,
              async () => {
                if (balance() < price) throw Error("보석이 부족해요");
                await mutate((v) => {
                  if (v.revision !== revision)
                    throw Error("상점을 다시 열어 주세요");
                  v.owned ??= [];
                  if (v.owned.includes(id) || balance() < price)
                    throw Error("잔액과 보관함을 확인해 주세요");
                  v.owned.push(id);
                  v.spent = (v.spent || 0) + price;
                });
                shop(r);
              },
              "primary wide",
            )) +
      btn("보관함 · 집 꾸미기", () => decorate(), "wide") +
      "</div>",
  );
}
function decorate(room = 0, id = null) {
  const v = state(),
    layout = v.layout || {},
    items = Object.keys(layout).filter(
      (k) => inventory().includes(+k) && layout[k].room === room,
    ),
    rev = v.revision;
  let pos = layout[id]?.room === room ? layout[id] : null;
  modal(
    "집 꾸미기 · " + rooms[room],
    '<div class="rline">' +
      btn("◀", () => decorate((room + stage()) % (stage() + 1))) +
      "방 " +
      (room + 1) +
      " / " +
      (stage() + 1) +
      btn("▶", () => decorate((room + 1) % (stage() + 1))) +
      `</div><div class="room ${room ? "otherRoom" : ""}" style="background-position:${((room - 1) % 3) * 50}% ${Math.floor((room - 1) / 3) * 50}%"><div class="residents" aria-label="선영, 현우, 단하, 샤샤, 샤워">${[0, 1, 2, 3, 4].map((j) => '<i class="sprite s' + j + '"></i>').join("")}</div>` +
      items
        .map(
          (k) =>
            '<span data-piece="' +
            k +
            '" style="' + pieceW(k) + "left:" +
            layout[k].x +
            "%;top:" +
            layout[k].y +
            '%">' +
            icon(+k) +
            "</span>",
        )
        .join("") +
      "</div><p>" +
      (id == null
        ? "가구를 골라 원하는 자리를 눌러 주세요"
        : findPiece(id)
          ? findPiece(id).name + " " + tier(v, findPiece(id)) + "단계 · 터치하거나 끌어 놓으세요"
          : (goods[Math.floor(id / 5)] ||
            extras[Math.floor(id / 5) - 8] ||
            "출석 발자국") +
          " " +
          ((id % 5) + 1) +
          "단계 · 터치하거나 끌어 놓으세요") +
      '</p><div class="shelf bag">' +
      inventory()
        .map((k) =>
          btn(
            icon(k) + (layout[k] ? rooms[layout[k].room] : "보관"),
            () => decorate(room, k),
            k === id ? "on" : "",
          ),
        )
        .join("") +
      "</div>" +
      btn("상점", () => shop()) +
      (id != null
        ? btn("보관", () => commit(null)) +
          btn("배치 완료", () => commit(pos ?? undefined), "primary")
        : ""),
  );
  async function commit(point) {
    if (point === undefined) throw Error("위치를 선택하세요");
    await mutate((v) => {
      if (v.revision !== rev) throw Error("변경된 방을 다시 열어 주세요");
      v.layout ??= {};
      if (point) v.layout[id] = point;
      else delete v.layout[id];
    });
    decorate(room);
  }
  const el = dialog.querySelector(".room");
  const toggle = document.createElement("button");
  toggle.textContent = "가족 숨기기";
  toggle.onclick = () => {
    toggle.textContent = el.classList.toggle("quiet")
      ? "가족 보기"
      : "가족 숨기기";
  };
  el.after(toggle);
  if (id !== null) toggle.click();
  function move(e) {
    const b = el.getBoundingClientRect(),
      x = Math.min(89, Math.max(11, ((e.clientX - b.left) * 100) / b.width)),
      y = Math.min(83, Math.max(17, ((e.clientY - b.top) * 100) / b.height));
    pos = { room, x, y };
    let a = el.querySelector('[data-piece="' + id + '"]');
    if (!a) {
      a = document.createElement("span");
      a.dataset.piece = id;
      a.innerHTML = icon(id);
      el.append(a);
    }
    a.style.cssText =
      pieceW(id) + "left:" + x + "%;top:" + y + "%;outline:2px dashed green;z-index:3";
  }
  el.onpointerdown = (e) => {
    let piece = e.target.closest("[data-piece]");
    if (id == null) {
      if (piece) decorate(room, +piece.dataset.piece);
      return;
    }
    el.setPointerCapture(e.pointerId);
    move(e);
  };
  el.onpointermove = (e) => {
    if (el.hasPointerCapture(e.pointerId) && id != null) move(e);
  };
}
