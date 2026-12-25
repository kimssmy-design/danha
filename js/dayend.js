// 🌙 오늘 마치기: 잠들기 전 정산 화면. 오늘 한 일만 장소별로 한 줄씩 올라와요.
// 못 한 일은 보여주지 않고, 안 눌러도 손해가 없어요 (저장하는 것도 없어요).
import { actor as me, data } from "./store.js";
import { today, rows, writers } from "./game.js";
import { btn, modal, dialog } from "./ui.js";
import { PLACES, placeOf } from "./routines.js";
import { now } from "./mode.js";
import { sprite } from "./juice.js";
import { tally } from "./audio.js";

// 저녁 7시부터 보여요 (한국 시간)
export const evening = () => new Date(now() + 9 * 3600000).getUTCHours() >= 19;

function summary() {
  const d = today(),
    mine = data.filter((x) => x.owner === me && x.date === d),
    tasks = rows("task"),
    sum = (l, f) => l.reduce((a, x) => a + f(x), 0),
    doneRows = mine.filter((x) => x.type === "done" && !x.skip),
    out = [];
  const place = (x) => placeOf(tasks.find((q) => x.id.startsWith(q.id + "_")) || x);
  const chores = doneRows.filter((x) => x.kind !== "baby");
  for (const [k, name] of PLACES) {
    const l = chores.filter((x) => place(x) === k);
    if (l.length) out.push([k, name, l.length, sum(l, (x) => x.xp || 0)]);
  }
  const add = (k, name, l, f) => l.length && out.push([k, name, l.length, sum(l, f)]);
  add("care", "단하 돌봄", doneRows.filter((x) => x.kind === "baby"), (x) => x.xp || 0);
  add("star", "함께 도움", mine.filter((x) => x.type === "assist"), (x) => x.xp || 0);
  add("all", "단하 일기", mine.filter((x) => x.type === "note"), (x) => x.xp ?? 10);
  add(
    "ledger",
    "가계부",
    data.filter((x) => x.c === "entries" && x.date === d && (x.owner === me || x.loggedBy === writers[me])),
    (x) => x.xp ?? (x.coins ? 5 : 0),
  );
  return out;
}
export function dayEnd() {
  const list = summary(),
    total = list.reduce((a, x) => a + x[3], 0),
    n = list.length;
  modal(
    "🌙 오늘 마치기",
    '<div class="deBox" style="--n:' + n + '">' +
      (n
        ? '<ul class="deList">' +
          list
            .map(
              ([k, name, c, xp], i) =>
                '<li style="--i:' + i + '">' + sprite(k) + "<b>" + name + "</b><span>×" + c + "</span><em>" + (xp ? "+" + xp : "✓") + "</em></li>",
            )
            .join("") +
          '</ul><p class="deTotal"><small>오늘 모은 경험치</small><b>' + total + " XP</b></p>"
        : '<p class="deRest">오늘은 푹 쉬었어요.<br>이것도 좋은 하루예요.</p>') +
      '<p class="deCat">' + sprite("cat") + "<span>" + (n ? "수고했어. 이제 내 옆에서 자." : "나도 같이 쉬었어. 잘 자.") + "</span></p>" +
      btn("잘 자요", () => dialog.close(), "primary") +
      "</div>",
  );
  tally(n);
}
