// 시작 돕기
// - 첫 걸음: 일 전체 대신 30초짜리 첫 동작으로 시작하게 해요 (보상 없음, 시작 시각만 기억)
// - 걸린 시간: 첫 걸음을 누른 뒤 완료하면 걸린 분을 남기고, 2번 이상 모이면 "평소 N분"을 보여줘요
// - 반으로 나누기: 매일 하던 일이 3일 연속 밀리면 "나눌까?"를 물어봐요
import { actor as me, data, save } from "./store.js";
import { today, shift, doneId } from "./game.js";
import { now } from "./mode.js";
import { form, modal } from "./ui.js";

// 첫 걸음을 따로 적지 않은 집안일의 기본값 (위에서부터 먼저 맞는 것)
const FIRST = [
  [/고양이 화장실|모래/, "모래 삽 손에 들기"],
  [/빨래 개기|개기/, "빨래 바구니를 소파로 옮기기"],
  [/세탁/, "빨래 바구니를 세탁기 앞으로 옮기기"],
  [/건조/, "세탁기 문 열기"],
  [/설거지/, "그릇을 싱크대에 모으고 물 틀기"],
  [/청소기/, "청소기를 충전기에서 빼 오기"],
  [/화장실|욕실/, "세제를 변기에 뿌려 두기"],
  [/분리수거|재활용|쓰레기/, "분리수거 봉투를 현관에 두기"],
  [/장난감|정리/, "바구니 하나 가져오기"],
  [/현관/, "신발 세 켤레만 가지런히"],
  [/물 갈기|화분|물 주기/, "물 받기"],
];
export const defaultStep = (title = "") =>
  FIRST.find(([re]) => re.test(title))?.[1] || "딱 2분만 해 보기";
export const firstStep = (q) => q.firstStep?.trim() || defaultStep(q.title);

// 화면 아래 잠깐 뜨는 알림 (퀘스트 완료 알림과 같은 모양)
export function toast(text, ms = 2600) {
  document.querySelector(".reward")?.remove();
  const fx = document.createElement("div");
  fx.setAttribute("role", "status");
  fx.className = "reward";
  fx.textContent = text;
  document.body.append(fx);
  setTimeout(() => fx.remove(), ms);
}

// ── 첫 걸음 · 걸린 시간 ──
const startKey = (q) => "start_" + doneId(q, me);
export const startRow = (q) =>
  data.find((x) => x.c === "items" && x.type === "start" && x.id === startKey(q));
export async function startTask(q, onDone) {
  if (!startRow(q))
    await save({
      id: startKey(q),
      type: "start",
      owner: me,
      q: q.id,
      date: today(),
      time: now(),
    });
  openSheet(q, onDone);
}

// ── 5분만 탐험: 시작하면 아래에 타이머가 떠요 ──
// 1분마다 계절 아이템을 하나씩 찾고, 5분을 채우면 💎. 5분에서 멈춰도 괜찮아요.
// (무작위 뽑기가 아니라 정해진 순서라서, 더 하려고 조급해지지 않아요)
const SEASON_ITEMS = [
  ["🌸", "🍀", "🐞", "🌷"],
  ["🐚", "🍉", "🦋", "🌻"],
  ["🍁", "🌰", "🍄", "🍎"],
  ["❄️", "🧣", "🍊", "⛄"],
];
function seasonItems() {
  const m = new Date(now() + 9 * 3600000).getUTCMonth() + 1;
  const s = m >= 3 && m <= 5 ? 0 : m >= 6 && m <= 8 ? 1 : m >= 9 && m <= 11 ? 2 : 3;
  return [...SEASON_ITEMS[s], "💎"];
}
const findKey = (q) => "find_" + doneId(q, me);
let sheet = null,
  tick = 0;
function closeSheet() {
  clearInterval(tick);
  sheet?.remove();
  sheet = null;
}
async function keepFinds(q, n) {
  if (!n) return;
  const old = data.find((x) => x.c === "items" && x.id === findKey(q));
  if (old && old.items.length >= n) return;
  await save({
    id: findKey(q),
    type: "find",
    owner: me,
    title: q.title,
    date: today(),
    time: now(),
    items: seasonItems().slice(0, n),
  });
}
function openSheet(q, onDone) {
  closeSheet();
  const begin = startRow(q)?.time || now(),
    items = seasonItems(),
    typical = usual(q);
  sheet = document.createElement("div");
  sheet.className = "focusSheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-label", "5분 탐험");
  sheet.innerHTML =
    '<b class="fsTitle"></b><small class="fsStep"></small><div class="fsTime" aria-live="polite"></div><div class="fsBar"><i></i></div><div class="fsBag"></div><div class="fsBtns"><button type="button" data-a="stop">그만할래</button><button type="button" class="primary" data-a="done">끝났어!</button></div>';
  sheet.querySelector(".fsTitle").textContent = "🧭 " + q.title + " · 5분만 탐험";
  sheet.querySelector(".fsStep").textContent = "👣 " + firstStep(q);
  document.body.append(sheet);
  const found = () => Math.min(5, Math.floor((now() - begin) / 60000));
  const paint = () => {
    const sec = Math.floor((now() - begin) / 1000),
      left = 300 - sec,
      n = found();
    sheet.querySelector(".fsTime").textContent =
      left > 0
        ? "⏱ " + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") + " 남음" + (typical ? " · 평소 " + typical + "분" : "")
        : "5분 탐험 완료! 💎 더 해도, 여기서 멈춰도 좋아요 (+" + Math.floor(-left / 60) + "분)";
    sheet.querySelector(".fsBar i").style.width = Math.min(100, sec / 3) + "%";
    sheet.querySelector(".fsBag").textContent =
      items.map((x, i) => (i < n ? x : "·")).join(" ");
  };
  paint();
  tick = setInterval(paint, 1000);
  sheet.onclick = async (e) => {
    const a = e.target.closest("button")?.dataset.a;
    if (!a) return;
    const n = found();
    closeSheet();
    await keepFinds(q, n);
    if (a === "done") await onDone?.();
    else toast(n ? "찾은 것: " + items.slice(0, n).join(" ") + " · 가방에 넣었어요" : "괜찮아요, 시작한 것만으로도 충분해요 🐾");
  };
}
// 가방: 지금까지 찾은 아이템 모아 보기
export function bagCount(p = me) {
  return data
    .filter((x) => x.c === "items" && x.type === "find" && x.owner === p)
    .reduce((n, x) => n + x.items.length, 0);
}
export function bag(p = me) {
  const count = {};
  for (const x of data.filter((x) => x.c === "items" && x.type === "find" && x.owner === p))
    for (const it of x.items) count[it] = (count[it] || 0) + 1;
  const all = SEASON_ITEMS.flat().concat("💎");
  modal(
    "🎒 탐험 가방",
    "<p><small>5분만 탐험하면 1분마다 하나씩 찾아요. 계절마다 찾는 게 달라요.</small></p>" +
      '<div class="bagGrid">' +
      all
        .map((it) =>
          '<span class="' + (count[it] ? "" : "none") + '">' + (count[it] ? it : "?") + "<small>" + (count[it] ? "×" + count[it] : "") + "</small></span>",
        )
        .join("") +
      "</div>",
  );
}
// 시작 후 1분~3시간 안에 끝냈을 때만 걸린 분으로 인정해요
export function minutesFor(q) {
  const s = startRow(q);
  if (!s) return 0;
  const m = (now() - s.time) / 60000;
  return m >= 1 && m <= 180 ? Math.round(m) : 0;
}
// 최근 5번 기록의 가운데 값. 기록이 2번 이상일 때만 보여줘요.
export function usual(q) {
  const list = data
    .filter(
      (x) =>
        x.c === "items" &&
        x.type === "done" &&
        x.minutes > 0 &&
        x.id.startsWith(q.id + "_"),
    )
    .sort((a, b) => b.time - a.time)
    .slice(0, 5)
    .map((x) => x.minutes)
    .sort((a, b) => a - b);
  return list.length < 2 ? 0 : list[Math.floor(list.length / 2)];
}

// ── 반으로 나누기 ──
const didOn = (q, d) =>
  data.some(
    (x) => x.c === "items" && x.type === "done" && x.id.startsWith(q.id + "_" + d),
  );
// 매일·평일 집안일이 최근 3번 연속 안 됐고, 그 전 30일 안에는 한 적이 있는 경우
export function avoided(q) {
  if (q.type !== "task" || q.freq || q.step) return false;
  const no = data.find((x) => x.c === "items" && x.id === "splitno_" + q.id);
  if (no && no.until >= today()) return false;
  const days = [];
  for (let i = 1; days.length < 3 && i < 10; i++) {
    const d = shift(today(), -i),
      w = new Date(d + "T12:00:00Z").getUTCDay();
    if (q.rule === "평일" && (w === 0 || w === 6)) continue;
    days.push(d);
  }
  if (days.some((d) => didOn(q, d))) return false;
  for (let i = 4; i <= 33; i++) if (didOn(q, shift(today(), -i))) return true;
  return false;
}
const HALF = [
  [/고양이 화장실|모래/, ["모래만 퍼내기", "주변 바닥 닦기"]],
  [/화장실|욕실/, ["세면대만 닦기", "변기만 닦기"]],
  [/청소기/, ["거실만 청소기", "방만 청소기"]],
  [/빨래 개기|개기/, ["수건만 개기", "옷만 개기"]],
  [/설거지/, ["그릇 물에 불려 두기", "설거지 마무리"]],
];
export function splitTask(q) {
  const [a, b] = HALF.find(([re]) => re.test(q.title))?.[1] || [
    q.title + " (앞부분)",
    q.title + " (나머지)",
  ];
  form(
    "반으로 나눌까요?",
    { a, b, how: "split" },
    [
      ["a", "먼저 할 것", "text", a, 'maxlength="60"'],
      ["b", "나머지", "text", b, 'maxlength="60"'],
      [
        "how",
        "어떻게 할까요",
        [
          ["split", "이렇게 둘로 나누기"],
          ["no", "그냥 둘래요 (2주 동안 안 물어봐요)"],
        ],
      ],
    ],
    async (v) => {
      if (v.how === "no")
        return save({ id: "splitno_" + q.id, type: "splitno", until: shift(today(), 14) });
      // 원래 일은 이름만 바꿔서 기록을 이어가고, 나머지는 새 일로 바로 아래에 둬요
      const { id, ...rest } = q;
      // 방금 나눈 일에는 2주 동안 다시 묻지 않아요
      await save({ id: "splitno_" + q.id, type: "splitno", until: shift(today(), 14) });
      await save({ ...q, title: v.a.trim(), firstStep: "" });
      await save({
        ...rest,
        title: v.b.trim(),
        firstStep: "",
        order: (q.order ?? 100) + 0.5,
      });
    },
    false,
  );
}
