// 현우 근무 주기 (24시간 근무 → 48시간 비번, 72시간마다 반복)
// 기준일 하나만 저장하면 날짜별 상태가 자동으로 계산돼요.
//  · 근무날(duty): 09시 출근 → 다음날 09시 퇴근. 현우 퀘스트는 쉬어요.
//  · 퇴근날(after): 오전엔 근무 마무리, 09~13시 잠, 오후엔 집 (단하 하원)
//  · 비번날(off): 하루 종일 집 (단하 등원·하원 + 집안일)
// 교대·초과근무·휴가는 날짜별로 바꿀 수 있어요 (그날만 바뀌고 주기는 그대로).
import { data, save } from "./store.js";
import { now } from "./mode.js";
import { restDay } from "./holiday.js";
import { btn, modal, form, line, dialog } from "./ui.js";

const DAY = 864e5;
const kst = () => new Date(now() + 9 * 3600000);
const todayK = () => kst().toISOString().slice(0, 10);
const add = (d, n) =>
  new Date(Date.parse(d + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
const gap = (a, b) =>
  Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / DAY);
const item = (id) => data.find((x) => x.c === "items" && x.id === id);

export function config() {
  return { on: true, anchor: "2026-12-16", ...item("shift_1") };
}
function base(d) {
  const fix = item("shiftfix_" + d);
  if (fix) return fix.kind;
  return ["duty", "after", "off"][((gap(config().anchor, d) % 3) + 3) % 3];
}
// 그날이 어떤 날인지: "duty" | "after" | "off" (꺼 두면 null)
export function kind(d = todayK()) {
  if (!config().on) return null;
  if (base(d) === "duty") return "duty";
  if (base(add(d, -1)) === "duty") return "after";
  return "off";
}
// 지금 이 순간 현우 상태: "duty" | "sleep" | "home" | "off" (꺼 두면 null)
export function phase() {
  const d = todayK(),
    k = kind(d),
    h = kst().getUTCHours();
  if (!k) return null;
  if (k === "duty") return h >= 9 || base(add(d, -1)) === "duty" ? "duty" : "off";
  if (k === "after") return h < 9 ? "duty" : h < 13 ? "sleep" : "home";
  return "off";
}
export const PHASE = {
  duty: ["🚒", "근무 중", 0],
  sleep: ["💤", "퇴근 후 휴식", 1],
  home: ["🏠", "퇴근날", 2],
  off: ["🧺", "비번날", 2],
};
const DAYNAME = { duty: "🚒 근무날", after: "💤 퇴근날", off: "🧺 비번날" };

// 그날 현우 몫의 집안일을 쉬는지 (근무날)
export const away = (d = todayK()) => kind(d) === "duty";
// 육아 퀘스트·집안일의 "현우 일정" 반복: 1 = 집에 있는 날(퇴근날·비번날), 2 = 비번날만, 3 = 근무날만
export function onDay(on, d = todayK()) {
  const k = kind(d);
  if (!k || !on) return true;
  if (on === 3) return k === "duty";
  return on === 2 ? k === "off" : k !== "duty";
}
// 이번 주 현우가 집에 있는 날 수 (주간 목표를 그만큼만 세요)
export function homeDays(monday) {
  if (!config().on) return 7;
  let n = 0;
  for (let i = 0; i < 7; i++) if (kind(add(monday, i)) !== "duty") n++;
  return n;
}

// 그림: art/hyunwoo.webp 세 칸 (근무복 · 잠 · 일상복)
export function figure(size) {
  const p = phase() || "off";
  return (
    '<i class="hwFig c' + PHASE[p][2] + '" style="--size:' + size + 'px" aria-hidden="true"></i>'
  );
}

// 퀘스트 목록 위 한 줄 (누르면 근무 일정)
export function shiftLine(draw) {
  const p = phase();
  if (!p) return "";
  const [icon, text] = PHASE[p];
  return btn(
    figure(34) +
      "<span><b>현우 · " + icon + " " + text + "</b><small>" +
      (p === "duty"
        ? "현우 집안일은 쉬어요 · 단하랑 영상통화"
        : p === "sleep"
          ? "13시까지 푹 자요"
          : p === "home"
            ? (restDay(todayK()) ? "단하랑 놀기 + 가벼운 일" : "단하 하원 + 가벼운 일")
            : restDay(todayK()) ? "단하랑 놀기 + 집안일" : "단하 등원·하원 + 집안일") +
      "</small></span><em>일정 ›</em>",
    () => schedule(draw),
    "shiftLine",
  );
}

export function schedule(draw = () => {}) {
  const d = todayK();
  const days = Array.from({ length: 7 }, (_, i) => add(d, i));
  modal(
    "현우 근무 일정",
    "<small>24시간 근무 · 48시간 비번이 자동으로 반복돼요.</small>" +
      days
        .map((x) =>
          line(
            x.slice(5) + " " + "일월화수목금토"[new Date(x + "T00:00:00Z").getUTCDay()] +
              (x === d ? " (오늘)" : ""),
            (DAYNAME[kind(x)] || "꺼짐") + (item("shiftfix_" + x) ? " · 바꾼 날" : ""),
            () => change(x, draw),
          ),
        )
        .join("") +
      btn("날짜별로 바꾸기 (교대·휴가)", () => change(d, draw), "primary") +
      btn("기준일 · 켜고 끄기", () => setup(draw), "link"),
  );
}
function change(d, draw) {
  form(
    "근무 바뀐 날",
    { date: d },
    [
      ["date", "날짜", "date", d],
      [
        "kind",
        "이날은",
        [
          ["", "원래 일정대로"],
          ["duty", "🚒 근무 (09시 출근)"],
          ["off", "🧺 쉬는 날 (휴가·교대)"],
        ],
        item("shiftfix_" + d)?.kind || "",
      ],
    ],
    async (v) => {
      const id = "shiftfix_" + v.date,
        old = item(id);
      if (!v.kind) {
        if (old) await save(old, true);
      } else await save({ id, type: "shiftfix", date: v.date, kind: v.kind });
      draw();
    },
    false,
  );
}
function setup(draw) {
  const c = config();
  form(
    "근무 주기 설정",
    c,
    [
      ["anchor", "아무 근무날 하루 (09시 출근한 날)", "date", c.anchor],
      ["on", "근무 주기", [["1", "켜기"], ["0", "끄기 (매일 똑같이)"]], c.on ? "1" : "0"],
    ],
    async (v) => {
      await save({ id: "shift_1", type: "shift", anchor: v.anchor, on: v.on === "1" });
      dialog.close();
      draw();
    },
    false,
  );
}

// 달력용: 근무날 목록
export function dutyDays(from, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = add(from, i);
    if (kind(d) === "duty") out.push(d);
  }
  return out;
}

// 처음 한 번만: 단하 등원·하원 육아 퀘스트를 현우 일정에 맞춰 만들어 둬요
// (이미 등원·하원 퀘스트가 있으면 만들지 않아요. 지워도 다시 생기지 않아요.)
let seeding = false;
export async function seedBaby() {
  if (seeding) return;
  if (!data.some((x) => x.c === "items" && x.type === "task")) return; // 아직 불러오는 중
  seeding = true;
  try {
    const baby = data.filter((x) => x.c === "items" && x.type === "baby");
    // 육아 퀘스트는 담당 없이 "먼저 한 사람" 기록으로 (선영·함께 담당 → 누구든, 한 번만)
    if (!item("babyopen")) {
      for (const q of baby.filter((x) => x.who === 0 || x.who === 2))
        await save({ ...q, who: 3 });
      await save({ id: "babyopen", type: "babyopen" });
    }
    // 현우 전용: 근무날 영상통화 · 비번날 노란마트
    if (config().on && !item("shiftseed2")) {
      if (!baby.some((x) => /영상통화/.test(x.title)))
        await save({ id: "shift_call", type: "baby", title: "단하랑 영상통화", who: 1, freq: 0, on: 3 });
      if (!baby.some((x) => /노란마트/.test(x.title)))
        await save({ id: "shift_mart", type: "baby", title: "단하랑 노란마트 가기", who: 1, freq: 0, on: 2 });
      await save({ id: "shiftseed2", type: "shiftseed" });
    }
    if (!config().on || item("shiftseed")) return;
    if (!baby.some((x) => /하원/.test(x.title)))
      await save({ id: "shift_pickup", type: "baby", title: "단하 하원", who: 1, freq: 0, on: 1 });
    if (!baby.some((x) => /등원/.test(x.title)))
      await save({ id: "shift_dropoff", type: "baby", title: "단하 등원", who: 1, freq: 0, on: 2 });
    await save({ id: "shiftseed", type: "shiftseed" });
  } finally {
    seeding = false;
  }
}
