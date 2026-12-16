import { now } from "./mode.js";
import { CATEGORIES } from "./categories.js";
import { me, data, save } from "./store.js";
import { today, shift, writers, names } from "./game.js";
import { btn, form, line, money, emptyAction } from "./ui.js";
const labels = ["선영", "현우", "공용"];
let month = today().slice(0, 7),
  from = month + "-01",
  to = last(month),
  view = 0;
function last(m) {
  const d = new Date(m + "-01");
  d.setUTCMonth(d.getUTCMonth() + 1);
  return shift(d.toISOString().slice(0, 10), -1);
}
export function expense(
  x = {
    date: today(),
    writer: writers[me],
    method: "card",
    owner: me,
    coins: 2,
    c: "entries",
    time: now(),
  },
) {
  form(
    "지출 기록",
    x,
    [
      ["date", "날짜", "date"],
      ["category", "분류", CATEGORIES.map((s) => [s, s])],
      ["amount", "금액 (원)", "number", x.amount, 'min="1" max="99999999999"'],
      ["memo", "내용", "text", x.memo, 'optional maxlength="150"'],
      [
        "method",
        "결제수단",
        [
          ["cash", "현금"],
          ["card", "카드"],
        ],
      ],
      ["writer", "작성자", writers.map((w, i) => [w, labels[i]])],
    ],
    (v) =>
      save({
        ...v,
        amount: +v.amount,
        loggedBy:
          v.writer === "gongyong"
            ? (x.writer === "gongyong" && x.loggedBy) || writers[me]
            : v.writer,
      }),
  );
}
// 3초 기록: 금액만 넣고 끝. 분류는 나중에 "미분류"를 눌러 정해요.
export const UNSORTED = "❔미분류";
export function quickExpense() {
  form(
    "금액만 빠르게",
    { amount: "" },
    [["amount", "금액 (원)", "number", "", 'min="1" max="99999999999" inputmode="numeric" autofocus']],
    (v) =>
      save({
        date: today(),
        category: UNSORTED,
        amount: +v.amount,
        method: "card",
        writer: writers[me],
        loggedBy: writers[me],
        owner: me,
        coins: 2,
        c: "entries",
        time: now(),
      }),
    false,
  );
}
export function ledger(draw) {
  const all = data.filter((x) => x.c === "entries"),
    list = all
      .filter((x) => x.date >= from && x.date <= to)
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          (b.createdAt?.seconds || b.time / 1000 || 0) -
            (a.createdAt?.seconds || a.time / 1000 || 0),
      );
  const sum = (l) => l.reduce((n, x) => n + Number(x.amount), 0);
  const unsorted = all
    .filter((x) => x.category === UNSORTED)
    .sort((a, b) => b.date.localeCompare(a.date));
  const dining = sum(
    all.filter(
      (x) => x.date?.startsWith(month) && x.category === CATEGORIES[1],
    ),
  );
  const change = (n) => {
    month = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) - 1 + n))
      .toISOString()
      .slice(0, 7);
    from = month + "-01";
    to = last(month);
    draw();
  };
  return (
    "<header>" +
    btn("◀", () => change(-1)) +
    "<h2>" +
    month +
    "</h2>" +
    btn("▶", () => change(1)) +
    "</header><section class=ledgerTotal>" +
    // 한 달 전체면 "12월 합계", 기간을 직접 고르면 그 기간을 보여줘요
    (from === month + "-01" && to === last(month)
      ? +month.slice(5) + "월 합계"
      : from.slice(5) + " ~ " + to.slice(5) + " 합계") +
    "<h1>" +
    money(sum(list)) +
    "</h1>" +
    btn("기간 직접 고르기 ›", () =>
      form(
        "기간 선택",
        { from, to },
        [
          ["from", "시작", "date"],
          ["to", "끝", "date"],
        ],
        (v) => {
          if (v.from > v.to) throw Error("기간을 확인하세요");
          from = v.from;
          to = v.to;
          month = from.slice(0, 7);
          draw();
        },
      ),
      "link",
    ) +
    '<p class="' +
    (dining > 200000 ? "danger" : "") +
    '">' +
    month +
    " 외식·간식 " +
    money(dining) +
    (dining > 200000 ? " · " + money(dining - 200000) + " 초과" : " / 20만원") +
    '</p><div class="foodGauge" aria-hidden="true"><i style="width:' +
    Math.min(100, dining / 2000) +
    "%;background:" +
    (dining > 200000 ? "#c74530" : "#729447") +
    '"></i></div></section><div class="tabs">' +
    ["지출 내역", "분류별 합계"]
      .map((s, i) =>
        btn(
          s,
          () => {
            view = i;
            draw();
          },
          view === i ? "on" : "",
        ),
      )
      .join("") +
    "</div>" +
    (view
      ? [...new Set([...CATEGORIES, ...list.map((x) => x.category)])]
          .map((c) =>
            line(c, money(sum(list.filter((x) => x.category === c))), () => {
              view = 0;
              draw();
            }),
          )
          .join("")
      : // 분류를 아직 안 정한 기록이 있으면 맨 위에 한 줄로 알려줘요
        (unsorted.length
          ? line(
              UNSORTED + " " + unsorted.length + "건",
              "눌러서 분류 정하기 (가장 오래된 것부터)",
              () => expense(unsorted[unsorted.length - 1]),
            )
          : "") +
        list
          .map((x) =>
            line(
              (x.memo || x.category) + " · " + money(+x.amount),
              [
                x.date,
                x.category,
                x.method === "cash" ? "현금" : "카드",
                labels[writers.indexOf(x.writer)],
              ].join(" / "),
              () => expense(x),
            ),
          )
          .join("") ||
        emptyAction("이 기간에 지출이 없어요", "＋ 지출 기록", () => expense()))
  );
}
