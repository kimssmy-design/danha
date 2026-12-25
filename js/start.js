// 시작 돕기
// - 첫 걸음: 일 전체 대신 30초짜리 첫 동작으로 시작하게 해요 (보상 없음, 시작 시각만 기억)
// - 걸린 시간: 첫 걸음을 누른 뒤 완료하면 걸린 분을 남기고, 2번 이상 모이면 "평소 N분"을 보여줘요
// - 반으로 나누기: 매일 하던 일이 3일 연속 밀리면 "나눌까?"를 물어봐요
import { actor as me, data, save } from "./store.js";
import { today, shift, doneId } from "./game.js";
import { now } from "./mode.js";
import { form } from "./ui.js";
import { seasonCodes, itemIcon, found, bag } from "./closet.js";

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
// 1분마다 계절 아이템을 하나씩 찾고, 5분을 채우면 계절 보석(+가족 보석 2). 5분에서 멈춰도 괜찮아요.
// (무작위 뽑기가 아니라 정해진 순서라서, 더 하려고 조급해지지 않아요)
const seasonItems = () => seasonCodes();
const findKey = (q) => "find_" + doneId(q, me);
let sheet = null,
  tick = 0,
  lock = null;
// 탐험 중에는 화면이 꺼지지 않게 (지원하는 폰에서만, 창을 닫으면 풀려요)
async function keepAwake() {
  try {
    if (sheet && document.visibilityState === "visible" && "wakeLock" in navigator)
      lock = await navigator.wakeLock.request("screen");
  } catch {}
}
// 앱을 잠깐 나갔다 오면 잠금이 풀려서 다시 걸어요
document.addEventListener("visibilitychange", () => {
  if (sheet && (!lock || lock.released)) keepAwake();
});
function closeSheet() {
  clearInterval(tick);
  sheet?.remove();
  sheet = null;
  lock?.release?.().catch(() => {});
  lock = null;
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
    // 5분을 다 채우면 가족 보석 2개 (옷장·상점에서 써요)
    gems: n >= 5 ? 2 : 0,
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
    '<b class="fsTitle"></b><small class="fsStep"></small><div class="fsTime" aria-live="polite"></div><div class="fsBar"><i></i></div><div class="fsBag"></div><small class="fsHint">1분마다 계절 아이템 1개 · 5분 완주하면 💎 가족 보석 +2</small>' +
    '<div class="fsAsk" hidden><b>⏰ 아직 하고 있어요?</b><small>대답이 없으면 이 시각까지만 걸린 시간으로 셀게요.</small><div class="fsBtns"><button type="button" data-a="more">계속 할래</button><button type="button" class="primary" data-a="done">끝났어!</button></div></div>' +
    '<div class="fsBtns fsMain"><button type="button" data-a="stop">그만할래</button><button type="button" class="primary" data-a="done">끝났어!</button></div>';
  sheet.querySelector(".fsTitle").textContent = "🧭 " + q.title + " · 5분만 탐험";
  sheet.querySelector(".fsStep").textContent = "👣 " + firstStep(q);
  document.body.append(sheet);
  keepAwake();
  // 다음에 "아직 하고 있어요?"를 물을 시각 (5분 → 그 뒤 10분마다)
  let askAt = begin + 5 * 60000,
    asked = 0;
  const found = () => Math.min(5, Math.floor((now() - begin) / 60000));
  const paint = () => {
    const sec = Math.floor((now() - begin) / 1000),
      left = 300 - sec,
      n = found();
    sheet.querySelector(".fsTime").textContent =
      left > 0
        ? "⏱ " + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") + " 남음" + (typical ? " · 평소 " + typical + "분" : "")
        : "5분 탐험 완료! 보석 +2 · 더 해도, 여기서 멈춰도 좋아요 (+" + Math.floor(-left / 60) + "분)";
    sheet.querySelector(".fsBar i").style.width = Math.min(100, sec / 3) + "%";
    sheet.querySelector(".fsBag").innerHTML = items
      .map((x, i) => (i < n ? itemIcon(x, 30) : '<i class="pxItem empty"></i>'))
      .join("");
    if (!asked && now() >= askAt) {
      asked = askAt;
      sheet.querySelector(".fsAsk").hidden = false;
      sheet.querySelector(".fsMain").hidden = true;
      navigator.vibrate?.(80);
    }
  };
  paint();
  tick = setInterval(paint, 1000);
  sheet.onclick = async (e) => {
    const a = e.target.closest("button")?.dataset.a;
    if (!a) return;
    if (a === "more") {
      askAt = now() + 10 * 60000;
      asked = 0;
      sheet.querySelector(".fsAsk").hidden = true;
      sheet.querySelector(".fsMain").hidden = false;
      return;
    }
    // 물어본 뒤 3분 넘게 대답이 없었으면, 물어본 시각까지만 걸린 시간으로 쳐요 (자리를 비운 시간은 빼요)
    if (asked && now() - asked > 3 * 60000) {
      const s = startRow(q);
      if (s) await save({ ...s, end: asked });
    }
    const n = found();
    closeSheet();
    await keepFinds(q, n);
    if (a === "done") await onDone?.();
    else toast(n ? "찾은 것 " + n + "개 · 가방에 넣었어요 🎒" : "괜찮아요, 시작한 것만으로도 충분해요 🐾");
  };
}
// 가방 개수 (가방 화면은 closet.js)
export function bagCount(p = me) {
  return Object.values(found(p)).reduce((n, k) => n + k, 0);
}
export { bag };
// 시작 후 1분~3시간 안에 끝냈을 때만 걸린 분으로 인정해요
export function minutesFor(q) {
  const s = startRow(q);
  if (!s) return 0;
  const m = ((s.end || now()) - s.time) / 60000;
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
  if (q.type !== "task" || q.freq || q.step || q.rule === "하고 싶을 때") return false;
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
