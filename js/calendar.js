import {
  toolbar,
  visible,
  writable,
  googleForm,
  details,
  label,
  sync,
} from "./google.js";
function familyDates() {
  return JSON.parse(localStorage.getItem("danha-dates") || "[]").map(
    ([d, title]) => ({
      date: "2000-" + d,
      title,
      who: 5,
      repeat: 2,
      clock: "",
      familyDay: true,
    }),
  );
}
function importDates(draw) {
  const labels = ["선영 생일", "현우 생일", "단하 생일", "결혼기념일"];
  form(
    "기념일 · 월일 네 자리",
    {},
    labels.map((t, i) => [
      "d" + i,
      t,
      "text",
      familyDates()
        .find((x) => x.title === t)
        ?.date.slice(5)
        .replace("-", "") || "",
      'optional maxlength="4" inputmode="numeric"',
    ]),
    (v) => {
      const list = [];
      labels.forEach((t, i) => {
        const n = v["d" + i];
        if (!n) return;
        const d = n.slice(0, 2) + "-" + n.slice(2);
        if (
          !/^[0-9]{4}$/.test(n) ||
          !Number.isFinite(Date.parse("2000-" + d)) ||
          new Date("2000-" + d).toISOString().slice(5, 10) !== d
        )
          throw Error("월일을 네 자리로 입력해 주세요");
        list.push([d, t]);
      });
      localStorage.setItem("danha-dates", JSON.stringify(list));
      draw();
    },
    false,
  );
}
import { today, day, shift, names, rows } from "./game.js";
import { dutyDays, schedule } from "./shift.js";
import { save } from "./store.js";
import { btn, form, line, empty, emptyAction, modal, dialog } from "./ui.js";
let date = today();
const repeat = ["한 번", "매주", "매년"];
export function eventForm(x) {
  if (x || !writable().length) return original(x);
  modal(
    "저장할 달력",
    writable()
      .map((c) =>
        btn(
          "구글 · " + c.name,
          () => googleForm(c, date),
          "wide",
        ),
      )
      .join("") +
      btn("앱 일정 · 공유 모드에서는 부부 공개", () => original(), "wide"),
  );
}
function original(x = { date, who: 2, type: "event" }) {
  form(
    "앱 일정 · 공유 모드에서는 부부 공개",
    x,
    [
      ["title", "일정"],
      ["date", "시작일", "date"],
      ["clock", "시간", "time", x.clock, "optional"],
      ["who", "누구", names],
      ["repeat", "반복", repeat],
    ],
    (v) => save({ ...v, who: +v.who, repeat: +v.repeat }),
  );
}
export function calendar(draw) {
  const m = date.slice(0, 7),
    first = m + "-01",
    // 현우 근무날 (자동 계산, 저장하지 않아요)
    duty = new Set(dutyDays(shift(first, -1), 45)),
    events = [...rows("event"), ...familyDates(), ...visible()];
  const on = (d) =>
    events
      .filter((x) =>
        x.raw
          ? x.date <= d && d < x.until
          : x.date <= d &&
            (x.date === d ||
              (x.repeat === 1 && day(x.date) === day(d)) ||
              (x.repeat === 2 && x.date.slice(5) === d.slice(5))),
      )
      .sort((a, b) => a.clock.localeCompare(b.clock));
  const pick = (d) => {
    const changed = date.slice(0, 7) !== d.slice(0, 7);
    date = d;
    if (changed) sync(d.slice(0, 7));
    draw();
  };
  const move = (n) =>
    pick(
      new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1 + n))
        .toISOString()
        .slice(0, 10),
    );
  const entry = (x, d) =>
    line(
      d.slice(5) + " " + x.clock + " " + x.title,
      x.raw
        ? label(x)
        : x.familyDay
          ? "매년 · 기념일"
          : names[x.who] + " · " + repeat[x.repeat],
      () =>
        x.raw
          ? details(x)
          : x.familyDay
            ? modal(
                x.title,
                "매년 " + x.date.slice(5) + btn("닫기", () => dialog.close()),
              )
            : eventForm(x),
      "p" + x.who,
    );
  let grid = "<i></i>".repeat(day(first)),
    soon = [];
  for (let d = first; d.startsWith(m); d = shift(d, 1)) {
    const dots = [...new Set(on(d).map((x) => x.who))]
      .map((p) => '<b class="dot p' + p + '"></b>')
      .join("");
    grid += btn(
      +d.slice(8) +
        (duty.has(d) ? '<i class="fire" aria-label="현우 근무">🚒</i>' : "") +
        "<div>" + dots + "</div>",
      () => pick(d),
      d === date ? "on" : d === today() ? "now" : "",
    );
  }
  for (let i = 0; i <= 90 && soon.length < 5; i++) {
    const d = shift(today(), i);
    for (const x of on(d)) soon.push(entry(x, d));
  }
  return (
    '<div class="calendarTools">' +
    toolbar(m) +
    btn("기념일 설정", () => importDates(draw)) +
    "</div><header>" +
    btn("◀", () => move(-1)) +
    "<h2>" +
    m +
    "</h2>" +
    btn("오늘", () => pick(today())) +
    btn("▶", () => move(1)) +
    '</header><section class="grid">' +
    [..."일월화수목금토"].map((d) => "<span>" + d + "</span>").join("") +
    grid +
    '</section><div class="calKey">' +
    // [점 색깔 번호, 이름] · 3번(학교)은 이제 쓰지 않아요
    [
      [0, "선영"],
      [1, "현우"],
      [2, "가족·집안일"],
      [4, "공휴일"],
      [5, "기념일"],
    ]
      .map(([i, t]) => '<span><b class="dot p' + i + '"></b>' + t + "</span>")
      .join("") +
    "</div><h3>" +
    date +
    "</h3>" +
    (duty.has(date)
      ? line("🚒 현우 근무", "09:00 ~ 다음날 09:00 · 눌러서 바꾸기", () => schedule(draw), "p1")
      : "") +
    (on(date)
      .map((x) => entry(x, date))
      .join("") || emptyAction("일정이 없어요", "＋ 이날 일정 추가", () => eventForm())) +
    "<h3>다가오는 일정</h3>" +
    (soon.slice(0, 5).join("") || empty("90일 안에 예정된 일정이 없어요"))
  );
}
