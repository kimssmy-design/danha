import { me, save } from "./store.js";
import {
  day,
  today,
  shift,
  monday,
  done,
  rows,
  names,
  target,
  period,
  doneId,
} from "./game.js";
import { btn, modal, form, line, empty, esc, dialog } from "./ui.js";
import { defaultStep } from "./start.js";
import { away, onDay } from "./shift.js";
import { weekView } from "./week.js";
export const levels = ["쉬움", "보통", "어려움", "특별"],
  pay = [
    [5, 2],
    [10, 5],
    [20, 10],
    [30, 15],
  ];
const weekdays = [..."월화수목금토일"];
// ── 장소(방)로 묶기: [값, 이름, 이름으로 자동 분류하는 규칙] · 위에서부터 먼저 맞는 방 ──
export const PLACES = [
  ["kitchen", "부엌", /설거지|식탁|아일랜드|냉장고|주방|부엌|그릇|가스|인덕션|밥솥|싱크|요리|반찬|장보/],
  ["laundry", "세탁", /빨래|세탁|건조|개기|이불|수건|옷|다림/],
  ["living", "거실", /거실|청소기|현관|가습기|먼지|바닥|신발|소파|창문|환기|분리수거|재활용|쓰레기/],
  ["bath", "욕실", /화장실|욕실|세면대|변기|샤워|욕조/],
  ["cat", "고양이", /고양이|샤샤|모래|사료|츄르/],
  ["danha", "단하", /단하|낮잠|장난감/],
  ["etc", "기타", /$^/],
];
const guessPlace = (title) =>
  ["danha", "cat", "laundry", "kitchen", "bath", "living"].find((k) =>
    PLACES.find((p) => p[0] === k)[2].test(title || ""),
  ) || "etc";
// 직접 고른 방이 있으면 그 방, 없으면 이름으로
export const placeOf = (q) => (PLACES.some((p) => p[0] === q.place) ? q.place : guessPlace(q.title));
const rules = [
  "매일",
  "격일",
  "평일",
  "여유 있는 날",
  "하고 싶을 때",
  "주간",
  ...weekdays.map((d) => "매주 " + d),
  "매달 첫 토",
  "매달 첫 일",
  "분기 첫 토",
  "요청 금",
  "현우 집에 있는 날",
  "현우 비번날",
];
// 매일 갱신되는 반복 (나머지는 주간·정기)
const daily = ["매일", "격일", "평일", "여유 있는 날", "하고 싶을 때", "현우 집에 있는 날", "현우 비번날"];
// 하고 싶을 때만 하는 일: 밀림·남은 개수·보너스 기준에 안 들어가고, 하면 보탬만 돼요
export const optional = (q) => q.rule === "하고 싶을 때";
export const ruleLabel = (r) =>
  ({
    "요청 금": "금요일 수령 확인",
    주간: "1주일에 1회 (아무 요일)",
    격일: "격일 (한 날 다음 날은 쉬어요)",
    "여유 있는 날": "여유 있는 날 (일요일·현우 비번날)",
    "하고 싶을 때": "하고 싶을 때 (안 해도 괜찮아요)",
  })[r] || r;
// 그날 이 일을 한 기록이 있는지 (격일 계산용)
const didOn = (q, d) =>
  rows("done").some((x) => x.id.startsWith(q.id + "_" + d) && !x.skip);
const rule = (q) => q.rule || (q.freq ? "주간" : "매일");
// 시각 대신 "일상 사건"에 묶기 (시각이 주는 압박을 줄여요)
// [값, 화면 이름, 대략 시각(정렬·추천용)]
export const ANCHORS = [
  ["morning", "☀️ 아침 먹고", "08:30"],
  ["dropoff", "🚸 등원 후", "10:00"],
  ["lunch", "🍚 점심 먹고", "13:00"],
  ["pickup", "🏠 하원 후", "17:00"],
  ["dinner", "🍽 저녁 먹고", "19:30"],
  ["sleep", "🌙 재우고", "21:30"],
];
const anchorOf = (q) => ANCHORS.find((a) => a[0] === q.anchor);
export const slot = (q) =>
  anchorOf(q)?.[2] ||
  ([0, 6].includes(day(today())) ? q.weekend || q.timeSlot : q.timeSlot);
// 목록에 보이는 "언제": 일상 사건이 있으면 그 이름, 없으면 시각
export const when = (q) => anchorOf(q)?.[1] || slot(q);
// 시각 → 가장 가까운 일상 사건
function toAnchor(t) {
  if (!t || t === "-") return "";
  return t < "09:30" ? "morning" : t < "12:00" ? "dropoff" : t < "15:30" ? "lunch" : t < "18:30" ? "pickup" : t < "21:00" ? "dinner" : "sleep";
}
export function due(q, d = today()) {
  const r = rule(q),
    wd = day(d),
    date = +d.slice(8),
    month = +d.slice(5, 7);
  if ([0, 6].includes(wd) && q.weekend === "-") return false;
  if (r === "평일") return wd !== 0 && wd !== 6;
  // 격일: 어제 했으면 오늘은 쉬고, 안 했으면 오늘 해요 (하루 밀려도 자연스럽게 이어져요)
  if (r === "격일") return !didOn(q, shift(d, -1));
  // 여유 있는 날: 일요일이거나 현우 비번날 (집안일을 몰아서 하기 좋은 날)
  if (r === "여유 있는 날") return wd === 0 || onDay(2, d);
  if (r === "현우 집에 있는 날") return onDay(1, d);
  if (r === "현우 비번날") return onDay(2, d);
  if (r.startsWith("매주 "))
    return (wd + 6) % 7 >= weekdays.indexOf(r.slice(-1));
  if (r === "요청 금") return (wd + 6) % 7 >= 4;
  if (r.startsWith("매달") || r.startsWith("분기")) {
    const first =
      (r.startsWith("분기")
        ? d.slice(0, 5) + String(month - ((month - 1) % 3)).padStart(2, "0")
        : d.slice(0, 7)) + "-01";
    return d >= shift(first, ((r.endsWith("토") ? 6 : 0) - day(first) + 7) % 7);
  }
  return true;
}
// 함께 하는 일도 한 사람만 하면 완료예요.
export const complete = (q) => done(q, 0);
function flag(q) {
  return rows("response").find(
    (x) => x.id === "blanket_" + q.id + "_" + monday(today()),
  );
}
export function active(q) {
  if (done(q, 0) || done(q, 1)) return true;
  if (!due(q)) return false;
  // 현우 근무날: 현우 담당 일은 쉬어요 (밀림·재촉 없음)
  if (q.who === 1 && away()) return false;
  if (rule(q) === "요청 금" && (!flag(q)?.yes || day(today()) === 5))
    return false;
  if (
    q.step > 1 &&
    rows("task").some((x) => x.step && x.step < q.step && !complete(x))
  )
    return false;
  return true;
}
export function worklist() {
  return rows("task")
    .filter(active)
    .sort(
      (a, b) =>
        (slot(a) || "23:59").localeCompare(slot(b) || "23:59") ||
        (a.order ?? 100) - (b.order ?? 100),
    );
}
// 담당이 바뀌면 이번 기간 완료 기록의 이름표(id)도 새 담당 방식에 맞게 옮겨요
// (혼자 담당은 "_one", 함께는 "_0"·"_1"로 사람마다 따로 기록해요)
async function moveDone(q, who) {
  const olds = [...new Set([done(q, 0), done(q, 1)].filter(Boolean))];
  for (const old of olds) {
    const id = doneId({ ...q, who }, old.owner);
    if (id === old.id) continue;
    await save({ ...old, id, c: "items" });
    await save(old, true);
  }
}
export function editTask(
  q = { type: "task", who: me, level: 1, rule: "매일" },
) {
  const has = q.id && (done(q, 0) || done(q, 1));
  const list = rules.map((r) => [r, ruleLabel(r)]);
  form(
    q.id ? "집안일 수정" : "집안일 추가",
    q,
    [
      ["title", "집안일 이름", "text", q.title, 'maxlength="60"'],
      ["who", "담당자", names],
      [
        "place",
        "장소",
        [["", q.id ? "이름 보고 자동 (" + PLACES.find((p) => p[0] === guessPlace(q.title))[1] + ")" : "이름 보고 자동"], ...PLACES.map((p) => [p[0], p[1]])],
        q.place || "",
      ],
      ["level", "난이도", levels],
      ["rule", "반복", list, rule(q)],
      [
        "anchor",
        "언제 할까요",
        [["", "시각으로 정하기 (아래)"], ...ANCHORS.map((a) => [a[0], a[1]])],
        q.anchor || "",
      ],
      ["timeSlot", "기본 시각 (선택 · 위에서 '시각으로'일 때만)", "time", q.timeSlot, "optional"],
      [
        "firstStep",
        "첫 걸음 (선택 · 30초면 되는 첫 동작)",
        "text",
        q.firstStep || "",
        'optional maxlength="40" placeholder="' + esc(defaultStep(q.title)) + '"',
      ],
      [
        "noWeekend",
        "주말 설정",
        ["기본 시각 또는 아래 시각", "주말 제외"],
        q.weekend === "-" ? 1 : 0,
        "advanced",
      ],
      [
        "weekend",
        "주말 시각 (선택)",
        "time",
        q.weekend === "-" ? "" : q.weekend,
        "optional advanced",
      ],
      ...(q.step
        ? [["chain", "빨래 순서", ["독립 실행", "순서 유지"], 1, "advanced"]]
        : []),
    ],
    async (v) => {
      // 반복은 완료 기록의 기간이 달라져서 그대로 막고, 담당은 완료 기록을 옮겨서 바꿔요
      if (has && v.rule !== rule(q) && !(daily.includes(v.rule) && !q.freq))
        throw Error("이미 완료한 일이에요. 반복을 바꾸려면 먼저 완료를 취소하세요.");
      const who = +v.who;
      if (has && who !== q.who && done(q, 0) !== done(q, 1))
        throw Error("오늘 둘 다 끝낸 일이라 지금은 혼자 담당으로 바꿀 수 없어요. 내일 바꿔 주세요.");
      if (
        v.noWeekend === "1" &&
        ["매주 일", "매주 토", "요청 금"].includes(v.rule)
      )
        throw Error("주말 제외와 함께 사용할 수 없는 반복이에요.");
      if (v.noWeekend === "1") v.weekend = "-";
      if (v.chain === "0") v.step = 0;
      delete v.chain;
      delete v.noWeekend;
      if (has && who !== q.who) await moveDone(q, who);
      return save({
        ...v,
        level: +v.level,
        who: +v.who,
        freq: daily.includes(v.rule) ? 0 : 1,
      });
    },
    !has,
  );
}
function settings() {
  const week = monday(today());
  form(
    names[me] + " 주간 목표",
    { c: "targets", id: me + "_" + week, owner: me, week, goal: target(me, week, true) },
    [
      [
        "goal",
        // 현우는 7일 기준 횟수를 적으면 집에 있는 날만큼 자동으로 줄어요
        me === 1 ? "7일 기준 횟수 (근무날만큼 자동으로 줄어요)" : "이번 주부터 적용할 횟수",
        "number",
        target(me, week, true),
        'min="1" max="999"',
      ],
    ],
    (v) => save({ ...v, goal: +v.goal }),
    false,
  );
}
function request(q) {
  const x = flag(q);
  if (done(q, 0) || done(q, 1) || !due(q) || ![2, me].includes(q.who))
    return "";
  const answer = (yes) =>
    save({
      id: "blanket_" + q.id + "_" + monday(today()),
      type: "response",
      yes,
    });
  return (
    '<div class="request">' +
    esc(q.title) +
    (x
      ? x.yes
        ? " · 주말 할 일에 추가됨"
        : " · 이번 주 건너뜀"
      : " · 받아왔나요?") +
    "<div>" +
    btn("받았어요", () => answer(true), x?.yes ? "on" : "") +
    btn("없어요", () => answer(false), x && !x.yes ? "on" : "") +
    "</div></div>"
  );
}
export function tools() {
  const list = rows("task").sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
  return (
    // 관리용 링크 (필터 버튼과 구분되게 글자 링크 모양)
    '<div class="manage">' +
    btn("⚙ 관리 " + list.length, () =>
      modal(
        "집안일 관리",
        "<small>이름을 눌러 수정하거나 삭제할 수 있어요.</small>" +
          list
            .map((q) =>
              line(
                q.title,
                [names[q.who], ruleLabel(rule(q)), levels[q.level], when(q)]
                  .filter(Boolean)
                  .join(" · "),
                () => editTask(q),
              ),
            )
            .join("") +
          btn("＋ 집안일 추가", () => editTask(), "primary") +
          // 시각이 정해진 일을 한 번에 일상 사건으로 (원래 시각은 남겨 둬서 되돌릴 수 있어요)
          (list.some((q) => !q.anchor && q.timeSlot && q.timeSlot !== "-")
            ? btn("⏰ 시각 → 일상 사건으로 한꺼번에 바꾸기", async () => {
                if (!confirm("시각이 정해진 집안일을 가까운 일상 사건(아침 먹고, 하원 후 등)으로 바꿀까요?")) return;
                for (const q of list)
                  if (!q.anchor && toAnchor(q.timeSlot)) await save({ ...q, anchor: toAnchor(q.timeSlot) });
                dialog.close();
              }, "wide")
            : ""),
      ),
    ) +
    btn("🎯 목표 " + target(me), settings) +
    btn("📅 요일별", weekView) +
    "</div>" +
    asks()
  );
}
// 금요일 "받아왔나요?" 물음 (방 목록에서는 그 방 것만)
export const asks = (place) =>
  rows("task")
    .filter((x) => rule(x) === "요청 금" && (!place || placeOf(x) === place))
    .map(request)
    .join("");
