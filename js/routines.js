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
import { restDay } from "./holiday.js";
import { gain, sprite } from "./juice.js";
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
    평일: "평일 (주말·공휴일은 쉬어요)",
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
  // 평일: 토·일요일과 공휴일(크리스마스, 대체공휴일 등)은 쉬어요
  if (r === "평일") return !restDay(d);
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
// 입력창의 "얼마나 자주" 버튼 (나머지 반복은 "그 밖에"를 누르면 나와요)
const REPEAT = [["매일", "매일"], ["평일", "평일"], ["격일", "격일"], ["주간", "주 1회"], ["week", "요일"], ["하고 싶을 때", "원할 때"], ["여유 있는 날", "여유날"], ["etc", "그 밖에"]];
const ETC = rules.filter((r) => !r.startsWith("매주 ") && !REPEAT.some((x) => x[0] === r));
export function editTask(
  q = { type: "task", who: me, level: 1, rule: "매일" },
) {
  const has = q.id && (done(q, 0) || done(q, 1)),
    r = rule(q),
    timed = !!q.timeSlot && q.timeSlot !== "-";
  form(
    q.id ? "집안일 수정" : "집안일 추가",
    q,
    [
      ["title", "", "text", q.title, 'maxlength="60" placeholder="예: 고양이 밥 주기" aria-label="집안일 이름"'],
      ["who", "누가", { chips: names.map((n, i) => [i, n]), cols: 3 }],
      [
        "repeat",
        "얼마나 자주",
        { chips: REPEAT, cols: 4, hint: ["평일", "주말·공휴일은 자동으로 쉬어요"] },
        r.startsWith("매주 ") ? "week" : ETC.includes(r) ? "etc" : r,
      ],
      ["wday", "", { chips: weekdays.map((d) => [d, d]), cols: 7, cls: "days" }, r.startsWith("매주 ") ? r.slice(-1) : "토"],
      ["other", "", ETC.map((x) => [x, ruleLabel(x)]), ETC.includes(r) ? r : ETC[0]],
      [
        "when",
        "언제쯤",
        { chips: [["", "자유"], ...ANCHORS.map((a) => [a[0], a[1].replace(/^\S+ /, "").replace("먹고", "후")]), ["time", "시각"]], cols: 4 },
        q.anchor || (timed ? "time" : ""),
      ],
      ["timeSlot", "", "time", timed ? q.timeSlot : "", 'optional aria-label="시각"'],
      // ── 안 건드려도 되는 것들은 "더 보기"에 ──
      [
        "place",
        "장소",
        [["", q.id ? "자동 (" + PLACES.find((p) => p[0] === guessPlace(q.title))[1] + ")" : "이름 보고 자동"], ...PLACES.map((p) => [p[0], p[1]])],
        q.place || "",
        "advanced",
      ],
      [
        "firstStep",
        "첫 걸음 (30초면 되는 첫 동작)",
        "text",
        q.firstStep || "",
        'optional advanced maxlength="40" placeholder="' + esc(defaultStep(q.title)) + '"',
      ],
      ["level", "난이도", levels, q.level ?? 1, "advanced"],
      ["noWeekend", "주말에도", ["해요", "쉬어요"], q.weekend === "-" ? 1 : 0, "advanced"],
      ["weekend", "주말 시각 (평일과 다를 때만)", "time", q.weekend === "-" ? "" : q.weekend, "optional advanced"],
      ...(q.step
        ? [["chain", "빨래 순서", ["독립 실행", "순서 유지"], 1, "advanced"]]
        : []),
    ],
    async (v) => {
      v.rule = v.repeat === "week" ? "매주 " + v.wday : v.repeat === "etc" ? v.other : v.repeat;
      // 시각을 고르고 비워 두면 "아무 때나"예요. 일상 사건을 고르면 원래 시각은 남겨 둬요
      v.anchor = v.when === "time" ? "" : v.when;
      if (v.when && v.when !== "time") v.timeSlot = q.timeSlot || "";
      else if (!v.when) {
        v.timeSlot = "";
        v.weekend = "";
      }
      for (const k of ["repeat", "wday", "other", "when"]) delete v[k];
      // 반복은 완료 기록의 기간이 달라져서 그대로 막고, 담당은 완료 기록을 옮겨서 바꿔요
      if (has && v.rule !== r && !(daily.includes(v.rule) && !q.freq))
        throw Error("이미 완료한 일이에요. 반복을 바꾸려면 먼저 완료를 취소하세요.");
      const who = +v.who;
      if (has && who !== q.who && done(q, 0) !== done(q, 1))
        throw Error("오늘 둘 다 끝낸 일이라 지금은 혼자 담당으로 바꿀 수 없어요. 내일 바꿔 주세요.");
      if (
        v.noWeekend === "1" &&
        ["매주 일", "매주 토", "요청 금"].includes(v.rule)
      )
        throw Error("주말에 쉬는 일은 토·일요일 반복으로 정할 수 없어요. '더 보기'에서 주말을 '해요'로 바꿔 주세요.");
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
// 금요일 "받아왔나요?" 한 줄 물음. 한 번 답하면 사라져요 (다시 답하기는 ⚙ 관리에서)
function request(q) {
  if (flag(q) || done(q, 0) || done(q, 1) || !due(q) || ![2, me].includes(q.who))
    return "";
  const answer = async (yes) => {
    await save({ id: "blanket_" + q.id + "_" + monday(today()), type: "response", yes });
    gain(sprite("laundry"), q.title, yes ? "주말에 만나요" : "이번 주는 쉬어요");
  };
  return (
    '<div class="request"><span>' + esc(q.title.replace(/ 빨래$/, "")) + " 왔나요?</span>" +
    btn("네", () => answer(true), "on") +
    btn("아니요", () => answer(false)) +
    "</div>"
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
          // 낮잠이불 물음에 잘못 답했을 때 되돌리기
          list
            .filter((q) => rule(q) === "요청 금" && flag(q) && due(q) && !done(q, 0) && !done(q, 1))
            .map((q) => btn("↺ " + q.title + " 다시 답하기", async () => {
              await save(flag(q), true);
              dialog.close();
            }))
            .join("") +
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
