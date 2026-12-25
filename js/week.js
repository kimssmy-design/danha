// 요일별 집안일 보기
// 우리 집 한 주의 리듬을 한눈에: 누가 바쁜 날인지, 그날 집안일이 몇 개인지
//  - 🚒 현우 근무날: 할머니가 등하원 · 선영 혼자 저녁 (피곤한 날)
//  - 🕠 화·목: 선영 17:30 이후 귀가
//  - ☀️ 일요일 · 🧺 현우 비번날: 여유 있는 날 → 집안일을 더 몰아도 좋아요
import { rows, today, shift, day, monday } from "./game.js";
import { due } from "./routines.js";
import { kind } from "./shift.js";
import { holiday, restDay } from "./holiday.js";
import { modal, esc } from "./ui.js";

// 선영이 늦게 오는 요일 (0 = 일, 2 = 화, 4 = 목) — 바뀌면 여기만 고치면 돼요
export const LATE_DAYS = [2, 4];
const DAYS = [..."일월화수목금토"];

// 그날의 사정 표시
export function dayTags(d) {
  const k = kind(d),
    w = day(d),
    tags = [];
  if (k === "duty") tags.push(["🚒", restDay(d) ? "현우 근무" : "현우 근무 · 할머니 등하원", "busy"]);
  else if (k === "after") tags.push(["💤", "현우 퇴근날", ""]);
  else if (k === "off") tags.push(["🧺", "현우 비번", "free"]);
  if (LATE_DAYS.includes(w) && !holiday(d)) tags.push(["🕠", "선영 17:30 이후", "busy"]);
  if (w === 0) tags.push(["☀️", "일요일", "free"]);
  if (holiday(d)) tags.push(["🎌", holiday(d), "free"]);
  return tags;
}
// 바쁜 날(선영 기준): 현우 근무날이거나 선영이 늦게 오는 날
export const busyDay = (d = today()) => dayTags(d).some((t) => t[2] === "busy");
const freeDay = (d) => dayTags(d).some((t) => t[2] === "free");

// 그날 새로 할 집안일인지 (주간·정기 일은 시작하는 날에만 세요)
function onThe(q, d) {
  const r = q.rule || (q.freq ? "주간" : "매일");
  if (r === "주간" || r === "요청 금" || r === "하고 싶을 때") return false;
  if (r === "격일") {
    // 앞날은 오늘을 기준으로 하루씩 번갈아 셈해요
    const gap = Math.round((Date.parse(d) - Date.parse(today())) / 86400000);
    return due(q, today()) === (gap % 2 === 0);
  }
  if (!q.freq) return due(q, d);
  return due(q, d) && (!due(q, shift(d, -1)) || d === monday(d));
}
// 사람별 그날 집안일 수 (0 선영, 1 현우) · 함께(2)는 양쪽에 세요
export function loadOf(d) {
  const n = [0, 0];
  for (const q of rows("task")) {
    if (!onThe(q, d)) continue;
    if (q.who === 0 || q.who === 2) n[0]++;
    if ((q.who === 1 || q.who === 2) && kind(d) !== "duty") n[1]++;
  }
  return n;
}

export function weekView() {
  const start = monday(today()),
    days = Array.from({ length: 7 }, (_, i) => shift(start, i)),
    loads = days.map(loadOf),
    max = Math.max(4, ...loads.flat()),
    anyday = rows("task").filter((q) => (q.rule || (q.freq ? "주간" : "")) === "주간").length;
  const bar = (n, p) =>
    '<span class="wkBar p' + p + '"><i style="width:' + Math.round((n / max) * 100) + '%"></i><b>' + n + "</b></span>";
  modal(
    "📅 이번 주 집안일",
    '<div class="wkLegend"><span class="p0">선영</span><span class="p1">현우</span><small>🔴 바쁜 날 · 🟢 여유 있는 날</small></div>' +
      '<ol class="wkList">' +
      days
        .map((d, i) => {
          const tags = dayTags(d),
            [a, b] = loads[i],
            // 선영이 바쁜 날에 일이 많으면 빨간 경고
            heavy = busyDay(d) && a >= 5;
          return (
            '<li class="' + (d === today() ? "today " : "") + (busyDay(d) ? "busy" : freeDay(d) ? "free" : "") + (heavy ? " heavy" : "") + '">' +
            '<b class="wkDay">' + DAYS[day(d)] + "<small>" + d.slice(8) + "</small></b>" +
            '<span class="wkTags" title="' + esc(tags.map((t) => t[1]).join(" · ")) + '">' + (tags.map((t) => t[0]).join("") || "·") + "</span>" +
            '<span class="wkBars">' + bar(a, 0) + bar(b, 1) + "</span>" +
            "</li>"
          );
        })
        .join("") +
      "</ol>" +
      '<p class="wkTip">' +
      (anyday ? "🗓 아무 요일 1주일 1회: " + anyday + "개 · " : "") +
      "🚒 할머니 등하원 · 🕠 선영 17:30 이후 · ☀️🧺 여유 있는 날<br>바쁜 날에 몰린 큰 일은 반복을 <b>여유 있는 날</b>로 바꿔 보세요.</p>",
  );
}
