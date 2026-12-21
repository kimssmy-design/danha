import { dateNow, testing } from "./mode.js";
import { homeDays } from "./shift.js";
import { data, save, villageData, mutate } from "./store.js";
export const names = ["선영", "현우", "함께"],
  writers = ["seonyeong", "hyunwoo", "gongyong"];
export const today = dateNow;
export const shift = (d, n) =>
  new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10);
export const day = (d) => new Date(d).getUTCDay();
export const monday = (d) => shift(d, -((day(d) + 6) % 7));
export const rows = (t) => data.filter((x) => x.c === "items" && x.type === t);
// 완료 기록 찾기. "함께" 퀘스트도 이제 한 사람만 하면 완료예요.
// (예전 방식으로 사람마다 따로 남긴 기록 "_0"·"_1"도 완료로 봐요)
export const done = (q, p) => {
  const list = rows("done"),
    one = list.find((x) => x.id === doneId(q, p));
  if (one || q.who !== 2) return one;
  const old = (o) => list.find((x) => x.id === [q.id, period(q), o].join("_"));
  return old(p) || old(1 - p);
};
export function period(q, d = today()) {
  if (!q.freq) return d;
  if (q.rule?.startsWith("매달")) return d.slice(0, 7);
  if (q.rule?.startsWith("분기"))
    return d.slice(0, 4) + "Q" + Math.ceil(+d.slice(5, 7) / 3);
  return monday(d);
}
export const doneId = (q, p) =>
  [q.id, period(q), "one"].join("_");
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
        ["done", "practice", "note", "bonus", "assist"].includes(x.type) ||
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
    tickets: tickets(list),
    // 주간 목표는 집안일만 세요 (육아는 나눠서 비교할 일이 아니라서 빼요)
    count: hits.filter((x) => x.kind !== "baby" && x.date >= monday(today())).length,
  };
}
// ── 패스권 ──
// 매주 월요일 5장씩 새로 생기고, 남은 건 이월되지 않아요 (모아 둘 필요 없게).
// 힘든 날 몰아서 써도 돼요. 패스한 일은 "오늘은 패스 ✓"로 완료 칸에 함께 세요.
// (예전 면제 기록 skip 을 그대로 패스로 셉니다)
export const PASSES = 5;
function tickets(list) {
  const w = monday(today());
  return Math.max(0, PASSES - list.filter((x) => x.type === "done" && x.skip && x.date >= w).length);
}
// ── 선영 전용 모드 ──
// 주간 목표·소원은 선영 기준이에요. 현우가 한 집안일은 "도와줬어요"로 선영 목표에 더해지기만 하고,
// 현우에게는 목표·미달·재촉이 없어요. 패스는 목표에 넣지 않아요 (직접 한 일만).
export const familyGoal = (w = monday(today())) => target(0, w);
export const helps = (w = monday(today())) =>
  rows("done").filter((x) => x.owner === 1 && !x.skip && x.kind !== "baby" && monday(x.date) === w).length;
export const familyCount = (w = monday(today())) =>
  helps(w) +
  rows("done").filter((x) => x.owner === 0 && !x.skip && x.kind !== "baby" && monday(x.date) === w).length;

// ── 레벨 곡선 ──
// 다음 레벨까지 필요한 XP가 100, 120, 140 … 처럼 조금씩 늘어나요.
// 예전 방식(100 XP마다 1레벨)으로 이미 오른 레벨은 그대로 두고,
// 바꾼 시점 이후에 번 XP부터 새 곡선을 적용해요 (마을 데이터의 levelBase).
const need = (L) => 100 + 20 * (L - 1);
const oldLevel = (xp) => 1 + Math.floor(xp / 100);
export function leveling(xp, key) {
  const base = villageData().levelBase?.[key] || { level: 1, xp: 0 };
  let level = base.level,
    into = Math.max(0, xp - base.xp);
  while (into >= need(level)) {
    into -= need(level);
    level++;
  }
  return { level, into, need: need(level) };
}
export const levelOf = (p) => leveling(stats(p).xp, "p" + p);
export const villageXp = () =>
  stats(0).xp + stats(1).xp + (testing ? villageData().practice || 0 : 0);
// 지금 XP에서 목표 레벨까지 남은 XP
export function xpTo(goal, xp, key) {
  const s = leveling(xp, key);
  if (s.level >= goal) return 0;
  let n = s.need - s.into;
  for (let L = s.level + 1; L < goal; L++) n += need(L);
  return n;
}
// 처음 한 번만: 지금 레벨을 기준점으로 저장
async function freezeLevels() {
  if (villageData().levelBase) return;
  const snap = (xp, cap = 999) => ({
    level: Math.min(cap, oldLevel(xp)),
    xp: xp - (xp % 100),
  });
  const base = {
    p0: snap(stats(0).xp),
    p1: snap(stats(1).xp),
    village: snap(villageXp(), 100),
  };
  await mutate((v) => {
    if (!v.levelBase) v.levelBase = base;
  }).catch(() => {});
}

// ── 주간 정산: 벌칙 대신 소원 카드 ──
// 지난주에 선영이 목표(직접 한 일 + 현우 도움)를 채우면 가족 보석 20개 +
// 각자의 소원 카드 하나씩이 뽑혀요. 못 채워도 아무것도 깎이지 않아요.
// (예전 규칙으로 생긴 차감 기록은 지우지 않고 그대로 둬요.)
let running = false;
export async function settle() {
  if (running) return;
  running = true;
  try {
    await freezeLevels();
    const week = monday(today()),
      start = data.find((x) => x.c === "weeks" && x.id === "start");
    if (!start)
      return await save({ c: "weeks", id: "start", date: week }, false, true);
    const w = shift(week, -7),
      id = "wish_" + w;
    if (w < start.date) return;
    if (rows("wish").some((x) => x.id === id)) return;
    if (data.some((x) => x.c === "weeks" && x.date === w && x.owner != null))
      return; // 예전 규칙으로 이미 정산된 주
    const met = familyCount(w) >= familyGoal(w);
    if (!met) return;
    const wish = (o) => {
      const cards = rows("card").filter((x) => x.owner === o);
      return (
        cards[Math.floor(Math.random() * cards.length)]?.title ||
        "원하는 소원 하나"
      );
    };
    await save(
      {
        id,
        type: "wish",
        date: w,
        time: Date.parse(week + "T00:00:00+09:00"),
        gems: 20,
        // 소원은 선영이 나에게 주는 상 (현우 몫은 없어요)
        wishes: [wish(0), null],
      },
      false,
      true,
    );
  } finally {
    running = false;
  }
}

export function target(p, w = monday(today()), raw = false) {
  const goal =
    data
      .filter((x) => x.c === "targets" && x.owner === p && x.week <= w)
      .sort((a, b) => b.week.localeCompare(a.week))[0]?.goal ?? 15;
  // 현우는 집에 있는 날 수만큼만 (예: 7일 중 5일 → 15건의 5/7 = 11건)
  return p === 1 && !raw ? Math.ceil((goal * homeDays(w)) / 7) : goal;
}
