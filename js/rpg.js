import {
  actor as p,
  me,
  switchActor,
  villageData as state,
  mutate,
  data,
  save,
} from "./store.js";
import { village, level, balance, house } from "./house.js";
import { names, today, rows, stats, monday, done, shift } from "./game.js";
import { now } from "./mode.js";
import { btn, modal, dialog, money, form, esc } from "./ui.js";
import { CATEGORIES } from "./categories.js";
import { worklist } from "./routines.js";
import { portrait } from "./village.js";
export function panel() {
  return (
    '<section class="rpg">' +
    btn(
      house() + "우리 마을 Lv." + level() + "　💎 " + balance(),
      () => village(),
      "homelink",
    ) +
    '<div class="rline">' +
    btn(names[p] + " 성장", character) +
    btn("출석·보상", attendance, "on") +
    btn(names[1 - p] + " 전환", switchActor) +
    "</div><small>기록 " +
    names[me] +
    " · 퀘스트 보상 " +
    names[p] +
    " · " +
    esc(state()["title" + p] || "새싹") +
    "</small></section>"
  );
}
function character() {
  const a = stats(p),
    d = rows("done").filter((x) => x.owner === p && !x.skip),
    count = (re) => d.filter((x) => re.test(x.title)).length;
  const values = [
    d.filter((x) => x.kind !== "baby").length,
    data.filter((x) => x.owner === p && x.c === "entries").length +
      Object.keys(state().paid || {}).length,
    d.filter((x) => x.kind === "baby").length +
      rows("note").filter((x) => x.owner === p).length,
    count(/요리|밥|설거지|식사|주방|냉장고|식탁/),
    d.filter((x) => x.duo).length,
    count(/고양이|샤워|샤샤|화장실 모래/),
  ];
  const thresholds = [0, 10, 50, 100, 300, 500, 1000, 3000],
    ranks = ["새싹", "초보", "달인", "술사", "고수", "마스터", "전설", "신"];
  const titles = [
    "새싹",
    ...[
      [count(/설거지/), 100, "설거지의 신"],
      [values[5], 50, "고양이의 선택을 받은 자"],
      [values[4], 100, "환상의 짝꿍"],
      [Object.keys(state().paid || {}).length, 1, "알뜰살뜰"],
      [a.xp, 4900, "마을의 수호자"],
    ]
      .filter(([n, t]) => n >= t)
      .map((x) => x[2]),
  ];
  const html = ["살림", "경제", "육아", "요리", "협동", "집사"]
    .map((s, i) => {
      const n = values[i],
        k = thresholds.filter((t) => n >= t).length - 1;
      for (let j = 1; j <= k; j++) titles.push(s + " " + ranks[j]);
      return (
        "<p>" +
        s +
        "력 · " +
        ranks[k] +
        "　" +
        n +
        " / " +
        (thresholds[k + 1] || "최고") +
        '<progress style="accent-color:' +
        ["#e47488", "#dda430", "#8864b9", "#e97636", "#498ddb", "#619148"][i] +
        '" value="' +
        n +
        '" max="' +
        (thresholds[k + 1] || n) +
        '"></progress></p>'
      );
    })
    .join("");
  modal(
    names[p] + " · Lv." + (1 + Math.floor(a.xp / 100)),
    '<i class="sprite avatar s'+p+'"></i>' +
      " " +
      a.xp +
      " XP · " +
      a.coins +
      " 골드" +
      html +
      "<h3>획득한 칭호 · 눌러서 장착</h3>" +
      titles
        .map((t) =>
          btn(
            t,
            async () => {
              await mutate((v) => (v["title" + p] = t));
              character();
            },
            state()["title" + p] === t ? "on" : "",
          ),
        )
        .join(""),
  );
}
function attendance() {
  const day = today(),
    last = state()["visit" + me],
    hit = day === last?.day,
    n = hit ? last.n : last?.day === shift(day, -1) ? (last.n % 7) + 1 : 1,
    prize = [1, 2, 3, 4, 5, 7, 15][n - 1];
  const bonus = [0, 1]
    .map((f) => {
      const tasks = worklist().filter(
          (q) => q.freq === f && [p, 2].includes(q.who),
        ),
        id = "bonus_" + p + "_" + f + "_" + (f ? monday(day) : day),
        paid = rows("bonus").some((x) => x.id === id);
      const [xp, coins, gems] = f ? [100, 30, 10] : [30, 10, 3],
        label =
          (f ? "주간" : "오늘") +
          " 전체 · " +
          xp +
          " XP · " +
          coins +
          " 골드 · 💎" +
          gems;
      return paid
        ? "<p>" + label + " ✓</p>"
        : tasks.length && tasks.every((q) => done(q, p) && !done(q, p).skip)
          ? btn(
              label + " 받기",
              async () => {
                await save(
                  {
                    id,
                    type: "bonus",
                    owner: p,
                    xp,
                    coins,
                    gems,
                    date: day,
                    time: now(),
                  },
                  false,
                  true,
                );
                dialog.close();
              },
              "wide on",
            )
          : "<p>" + label + "</p>";
    })
    .join("");
  modal(
    "오늘의 보상 · 💎 " + balance(),
    '<div class="treasure '+(hit?'opened':'')+'"></div><h3>' +
      names[me] +
      " · 연속 출석 " +
      n +
      '일차</h3><div class="shelf">' +
      [1, 2, 3, 4, 5, 7, 15]
        .map(
          (x, i) =>
            "<div>" +
            (i < n - 1 + Number(hit) ? "🐾" : i + 1 + "일") +
            "<br>+" +
            x +
            "</div>",
        )
        .join("") +
      "</div>" +
      (hit
        ? "<p>오늘 보석 " + prize + "개를 받았어요.</p>"
        : btn(
            "출석 보상 받기 · 💎 " + prize,
            async () => {
              await mutate((v) => {
                if (v["visit" + me]?.day === day)
                  throw Error("이미 출석했어요");
                v["visit" + me] = { day, n };
                if (n === 7) v.stamp = true;
                v.credit = (v.credit || 0) + prize;
              });
              attendance();
            },
            "primary wide goldplate",
          )) +
      "<h3>" +
      names[p] +
      " · 집안일 완료 보너스</h3>" +
      bonus +
      "<p>면제 없이 현재 열린 담당 집안일을 모두 완료하면 받을 수 있어요. 개인 5레벨마다 공동 보석 20개가 쌓여요. 7일 출석 시 발자국 장식을 드려요. 개인 5·10·25·50레벨마다 보관함에 액자·드레스·별빛·왕실 장식이 각각 최대 5단계까지 열려요.</p>" +
      btn("월 예산 · 절약 보상", budget),
  );
}
const cats = ["전체", ...CATEGORIES];
export function budget() {
  const month = today().slice(0, 7),
    plans = state().plans || {},
    prev = Object.keys(plans)
      .filter((k) => k <= month)
      .sort()
      .pop(),
    values = plans[prev] || cats.map((_, i) => (i === 2 ? 200000 : 0));
  function report(m, limits, claim) {
    const list = data.filter((x) => x.c === "entries" && x.date?.startsWith(m)),
      results = [];
    const body = limits
      .map((limit, i) => {
        if (!limit || limit < 0) return "";
        const sum = list
          .filter((x) =>
            i
              ? x.category === cats[i]
              : limits[cats.indexOf(x.category)] !== -1,
          )
          .reduce((a, x) => a + Number(x.amount), 0);
        const rate = sum / limit;
        results.push(rate);
        return (
          "<p>" +
          cats[i] +
          " · " +
          money(sum) +
          " / " +
          money(limit) +
          '<progress style="accent-color:' +
          (rate > 1 ? "red" : "green") +
          '" value="' +
          Math.min(1, rate) +
          '" max="1"></progress>' +
          money(Math.abs(limit - sum)) +
          (rate > 1 ? " 초과" : " 남음") +
          "</p>"
        );
      })
      .join("");
    const rate = Math.max(...results),
      gift =
        !results.length || rate > 1
          ? 0
          : rate > 0.9
            ? 10
            : rate > 0.8
              ? 20
              : rate > 0.7
                ? 35
                : 50;
    return (
      "<h3>" +
      m +
      "</h3>" +
      body +
      (claim && gift && list.length
        ? btn(
            "절약 보상 💎 " + gift + " 받기",
            async () => {
              await mutate((v) => {
                v.paid ??= {};
                if (v.paid[m]) throw Error("이미 받았어요");
                v.paid[m] = gift;
                v.credit = (v.credit || 0) + gift;
              });
              budget();
            },
            "primary",
          )
        : "")
    );
  }
  modal(
    "월 예산 · 절약 보상",
    report(month, values, false) +
      btn(
        "예산 설정",
        () =>
          form(
            "월 예산 · 0 미설정, -1 제외",
            {},
            cats.map((s, i) => [
              "b" + i,
              s,
              "number",
              values[i],
              'min="' + (i ? -1 : 0) + '"',
            ]),
            (o) =>
              mutate((v) => {
                v.plans ??= {};
                v.plans[month] = cats.map((_, i) => Number(o["b" + i]));
              }),
          ),
        "on",
      ) +
      "<p>설정한 달부터 매월 유지돼요. 지출이 있는 달은 다음 달부터 가장 높은 예산 사용률 기준으로 한 번만 받아요. 70·80·90·100% 이하일 때 각각 보석 50·35·20·10개예요. 초과 시 차감은 없어요.</p>" +
      past(),
  );
  function past() {
    const months = [
      ...new Set(
        data
          .filter((x) => x.c === "entries" && x.date)
          .map((x) => x.date.slice(0, 7)),
      ),
    ]
      .filter((m) => /^\d{4}-\d\d$/.test(m) && m < month)
      .sort()
      .reverse();
    return months
      .map((m) => {
        const k = Object.keys(plans)
          .filter((k) => k <= m)
          .sort()
          .pop();
        return !k
          ? ""
          : state().paid?.[m]
            ? "<p>" + m + " 지급 완료 💎 " + state().paid[m] + "</p>"
            : report(m, plans[k], true);
      })
      .join("");
  }
}
