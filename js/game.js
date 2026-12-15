import { dateNow } from "./mode.js";
import { data, save } from "./store.js";
export const names = ["선영", "현우", "함께"],
  writers = ["seonyeong", "hyunwoo", "gongyong"];
export const today = dateNow;
export const shift = (d, n) =>
  new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10);
export const day = (d) => new Date(d).getUTCDay();
export const monday = (d) => shift(d, -((day(d) + 6) % 7));
export const rows = (t) => data.filter((x) => x.c === "items" && x.type === t);
export const done = (q, p) => rows("done").find((x) => x.id === doneId(q, p));
export function period(q, d = today()) {
  if (!q.freq) return d;
  if (q.rule?.startsWith("매달")) return d.slice(0, 7);
  if (q.rule?.startsWith("분기"))
    return d.slice(0, 4) + "Q" + Math.ceil(+d.slice(5, 7) / 3);
  return monday(d);
}
export const doneId = (q, p) =>
  [q.id, period(q), q.who === 2 ? p : "one"].join("_");
export function stats(p) {
  const list = data.filter(
      (x) =>
        x.owner === p &&
        (x.time ?? 0) < Date.parse(shift(today(), 1) + "T00:00:00+09:00"),
    ),
    hits = list.filter((x) => x.type === "done");
  const xp = list
    .filter(
      (x) =>
        ["done", "practice", "note", "bonus"].includes(x.type) ||
        x.c === "entries",
    )
    .reduce(
      (a, x) =>
        a +
        (x.xp ??
          (x.type === "note" ? 10 : x.c === "entries" && x.coins ? 5 : 0)),
      0,
    );
  let coins = 0;
  for (const x of list.slice().sort((a, b) => a.time - b.time)) {
    if (x.c === "weeks") coins = Math.max(0, coins - 50);
    else coins += x.coins || 0;
  }
  let streak = 0,
    d = today();
  const dates = new Set(hits.map((x) => x.date));
  if (!dates.has(d)) d = shift(d, -1);
  while (dates.has(d)) {
    streak++;
    d = shift(d, -1);
  }
  return {
    coins,
    xp,
    streak,
    total: hits.length,
    tickets: Math.floor(xp / 100) - hits.filter((x) => x.skip).length,
    count: hits.filter((x) => x.date >= monday(today())).length,
  };
}
let running = false;
export async function settle() {
  if (running) return;
  running = true;
  try {
    const week = monday(today()),
      start = data.find((x) => x.c === "weeks" && x.id === "start");
    if (!start)
      return await save({ c: "weeks", id: "start", date: week }, false, true);
    for (let w = start.date; w < week; w = shift(w, 7))
      for (const owner of [0, 1]) {
        const id = w + "_" + owner;
        if (data.some((x) => x.c === "weeks" && x.id === id)) continue;
        const count = rows("done").filter(
          (x) => x.owner === owner && monday(x.date) === w,
        ).length;
        if (count >= target(owner, w)) continue;
        const cards = rows("card").filter((x) => x.owner !== owner);
        await save(
          {
            id,
            c: "weeks",
            date: w,
            owner,
            time: Date.parse(shift(w, 7) + "T00:00:00+09:00"),
            title:
              cards[Math.floor(Math.random() * cards.length)]?.title ||
              "설거지 3일",
          },
          false,
          true,
        );
      }
  } finally {
    running = false;
  }
}

export function target(p, w = monday(today())) {
  return (
    data
      .filter((x) => x.c === "targets" && x.owner === p && x.week <= w)
      .sort((a, b) => b.week.localeCompare(a.week))[0]?.goal ?? 15
  );
}
