import { gem } from "./ui.js";
import { attendance, trailButton } from "./attendance.js";
import { villageData as state, mutate, data } from "./store.js";
import { village, level, balance, expansion, house } from "./house.js";
import { rooms as roomDecor } from "./rooms.js";
import { names, today, rows, stats, levelOf } from "./game.js";
import { btn, modal, money, form } from "./ui.js";
import { rewards } from "./quests.js";
import { CATEGORIES } from "./categories.js";
import { moodZone } from "./mood.js";
import { closet } from "./closet.js";
export function panel() {
  return (
    '<section class="rpg">' +
    btn(
      house() +
        '<span class="nextRoom"><b>우리 마을 Lv.' +
        level() +
        "　" +
        gem +
        balance() +
        "</b>" +
        expansion() +
        "</span>",
      () => village(),
      "homelink",
    ) +
    // 집 그림 위에 먼지·설거지 소품이 떠 있어도 바로 들어갈 수 있게 따로 둔 버튼
    '<div class="homeGo">' +
    btn("🏠 꾸미기", () => roomDecor()) +
    btn("👗 옷장", () => closet()) +
    btn(trailButton()[0], attendance, trailButton()[1]) +
    "</div>" +
    moodZone() +
    "</section>"
  );
}
// 성장 화면 (보상함의 "🌱 성장"에서 열어요)
export function character(p) {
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
  const html = ["살림", "경제", "육아", "요리", "협동", "집사"]
    .map((s, i) => {
      const n = values[i],
        k = thresholds.filter((t) => n >= t).length - 1;
      return `<div class="skill"><div><b>${s}력</b><span>${ranks[k]}</span></div>
        <progress aria-label="${s}력" style="--fill:${["#d85d70", "#d99b26", "#8864b9", "#e97636", "#498ddb", "#619148"][i]}" value="${n}" max="${thresholds[k + 1] || n}"></progress>
        <small>${n} / ${thresholds[k + 1] || "최고"}</small></div>`;
    })
    .join("");
  modal(
    names[p] + " · Lv." + levelOf(p).level,
    `<section class="growthSheet"><div class="heroStats"><i class="sprite s${p}"></i>
    <div><strong>총 ${a.xp} XP</strong><progress aria-label="레벨 진행" value="${levelOf(p).into}" max="${levelOf(p).need}"></progress>
    <small>다음 레벨까지 ${levelOf(p).need - levelOf(p).into} XP</small><div>용돈 ${a.coins} 포인트 · 패스 ${a.tickets}/5</div></div></div>
    <div class="skills">${html}</div>${btn("‹ 보상함", () => rewards(p), "wide")}</section>`,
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
            "절약 보상 " + gem + " " + gift + " 받기",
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
            ? "<p>" + m + " 지급 완료 " + gem + " " + state().paid[m] + "</p>"
            : report(m, plans[k], true);
      })
      .join("");
  }
}
