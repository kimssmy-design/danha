import { gem } from "./ui.js";
import { me, actor as player, villageData, mutate, save } from "./store.js";
import { today, shift, names, rows, done, monday } from "./game.js";
import { now } from "./mode.js";
import { btn, modal } from "./ui.js";
import { worklist } from "./routines.js";
import { balance } from "./house.js";
const gifts = [1, 2, 3, 4, 5, 7, 15];
export const visited = () => villageData()["visit" + me]?.day === today();

function bonus(f, day, p) {
  const tasks = worklist().filter(
    (q) => q.freq === f && [p, 2].includes(q.who),
  );
  const count = tasks.filter((q) => {
    const x = done(q, p);
    return x && !x.skip;
  }).length;
  const id = ["bonus", p, f, f ? monday(day) : day].join("_");
  const paid = rows("bonus").some((x) => x.id === id);
  const [xp, coins, gems] = f ? [100, 30, 10] : [30, 10, 3];
  const ready = !paid && count && count === tasks.length;
  async function collect() {
    if (day !== today() || p !== player) return attendance();
    await save(
      { id, type: "bonus", owner: p, xp, coins, gems, date: day, time: now() },
      false,
      true,
    );
    attendance();
  }
  return (
    '<div class="bonusRow"><div><strong>' +
    (f ? "주간" : "오늘") +
    " 집안일</strong> " +
    count +
    "/" +
    tasks.length +
    "<small>" +
    xp +
    " XP　" +
    coins +
    " 골드　" +
    gem +
    gems +
    "</small></div>" +
    (ready
      ? btn("받기", collect, "primary")
      : "<b>" +
        (paid ? "수령 완료" : tasks.length ? "진행 중" : "대상 없음") +
        "</b>") +
    "</div>"
  );
}
export function attendance() {
  const day = today(),
    who = me,
    last = villageData()["visit" + who],
    hit = visited();
  const n = hit ? last.n : last?.day === shift(day, -1) ? (last.n % 7) + 1 : 1;
  const prize = gifts[n - 1];
  const grid = gifts
    .map((x, i) => {
      const claimed = i < n - 1 + Number(hit),
        current = i === n - 1;
      return (
        '<div class="stamp ' +
        (claimed ? "collected" : current ? "available" : "") +
        '"><span>' +
        (current ? "오늘" : i + 1 + "일") +
        "</span><strong>" +
        (claimed ? "✓" : gem) +
        " +" +
        x +
        "</strong>" +
        (i === 6 ? "<small>발자국 장식</small>" : "") +
        "</div>"
      );
    })
    .join("");
  async function claim() {
    if (who !== me || day !== today()) return attendance();
    await mutate((v) => {
      if (v["visit" + who]?.day === day) throw Error("이미 출석했어요");
      v["visit" + who] = { day, n };
      if (n === 7) v.stamp = true;
      v.credit = (v.credit || 0) + prize;
    });
    attendance();
  }
  const title = hit ? "출석 완료" : "오늘의 선물";
  modal(
    "출석 보상",
    '<div class="rewardTop"><div class="treasure ' +
      (hit ? "opened" : "") +
      '"></div><div><small>' +
      names[me] +
      " · 연속 " +
      n +
      "일차</small><h3>" +
      title +
      "</h3><b>" +
      gem +
      " +" +
      prize +
      "</b></div><small>보유<br>" +
      gem +
      " " +
      balance() +
      '</small></div><div class="weekGifts">' +
      grid +
      "</div>" +
      (hit
        ? '<div class="received">✓ ' +
          (n === 7
            ? "7일 완주! 내일부터 새 출석판"
            : "내일 보석 " + gifts[n] + "개") +
          "</div>"
        : btn("보석 " + prize + "개 받기", claim, "wide takeGift")) +
      '<div class="bonusHead">' +
      names[player] +
      " · 완료 보너스</div>" +
      bonus(0, day, player) +
      bonus(1, day, player) +
      "<details><summary>보상 조건</summary><p>면제 없이 열린 담당 집안일을 모두 완료하세요. 출석을 쉬면 1일차부터 시작해요. 보석은 가족이 함께 써요.</p></details>",
  );
}
