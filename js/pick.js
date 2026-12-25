// "지금 하나만": 할 일이 길게 나열되면 고르다 지치니까, 지금 할 일 하나만 골라 보여줘요.
// 고르는 순서: 밀린 일 → 곧 할 시각인 일 → 데일리 → 평소 짧게 끝나는 일 → 원래 순서
// "다른 거"를 눌러도 불이익은 없어요. (넘긴 일은 앱을 다시 열면 다시 후보가 돼요)
import { worklist, slot, optional } from "./routines.js";
import { done } from "./game.js";
import { status, energyOf, folded } from "./mood.js";
import { usual } from "./start.js";
import { now } from "./mode.js";

const skipped = new Set();
const kstMin = () => {
  const d = new Date(now() + 9 * 3600000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};
// 요일이 정해진 정기 일(매주 토, 매달 첫 토, 분기 첫 일 …)은 그 요일에만 추천해요.
// (마감이 지나 밀린 일이면 요일과 상관없이 추천)
const kstDay = () => new Date(now() + 9 * 3600000).getUTCDay();
function dayOK(q, late) {
  const r = q.rule || "";
  const w = /^(매주|매달 첫|분기 첫) (.)$/.exec(r)?.[2];
  if (!w) return true;
  return late.includes(q) || "일월화수목금토".indexOf(w) === kstDay();
}
const toMin = (s) => (s && s !== "-" ? +s.slice(0, 2) * 60 + +s.slice(3, 5) : 9999);

// p가 지금 할 수 있는 일, 추천 순서대로
export function candidates(p, ignoreFold = false) {
  const late = status().late,
    m = kstMin();
  return worklist()
    .filter(
      (q) =>
        q.type === "task" &&
        (q.who === p || q.who === 2) &&
        !done(q, p) &&
        dayOK(q, late) &&
        (ignoreFold || !folded(q, p)),
    )
    .map((q) => {
      const li = late.indexOf(q),
        t = toMin(slot(q));
      return {
        q,
        key: [
          li >= 0 ? li : optional(q) ? 100 : 99, // 밀린 일 먼저, 하고 싶을 때 하는 일은 맨 뒤
          !q.freq && t <= m + 60 ? t : 9999, // 곧 할 시각
          q.freq ? 1 : 0, // 데일리 먼저
          usual(q) || 15, // 평소 짧은 일 먼저
          q.order ?? 100,
        ],
      };
    })
    .sort((a, b) => {
      for (let i = 0; i < a.key.length; i++)
        if (a.key[i] !== b.key[i]) return a.key[i] - b.key[i];
      return 0;
    })
    .map((x) => x.q);
}
export function pickOne(p) {
  let list = candidates(p);
  if (list.length && list.every((q) => skipped.has(q.id))) skipped.clear();
  return list.find((q) => !skipped.has(q.id)) || null;
}
export const skip = (q) => skipped.add(q.id);
export { energyOf };
