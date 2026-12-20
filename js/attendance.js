import { gem } from "./ui.js";
import { me, actor as player, villageData, mutate, save } from "./store.js";
import { today, shift, names, rows, done, monday } from "./game.js";
import { now } from "./mode.js";
import { btn, modal } from "./ui.js";
import { worklist } from "./routines.js";
import { balance } from "./house.js";
// 주간 도장판: 이번 주(월~일)에 들어온 날마다 도장 1개, 5개면 완성.
// 연속이 아니어도 돼요. 하루 빠져도 손해 없이 이어서 찍어요.
const gifts = [3, 4, 5, 7, 15];
const board = () => {
  const last = villageData()["visit" + me],
    week = monday(today()),
    hit = last?.day === today();
  // 예전 연속 출석 기록(week 없음)은 새 판으로 시작
  const count = last?.week === week ? last.n : hit ? 1 : 0;
  return { hit, count, full: count >= gifts.length, week };
};
export const visited = () => {
  const b = board();
  return b.hit || b.full;
};

function bonus(f, day, p) {
  const tasks = worklist().filter(
    (q) => q.freq === f && [p, 2].includes(q.who),
  );
  // 패스한 일도 함께 세요. 전부가 아니라 70%만 채우면 보너스 (완벽하지 않아도 충분해요)
  const count = tasks.filter((q) => done(q, p)).length,
    need = Math.ceil(tasks.length * 0.7);
  const id = ["bonus", p, f, f ? monday(day) : day].join("_");
  const paid = rows("bonus").some((x) => x.id === id);
  // 보석은 이 "충분히 했어요" 보너스로만 받아요.
  const [xp, coins, gems] = f ? [100, 30, 15] : [30, 10, 5];
  const ready = !paid && count && count >= need;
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
    need +
    (tasks.length > need ? '<small class="of"> (전체 ' + tasks.length + ")</small>" : "") +
    "<small>" +
    xp +
    " XP　" +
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
    { hit, count, full, week } = board();
  const n = hit || full ? count : count + 1,
    prize = gifts[n - 1];
  const grid = gifts
    .map((x, i) => {
      const claimed = i < count,
        current = !hit && !full && i === count;
      return (
        '<div class="stamp ' +
        (claimed ? "collected" : current ? "available" : "") +
        '"><span>' +
        (current ? "오늘" : i + 1 + "번째") +
        "</span><strong>" +
        (claimed ? "✓" : gem) +
        " +" +
        x +
        "</strong>" +
        (i === gifts.length - 1 ? "<small>발자국 장식</small>" : "") +
        "</div>"
      );
    })
    .join("");
  async function claim() {
    if (who !== me || day !== today()) return attendance();
    await mutate((v) => {
      const last = v["visit" + who];
      if (last?.day === day) throw Error("이미 출석했어요");
      const done = last?.week === week ? last.n : 0;
      if (done >= gifts.length) throw Error("이번 주 도장판을 다 채웠어요");
      v["visit" + who] = { day, n: done + 1, week };
      if (done + 1 === gifts.length) v.stamp = true;
      v.credit = (v.credit || 0) + gifts[done];
    });
    attendance();
  }
  const title = hit ? "출석 완료" : full ? "이번 주 완성!" : "오늘의 선물";
  modal(
    "출석 보상",
    '<div class="rewardTop"><div class="treasure ' +
      (hit ? "opened" : "") +
      '"></div><div><small>' +
      names[me] +
      " · 이번 주 도장 " +
      n +
      "/" +
      gifts.length +
      "</small><h3>" +
      title +
      "</h3><b>" +
      gem +
      " +" +
      (prize || 0) +
      "</b></div><small>보유<br>" +
      gem +
      " " +
      balance() +
      '</small></div><div class="weekGifts">' +
      grid +
      "</div>" +
      (full
        ? '<div class="received">✓ 이번 주 도장판 완성! 월요일에 새 판이 열려요</div>'
        : hit
          ? '<div class="received">✓ 다음에 들어오면 보석 ' + gifts[count] + "개</div>"
          : btn("보석 " + prize + "개 받기", claim, "wide takeGift")) +
      '<div class="bonusHead">' +
      names[player] +
      " · 완료 보너스</div>" +
      bonus(0, day, player) +
      bonus(1, day, player) +
      "<details><summary>보상 조건</summary><p>열린 담당 집안일의 70%(패스 포함)만 해도 받아요. 도장은 이번 주에 들어온 날마다 1개씩, 연속이 아니어도 괜찮아요. 보석은 가족이 함께 써요.</p></details>",
  );
}
