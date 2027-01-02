import { gem } from "./ui.js";
import { data, me, actor as player, villageData, mutate, save } from "./store.js";
import { today, shift, names, rows, done, monday } from "./game.js";
import { now } from "./mode.js";
import { btn, modal } from "./ui.js";
import { worklist, optional } from "./routines.js";
import { folded } from "./mood.js";
import { balance } from "./house.js";
import { madeOn } from "./quotes.js";
// ── 발자국 길: 초기화 없이 계속 이어지는 출석 ──
// 작은 행동 하나(집안일·육아 체크, 5분 시작)를 한 날이나 "쉬는 날"을 고른 날마다 발자국 1개.
// 빠진 날은 세지도 보여주지도 않아요. 깜빡하고 못 받은 발자국도 다음에 한꺼번에 받아요.
// 기록: items/family-rpg 의 trail0 / trail1 = { day: 마지막 발자국 날, n: 모은 수 }
const STEP = 3, // 발자국마다
  EVERY = 5,
  MILE = 10, // 5개마다 한 번 더
  BACK = 5; // 3일 이상 쉬고 돌아온 날
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
function trail(v = villageData()) {
  const day = today(),
    old = v["visit" + me];
  // 처음 바뀌는 날: 예전 도장판에 찍은 도장을 발자국으로 이어 받아요
  const t = v["trail" + me] || { day: old?.day || "", n: old?.n || 0 },
    from = t.day || shift(day, -1);
  const days = new Set();
  for (const x of data) {
    if (x.c !== "items") continue;
    if ((x.type === "done" && !x.skip) || x.type === "start") {
      if (x.owner === me) days.add(x.date);
    } else if (x.type === "note") {
      // 사진 일기·단하 어록도 작은 행동 하나예요 (적은 날 기준)
      if (x.owner === me) days.add(madeOn(x));
    } else if (x.id.startsWith("mood_rest_") && x.id.endsWith("_" + me)) days.add(x.id.slice(10, 20));
  }
  const open = [...days].filter((d) => d > from && d <= day).sort();
  let last = t.day,
    n = t.n,
    gems = 0,
    back = false;
  for (const d of open) {
    n++;
    gems += STEP + (n % EVERY ? 0 : MILE);
    if (last && gap(last, d) > 3) {
      gems += BACK;
      back = true;
    }
    last = d;
  }
  return { n: t.n, next: n, last, open: open.length, gems, back, hit: t.day === day };
}
// 홈 버튼: [문구, 모양]
export function trailButton() {
  const t = trail();
  return t.open
    ? ["🐾 찍기", "on"]
    : ["🐾 " + t.n + "걸음", t.hit ? "mint" : ""];
}

function bonus(f, day, p) {
  // 한 일은 모두 세고(하고 싶을 때 하는 일·패스 포함), 기준은 "꼭 할 일"의 70%만.
  // 할 일이 아무리 많아도 하루 5개 · 한 주 3개면 충분해요
  const tasks = worklist().filter((q) => {
    if (q.freq !== f || ![p, 2].includes(q.who)) return false;
    const hit = done(q, p);
    return !hit || !f || hit.date >= monday(day); // 지난주에 끝낸 매달·분기 일은 빼요
  });
  const must = tasks.filter(
    (q) => !optional(q) && q.rule !== "여유 있는 날" && !folded(q, p),
  );
  const count = tasks.filter((q) => done(q, p)).length,
    need = Math.max(1, Math.min(f ? 3 : 5, Math.ceil(must.length * 0.7)));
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
    Math.min(count, need) +
    "/" +
    need +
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
    t = trail(),
    // 지금 걷고 있는 5칸
    base = Math.floor(Math.max(0, t.open ? t.n : t.n - 1) / EVERY) * EVERY;
  const grid = Array.from({ length: EVERY }, (_, i) => {
    const k = base + i + 1,
      state = k <= t.n ? "collected" : k <= t.next ? "available" : "";
    return (
      '<div class="stamp ' + state + (k === t.n + 1 && !t.hit ? " todayStep" : "") + '"><span>' + (k === t.n + 1 && !t.hit ? "오늘" : k) + "</span><strong>" +
      (state === "collected" ? "🐾" : gem + "+" + (STEP + (k % EVERY ? 0 : MILE))) +
      "</strong></div>"
    );
  }).join("");
  async function claim() {
    if (who !== me || day !== today()) return attendance();
    await mutate((v) => {
      const now = trail(v);
      if (!now.open) throw Error("이미 받은 발자국이에요");
      v["trail" + who] = { day: now.last, n: now.next };
      v.credit = (v.credit || 0) + now.gems;
    });
    attendance();
  }
  const left = EVERY - (t.next % EVERY);
  modal(
    "발자국 길",
    '<div class="rewardTop"><div class="treasure ' +
      (t.hit && !t.open ? "opened" : "") +
      '"></div><div><small>' +
      names[me] +
      " · 모은 발자국 " +
      t.n +
      "개</small><h3>" +
      (t.back ? "다시 와서 반가워!" : t.open ? "발자국 도착!" : t.hit ? "오늘도 한 걸음" : "다음은 " + (t.n + 1) + "번째") +
      "</h3><b>" +
      (t.open ? gem + " +" + t.gems : "") +
      "</b></div><small>보유<br>" +
      gem +
      " " +
      balance() +
      '</small></div><div class="weekGifts">' +
      grid +
      "</div>" +
      (t.open
        ? btn((t.open > 1 ? "발자국 " + t.open + "개 · " : "") + "보석 " + t.gems + "개 받기", claim, "wide takeGift")
        : '<div class="received">' +
          (t.hit
            ? "✓ " + left + "걸음 더 가면 보석 " + MILE + "개 더!"
            : "집안일을 1개 하면 오늘 발자국이 찍혀요") +
          "</div>") +
      '<div class="bonusHead">' +
      names[player] +
      " · 완료 보너스</div>" +
      bonus(0, day, player) +
      bonus(1, day, player) +
      "<details><summary>보상 조건</summary><p>집안일이나 육아를 1개 체크하거나, ▶ 5분을 시작하면 그날 발자국이 찍혀요. 쉬는 날을 골라도 찍혀요. 며칠 쉬어도 그 자리에서 이어지고, 3일 이상 쉬고 오면 보석 " +
      BACK +
      "개를 더 드려요. 완료 보너스는 꼭 할 일의 70%면 받아요. 많아도 하루 5개, 한 주 3개면 충분해요. 하고 싶을 때 하는 일은 안 해도 되고, 하면 개수에 보태져요.</p></details>",
  );
}
