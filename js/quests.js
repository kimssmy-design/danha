import {
  worklist,
  editTask,
  levels,
  pay,
  tools,
  slot,
  when,
  ruleLabel,
  optional,
  PLACES,
  placeOf,
  asks,
} from "./routines.js";
import { now } from "./mode.js";
import { target, levelOf, monday, shift, PASSES, familyGoal, familyCount, helps } from "./game.js";
import { sound, portrait } from "./village.js";
import { arm } from "./levelup.js";
import { restDay } from "./holiday.js";
import { character } from "./rpg.js";
import { actor as me, me as registered, data, save } from "./store.js";
import { today, rows, stats, done, doneId, names } from "./game.js";
import { btn, modal, dialog, tag, form, empty, emptyAction, esc, line } from "./ui.js";
import { pix } from "./pixels.js";
import { celebrate, onPropTap, status, energyOf, ENERGY, folded, settings as moodSettings } from "./mood.js";
import { startRow, startTask, minutesFor, usual, avoided, splitTask, toast, bag, bagCount } from "./start.js";
import { danhaLook } from "./closet.js";
import { ROOM_ICON, sprite, harvest, gain } from "./juice.js";
import { dayEnd, evening } from "./dayend.js";
import { phase, PHASE, onDay, shiftLine, seedBaby } from "./shift.js";
let filter = 0,
  room = "", // 펼친 방 ("" = 모두 접음, "all" = 전체 목록)
  weekOpen = false, // 방 안의 "이번 주 안에" 펼침 여부
  redraw = () => {};
// 집 위 소품을 누르면: 필터를 풀고 그 퀘스트로 스크롤 + 잠깐 강조
onPropTap((q) => {
  filter = 0;
  room = placeOf(q);
  weekOpen = !!q.freq;
  redraw();
  const el = document.querySelector('.roomBox .task[data-q="' + CSS.escape(q.id) + '"]');
  if (!el) return;
  el.scrollIntoView({
    block: "center",
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
  el.classList.remove("focus");
  void el.offsetWidth;
  el.classList.add("focus");
  setTimeout(() => el.classList.remove("focus"), 2400);
});
const pending = (p) =>
  data.find((x) => x.c === "claims" && x.owner === p && x.status === "대기");
// 홈 화면용 작은 캐릭터 칩: 얼굴 · 이름 · 레벨 · 이번 주 패스 (누르면 보상함)
// 용돈 포인트는 홈에서는 숨기고 보상함에서만 보여요.
function chip(p) {
  const { tickets } = stats(p),
    L = levelOf(p);
  return btn(
    portrait(p, 30) +
      "<span><b>" +
      names[p] +
      " <em>LV." +
      L.level +
      "</em></b><small>" +
      // 현우는 목표·패스 없이 "이번 주 도와준 일"만 (0이면 숫자 대신 하트만)
      (p === 1 ? "♥ 도움" + (helps() ? " " + helps() : "") : "패스 " + tickets + "/" + PASSES) +
      "</small>" +
      // 현우 칩: 지금 근무 상태 (🚒 근무 중 등)
      (p === 1 && phase()
        ? '<small class="phase">' + PHASE[phase()].slice(0, 2).join(" ") + "</small>"
        : "") +
      '<i class="mini"><i style="width:' +
      Math.round((100 * L.into) / L.need) +
      '%"></i></i></span>',
    () => rewards(p),
    "chip p" + p + (p === me ? " me" : ""),
  );
}
// 보상함: 한 줄에 하나씩, 뜻까지 바로 보이게
//  노랑 = 용돈 포인트 · 하늘 = 패스권 · 분홍 = 소원권
//  지난 기록과 소원 목록은 아래 버튼 안에 (view: "" | "log" | "wish")
const WISH_USE = (x, p) => "wishuse_" + x.id + "_" + p;
export function rewards(p, view = "") {
  const a = stats(p),
    claim = pending(p),
    mine = p === registered;
  const act = async (v) => {
    if (v.status === "대기") {
      const id =
        "request_" +
        p +
        "_" +
        data.filter((x) => x.c === "claims" && x.owner === p).length;
      await save({ ...v, id }, false, true);
    } else await save(v);
    dialog.close();
  };
  const card = (x = { type: "card", owner: registered }) =>
    form("나에게 주는 상", x, [["title", "상 (예: 혼자 카페 1시간, 갖고 싶던 것)"]], (v) => save(v));
  const again = () => rewards(p, view);
  // ── 용돈 포인트 ──
  const pts = a.coins,
    goal = 1000,
    pct = Math.min(100, Math.round((pts / goal) * 100)),
    ready = Math.floor(pts / goal);
  const payBtn = claim
    ? mine
      ? '<p class="rwNote">⏳ 상대 승인 대기 중</p>'
      : '<div class="rwBtns">' +
        btn("5만 원 지급 승인", () => {
          if (stats(p).coins < 1000) throw Error("잔액 부족");
          return act({ ...claim, status: "지급", coins: -1000, time: now(), date: today() });
        }, "on") +
        btn("거절", () => act({ ...claim, status: "거절" })) +
        "</div>"
    : mine && pts >= goal
      ? btn("💸 5만 원으로 바꾸기", () =>
          act({ c: "claims", owner: p, time: now(), status: "대기", date: today() }), "on rwPay")
      : "";
  // ── 소원권: 선영이 주간 목표를 채운 주마다 한 장씩 ──
  const wishes = rows("wish").sort((x, y) => y.time - x.time);
  const coupon = wishes.find((x) => x.wishes?.[p] !== null && !rows("wishuse").some((u) => u.id === WISH_USE(x, p)));
  const coupons = wishes.filter((x) => x.wishes?.[p] !== null && !rows("wishuse").some((u) => u.id === WISH_USE(x, p))).length;
  // ── 지난 기록 · 소원 목록 (버튼 안) ──
  const li = (l, f, none) => '<ul class="rwList">' + (l.map((x) => "<li>" + f(x) + "</li>").join("") || "<li>" + none + "</li>") + "</ul>",
    back = btn("‹ 보상함", () => rewards(p), "wide");
  if (view === "log")
    return modal(
      names[p] + " · 지난 기록",
      '<div class="rwBox"><h3>용돈 · 소원</h3>' +
        li(
          data
            .filter((x) => (x.owner === p && ["claims", "weeks"].includes(x.c)) || (x.c === "items" && x.type === "wish" && x.wishes?.[p] !== null))
            .sort((x, y) => y.time - x.time)
            .slice(0, 4),
          (x) =>
            "<span>" + esc(x.date.slice(5)) + " " +
            (x.type === "wish" ? "🎁 소원: " + esc(x.wishes?.[p]) : x.c === "weeks" ? "(이전 규칙) " + esc(x.title) : "💸 5만 원 " + esc(x.status)) +
            "</span>",
          "아직 기록이 없어요",
        ) +
        "<h3>최근 한 일</h3>" +
        li(
          rows("done").filter((v) => v.owner === p).sort((x, y) => y.time - x.time).slice(0, 5),
          (v) => "<span>" + esc(v.date.slice(5)) + " " + esc(v.title || "퀘스트") + "</span><b>" + (v.skip ? "패스" : "+" + v.xp + "XP") + "</b>",
          "아직 완료한 일이 없어요",
        ) +
        back +
        "</div>",
    );
  if (view === "wish")
    return modal(
      "소원 목록",
      '<div class="rwBox"><p class="rwHint">여기 적어 둔 것 중 하나가 소원권에 뽑혀요.</p>' +
        li(
          rows("card").filter((x) => x.owner === registered),
          (x) => btn("🎁 " + esc(x.title), () => card(x), "plain"),
          "아직 없어요. 갖고 싶던 것이나 하고 싶은 걸 적어 보세요",
        ) +
        btn("＋ 소원 추가", () => card(), "primary") +
        back +
        "</div>",
    );
  const week = familyCount(),
    wGoal = familyGoal(),
    gauge = (n, cls = "") => '<div class="rwGauge ' + cls + '"><i style="width:' + Math.min(100, Math.round(n)) + '%"></i></div>',
    count = (n, unit) => '<span class="rwN"><strong>' + n + "</strong>" + unit + "</span>";
  modal(
    names[p] + " · 보상함",
    '<div class="rwBox">' +
      // 용돈
      '<section class="rwCard gold"><div class="rwHead"><i class="rwIcon coin" aria-hidden="true"></i><div><small>용돈 포인트</small><b class="rwBig' + (pts > 999 ? " long" : "") + '">' + pts.toLocaleString() + "<i>P</i></b></div>" +
      '<p class="rwLeft">' + (ready ? "5만 원<b>" + ready + "번 가능</b>" : "5만 원까지<b>" + (goal - pts) + "P</b>") + "</p></div>" +
      gauge(pct) + payBtn +
      "</section>" +
      // 패스권: 남은 표는 하늘색, 쓴 표는 점선 "씀"
      '<section class="rwCard blue"><div class="rwHead"><i class="rwIcon pass" aria-hidden="true"><s>»</s></i><div><b>패스권</b><small>힘든 집안일 건너뛰기</small></div>' +
      count(a.tickets, "장 남음") + "</div>" +
      '<div class="rwPasses" aria-hidden="true">' +
      Array.from({ length: PASSES }, (_, i) => (i < a.tickets ? "<u>패스</u>" : '<u class="x">씀</u>')).join("") +
      '</div><small class="rwFoot">월요일마다 ' + PASSES + "장으로 다시 채워져요</small></section>" +
      // 소원권
      '<section class="rwCard pink"><div class="rwHead"><i class="rwIcon gift" aria-hidden="true">🎁</i><div><b>소원권</b><small>' +
      (p === 0 ? "한 주 " + wGoal + "건 채우면 1장" : "목표 없이 도와주기만 해요 ♥") +
      "</small></div>" + (p === 0 || coupons ? count(coupons, "장") : "") + "</div>" +
      (coupon
        ? '<div class="rwGot"><b>' + esc(coupon.wishes?.[p] || "원하는 소원 하나") + "</b>" +
          (mine
            ? btn("이뤘어요 ✓", async () => {
                if (!confirm("소원을 이뤘나요? 소원권 1장을 써요.")) return;
                await save({ id: WISH_USE(coupon, p), type: "wishuse", owner: p, date: today(), time: now() });
                again();
              }, "on")
            : "") +
          "</div>"
        : "") +
      (p === 0
        ? gauge((100 * week) / wGoal, "pink") +
          '<small class="rwFoot">이번 주 ' + week + "/" + wGoal + (week >= wGoal ? " ✓ 월요일에 새 소원이 와요" : "") + "</small>"
        : "") +
      "</section>" +
      '<div class="rwBtns">' +
      (mine ? btn("🌱 성장", () => character(p)) : "") +
      btn("📜 기록", () => rewards(p, "log")) +
      (mine && p === 0 ? btn("✎ 소원", () => rewards(p, "wish")) : "") +
      "</div></div>",
  );
}
export function questJump(draw) {
  const list = worklist().filter((q) => !q.freq && [me, 2].includes(q.who) && !optional(q));
  const finished = list.filter((q) => done(q, me)).length;
  return btn(
    list.length
      ? "데일리 " + finished + "/" + list.length + " ↓"
      : "퀘스트 보기 ↓",
    () => {
      if (filter) {
        filter = 0;
        draw();
      }
      document.querySelector(".questList")?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    },
    list.length && finished === list.length ? "mint" : "on",
  );
}
export function dashboard() {
  const a = stats(me),
    tasks = worklist().filter((q) => [me, 2].includes(q.who));
  const counts = [0, 1].map((i) => {
    const l = tasks.filter((x) => x.freq === i);
    return l.filter((x) => done(x, me)).length + "/" + l.length;
  });
  return (
    '<div><div class="chips">' +
    chip(0) +
    chip(1) +
    '</div><p class="statline">' +
    ["데일리 " + counts[0], "정기 " + counts[1], "총 " + a.total, "연속 " + a.streak + "일"]
      .map((t) => "<span>" + t + "</span>")
      .join("") +
    "</p>" +
    // 선영의 주간 목표 (현우 도움 포함): 채우면 나에게 주는 소원
    btn(
      (familyCount() >= familyGoal() ? "🎁 소원 확정! " : "🎁 이번 주 ") +
        familyCount() + "/" + familyGoal() +
        (helps() ? " · ♥현우 " + helps() : "") + " ›",
      () => rewards(me),
      "wide " + (familyCount() >= familyGoal() ? "mint" : ""),
    ) +
    lastWish() +
    (pending(1 - registered)
      ? btn("용돈 신청 도착 · 확인", () => rewards(1 - registered), "wide on")
      : "") +
    "</div>"
  );
}
// 지난주 소원이 뽑혔으면 이번 주 동안 한 줄로 보여줘요
function lastWish() {
  const w = rows("wish").find((x) => x.id === "wish_" + shift(monday(today()), -7));
  return w
    ? '<p class="statline">🎁 지난주 소원 · ' +
        [0, 1].filter((o) => w.wishes?.[o]).map((o) => names[o] + ": " + esc(w.wishes[o])).join(" / ") +
        "</p>"
    : "";
}
// 육아 퀘스트를 오늘 하는지: 현우 일정 / 격일(어제 했으면 쉬어요)
function babyDay(q) {
  // 평일만 하는 일, 그리고 등원·하원은 주말·공휴일에 쉬어요
  if ((q.on === 5 || /등원|하원/.test(q.title)) && restDay(today())) return false;
  if (q.on === 5) return true;
  if (q.on === 4)
    return !rows("done").some((x) => x.id.startsWith(q.id + "_" + shift(today(), -1)) && !x.skip);
  return onDay(q.on);
}
export function quest(type, x) {
  if (type === "task") return editTask(x);
  x ??= { type, who: 3, freq: 0 };
  // 반복·하는 날을 버튼 하나로 (값 = "주간 여부_하는 날")
  const days = [["0_0", "매일"], ["0_5", "평일"], ["0_4", "격일"], ["1_0", "주 1회"], ["0_1", "현우 집"], ["0_2", "현우 비번"], ["0_3", "현우 근무"]],
    now = (x.freq ? 1 : 0) + "_" + (x.on || 0);
  if (!days.some((d) => d[0] === now)) days.push([now, "그대로"]);
  form(
    x.id ? "육아 퀘스트 수정" : "육아 퀘스트 추가",
    x,
    [
      ["title", "", "text", x.title || "", 'maxlength="8" placeholder="이름 3~5글자 예: 양치" aria-label="이름"'],
      ["who", "누가", { chips: [[3, "누구든"], ...names.map((n, i) => [i, n])], cols: 4 }],
      ["days", "언제", { chips: days, cols: 4, hint: ["0_5", "주말·공휴일은 자동으로 쉬어요"] }, now],
      ["desc", "설명 (선택)", "text", x.desc || "", 'optional advanced maxlength="30" placeholder="예: 양치 도와주기"'],
    ],
    (v) => {
      const [freq, on] = v.days.split("_").map(Number);
      delete v.days;
      if ((done(x, 0) || done(x, 1)) && (x.who !== +v.who || x.freq !== freq))
        throw Error("완료를 먼저 취소해 주세요");
      return save({ ...v, who: +v.who, freq, on });
    },
    !done(x, 0) && !done(x, 1),
  );
}
// 집안일 이름에 맞는 아이콘 고르기 (icons.png에 있는 그림 9개 중에서)
// pix 번호: 2 집 · 3 달력 · 4 지갑 · 5 냉장고 · 6 병아리 · 7 코인 · 8 젖병 · 9 옷 · 11 물뿌리개
const ICONS = [
  [/세탁|빨래|건조기|이불|옷|수건/, 9],
  [/우유|젖병|분유/, 8],
  [/물 갈기|가습기|화분|식물|물 주기/, 11],
  [/냉장|설거지|식탁|주방|요리|밥|아일랜드|장보기|부엌|식사/, 5],
  [/공과금|결제|보험|가계부|송금|용돈/, 4],
  [/병원|예약|일정|접종/, 3],
];
function icon(q) {
  const hit = ICONS.find(([re]) => re.test(q.title));
  return hit
    ? pix(hit[1], 34)
    : pix(q.type === "baby" ? 6 : 2, 32);
}
// ── 단하 · 육아 퀘스트: 누르면 바로 체크되는 버튼 격자 ──
// 줄 맞춘 3칸(넓은 화면 4칸) 타일. 끝낸 타일은 초록 + 한 사람 이름.
// 상대가 끝낸 타일을 누르면 ♥ 고마워를 보내요. 고치기·추가는 "관리" 안에서.
let babyEdit = false;
function babyTile(q) {
  const { hit, check } = makeCheck(q),
    other = hit && hit.owner !== me && [0, 1].includes(hit.owner) && !hit.skip,
    sent = other && thanksOf(hit);
  const tap = babyEdit
    ? () => quest("baby", q)
    : other
      ? () => (sent ? save(sent, true) : save({ id: "thanks_" + hit.id, type: "thanks", from: me, to: hit.owner, title: q.title, time: now() }).then(() => toast("♥ " + names[hit.owner] + "에게 고마움을 전했어요")))
      : () => check(false);
  return btn(
    '<i class="bIcon">' + (hit ? "✔" : babyEmoji(q.title + " " + (q.desc || ""))) + "</i>" +
      "<b>" + esc(q.title) + "</b>" +
      '<span class="bDesc">' + esc(q.desc || "") + "</span>" +
      "<small>" +
      (babyEdit ? "✎ 고치기" : hit ? (hit.skip ? "패스" : esc(names[hit.owner] || "") + (other ? (sent ? " ♥" : " ♡") : "")) : q.freq ? "이번 주" : "") +
      "</small>",
    tap,
    "bTile" + (hit ? " done" : "") + (babyEdit ? " edit" : ""),
  );
}
const BABY_EMOJI = [
  [/양치/, "🪥"], [/목욕|씻/, "🛁"], [/머리 묶|묶/, "🎀"], [/머리|감/, "🧴"], [/밥|식사|간식|먹/, "🍚"],
  [/책|독서|읽/, "📖"], [/재우|잠|낮잠/, "🌙"], [/등원/, "🎒"], [/하원/, "🏠"],
  [/옷|입히/, "👗"], [/산책|놀이터|마트/, "🛒"], [/영상통화|전화/, "📱"],
  [/약|병원/, "💊"], [/놀이|놀/, "🧸"], [/사진|찰칵/, "📷"],
];
// 처음 한 번: 긴 이름을 짧은 이름으로, 원래 이름은 설명으로 옮겨요
const RENAME = {
  "잠자리 책 읽기": "책 읽기",
  "쑥쑥찰칵 업로드": "사진",
  "앙치 도와주기": "양치",
  "양치 도와주기": "양치",
  "씻기기": "씻기",
  "단하 하원": "하원",
};
function renameBaby() {
  for (const q of rows("baby"))
    if (RENAME[q.title] && !q.desc) save({ ...q, title: RENAME[q.title], desc: q.title }).catch(() => {});
}
const babyEmoji = (t) => BABY_EMOJI.find(([re]) => re.test(t))?.[1] || "⭐";
function babyBoard() {
  const all = rows("baby").filter((q) => done(q, 0) || done(q, 1) || babyDay(q)),
    sort = (l) => l.sort((a, b) => (a.order ?? 100) - (b.order ?? 100)),
    daily = sort(all.filter((q) => !q.freq)),
    weekly = sort(all.filter((q) => q.freq)),
    n = rows("done").filter((x) => x.kind === "baby" && x.date === today() && !x.skip).length;
  return (
    '<div class="babyTop"><p class="babyTotal">오늘 돌봄 <b>' + daily.filter((q) => done(q, 0) || done(q, 1)).length + "/" + daily.length + "</b>" + (n ? " ✓" : "") + "</p>" +
    btn(babyEdit ? "완료" : "✎ 관리", () => { babyEdit = !babyEdit; redraw?.(); }, "link") +
    danhaLook() +
    "</div>" +
    '<div class="bGrid">' + daily.map(babyTile).join("") +
    (babyEdit ? btn('<i class="bIcon">＋</i><b>추가</b><small>&nbsp;</small>', () => quest("baby"), "bTile add") : "") +
    "</div>" +
    (weekly.length ? '<p class="bSub">이번 주</p><div class="bGrid">' + weekly.map(babyTile).join("") + "</div>" : "")
  );
}
// 획득 알림·수확 효과에 쓰는 그림
const gainIcon = (q) =>
  q.type === "baby"
    ? '<i class="bIcon">' + babyEmoji(q.title + " " + (q.desc || "")) + "</i>"
    : sprite(/설거지|그릇/.test(q.title) ? "dishes" : placeOf(q));
function makeCheck(q) {
  const hit = done(q, me),
    mine = q.who === me || q.who >= 2,
    monthly = /매달|분기/.test(q.rule),
    duo = q.who === 2,
    xp = monthly ? 50 : q.freq ? 30 : duo ? 20 : 10,
    coins = monthly ? 25 : q.freq ? 15 : duo ? 10 : q.type === "baby" ? 3 : 5,
    started = !hit && startRow(q),
    typical = usual(q);
  async function check(skip) {
    if (hit) {
      if (hit.owner !== me) throw Error("완료한 사람이 취소할 수 있어요");
      if (confirm("완료를 취소할까요?")) {
        if (
          q.step &&
          rows("task").some(
            (x) => x.step > q.step && (done(x, 0) || done(x, 1)),
          )
        )
          throw Error("뒤 단계의 완료부터 취소해 주세요");
        await save(hit, true);
        // 함께 퀘스트에서 상대가 받은 도움 XP도 같이 취소
        const assist = data.find((x) => x.c === "items" && x.id === "assist_" + hit.id);
        if (assist) await save(assist, true);
      }
    } else {
      if (!mine) throw Error("담당자만 완료할 수 있어요");
      // 이미 완료된 일이면(두 번 누름 · 오래된 화면) 보상 없이 화면만 새로 그려요
      if (done(q, me)) return redraw?.();
      if (skip && stats(me).tickets < 1) throw Error("이번 주 패스를 다 썼어요. 월요일에 5장 새로 생겨요");
      sound();
      const pic = gainIcon(q);
      if (!skip) {
        harvest(pic); // 누르자마자 톡 튀어 오르기
        celebrate(q);
      }
      arm(); // 레벨이 오르면 화면이 새로 그려질 때 팡파르가 나와요
      const minutes = skip ? 0 : minutesFor(q);
      const dup = await save(
        {
          id: doneId(q, me),
          title: q.title,
          recorder: registered,
          kind: q.type,
          duo,
          regular: !!q.freq,
          gems: 0, // 보석은 하루·주간 올클리어 보너스로만 줘요
          type: "done",
          owner: me,
          time: now(),
          date: today(),
          skip,
          xp: skip ? 0 : xp,
          coins: skip ? 0 : coins,
          // 첫 걸음을 누르고 시작했다면 걸린 분을 남겨요 ("평소 N분"에 쓰여요)
          ...(minutes ? { minutes } : {}),
        },
        false,
        true,
      );
      if (dup) return toast("이미 완료된 일이에요 ✓");
      if (started) await save(started, true);
      // 함께 퀘스트: 먼저 끝낸 사람이 20 XP, 상대도 10 XP (용돈 포인트는 끝낸 사람만)
      if (duo && !skip)
        await save({
          id: "assist_" + doneId(q, me),
          type: "assist",
          owner: 1 - me,
          title: q.title,
          kind: q.type,
          xp: 10,
          coins: 0,
          date: today(),
          time: now(),
        });

      if (skip) return toast("오늘은 패스 ✓", 1600);
      gain(pic, q.title, "+" + xp + " XP");
    }
  }
  return { hit, mine, started, typical, check };
}
// calm: 방 목록에서는 시각을 숨기고, 등원·하원처럼 때가 정해진 일만 보여줘요
function task(q, calm) {
  const { hit, mine, started, typical, check } = makeCheck(q);
  return (
    '<div class="task ' +
    (hit ? "mint" : "") +
    '" data-q="' +
    esc(q.id) +
    '">' +
    btn(hit ? "✔" : "□", () => check(false), "check") +
    icon(q) +
    btn(
      esc(q.title) +
        " " +
        // 누구든 퀘스트는 끝낸 사람 이름을 보여줘요
        tag(hit && q.who >= 2 ? hit.owner : q.who) +
        "<small>" +
        // 목록에는 시각·반복 규칙만. 보상은 체크할 때 "+XP" 알림으로 보여줘요.
        // 난이도는 어려움·특별일 때만 ★로 표시
        [
          q.type === "task" && (!calm || ["dropoff", "pickup"].includes(q.anchor)) ? when(q) : "",
          q.type === "task" && (q.freq || optional(q)) ? ruleLabel(q.rule) : "",
          q.level >= 2 ? "★ " + levels[q.level] : "",
          !hit && folded(q, me) ? "내일로 접어 둠" : "",
          started
            ? "▶ " + new Date(started.time).toTimeString().slice(0, 5) + " 시작"
            : "",
          typical ? "평소 " + typical + "분" : "",
          hit ? (hit.skip ? "패스 ✓" : "✔ 완료") : "",
        ]
          .filter(Boolean)
          .map(esc)
          .join(" · ") +


        "</small>",
      () => quest(q.type, q),
      "plain",
    ) +
    // 오른쪽 작은 버튼 묶음 (위아래로 쌓아서 이름 자리를 넓게):
    // 5분만 시작 · 계속 밀리는 일은 반으로 나누기 (둘 중 하나) + 패스
    '<span class="qActs">' +
    (!hit && mine && avoided(q)
      ? btn("✂ 나눌까", () => splitTask(q), "stepBtn")
      : !hit && mine && q.type === "task"
        ? // 👣 시작 = 5분만 탐험 타이머 (이미 시작했으면 이어서 보기)
          btn(
            started ? "⏸ 이어서" : "▶ 5분",
            () => startTask(q, () => check(false)),
            "stepBtn",
          )
        : "") +
    (!hit && mine && stats(me).tickets
      ? btn("패스", () => confirm("오늘은 패스할까요? (보상은 없지만 고양이는 서운해하지 않아요)") && check(true), "passBtn")
      : "") +
    "</span>" +
    heart(q, hit) +
    "</div>"
  );
}
// ── 고마워 하트: 상대가 끝낸 일에 ♡ (보상 없음, 상대 화면에 한 번 알림) ──
const thanksOf = (hit) =>
  data.find((x) => x.c === "items" && x.id === "thanks_" + hit.id);
function heart(q, hit) {
  if (!hit || hit.skip || hit.owner === me || ![0, 1].includes(hit.owner)) return "";
  const sent = thanksOf(hit);
  return btn(
    sent ? "♥" : "♡",
    () =>
      sent
        ? save(sent, true)
        : save({
            id: "thanks_" + hit.id,
            type: "thanks",
            from: me,
            to: hit.owner,
            title: q.title,
            time: now(),
          }).then(() => toast("♥ " + names[hit.owner] + "에게 고마움을 전했어요")),
    "heart" + (sent ? " on" : ""),
  );
}
// 내가 받은 하트는 한 번만 알려줘요 (이 기기 기준)
function thanksToast() {
  const seen = new Set(JSON.parse(localStorage.getItem("thanksSeen") || "[]"));
  const fresh = data.filter(
    (x) => x.c === "items" && x.type === "thanks" && x.to === me && !seen.has(x.id),
  );
  if (!fresh.length) return;
  fresh.forEach((x) => seen.add(x.id));
  localStorage.setItem("thanksSeen", JSON.stringify([...seen].slice(-200)));
  const x = fresh[fresh.length - 1];
  setTimeout(
    () =>
      toast(
        "♥ " + ["선영이", "현우가"][x.from] + " '" + x.title + "'" +
          (fresh.length > 1 ? " 외 " + (fresh.length - 1) + "개" : "") +
          "에 고마워했어요",
        3500,
      ),
    300,
  );
}
let late = new Set();
export function tasks(type, draw) {
  redraw = draw;
  late = new Set(type === "task" ? status().late : []);
  // 처음 한 번: 현우 일정에 맞춘 단하 퀘스트 만들기
  if (type === "baby") queueMicrotask(() => seedBaby().then(renameBaby, renameBaby));
  thanksToast();
  if (type === "baby" && !rows("baby").length) {
    const suggestions = [
      ["잠자리 책 읽기", 0],
      ["양치 도와주기", 0],
      ["주말 산책", 1],
    ];
    return (
      '<div class="questList"><h2>단하 · 육아 퀘스트</h2><section class="starter"><i class="sprite s2"></i><div><b>단하와 첫 퀘스트</b><small>하나 골라 담당과 반복을 정해 보세요.</small></div></section><div class="starterTasks">' +
      suggestions
        .map(([title, freq]) =>
          btn(title, () =>
            quest("baby", { type: "baby", title, who: me, freq }),
          ),
        )
        .join("") +
      "</div></div>"
    );
  }
  return (
    '<div class="questList">' +
    // 집안일: 제목 줄 하나에 가방·컨디션까지 (레트로 게임의 퀘스트 보드 머리)
    (type === "task"
      ? '<div class="qBoard"><h2>집안일 퀘스트</h2>' + pickLinks() + "</div>"
      : "<h2>" + (type === "baby" ? "단하 · 육아" : "집안일") + " 퀘스트</h2>") +
    // 단하 탭: 체크 버튼 격자 (사람별 숫자 대신 가족 합계만)
    (type === "baby" ? babyBoard() + "</div>" : "") +
    (type === "baby"
      ? ""
      : shiftLine(draw) + roomGrid(draw) + extras() + (room === "all" ? listBody(type, draw) : room ? roomList(draw) + "</div>" : "</div>"))
  );
}
// ── 방금 한 일: 목록에 없는 일을 했을 때 이름만 적으면 바로 완료로 기록 ──
// (10 XP만 줘요. 용돈 포인트는 정해 둔 집안일에서만 받아요)
function justDid() {
  form(
    "방금 한 일",
    { title: "" },
    [["title", "무엇을 했나요?", "text", "", 'maxlength="40" placeholder="예: 냉장고 정리" autofocus']],
    async (v) => {
      await save({
        id: "extra_" + crypto.randomUUID(),
        type: "done",
        kind: "task",
        extra: true,
        title: v.title.trim(),
        owner: me,
        recorder: registered,
        date: today(),
        time: now(),
        xp: 10,
        coins: 0,
        gems: 0,
      });
      harvest(sprite("star"));
      gain(sprite("star"), v.title.trim(), "+10 XP");
    },
    false,
  );
}
function extras() {
  const list = rows("done").filter((x) => x.extra && x.owner === me && x.date === today());
  return (
    '<div class="extras">' +
    list
      .map((x) =>
        btn("✓ " + esc(x.title), async () => {
          if (confirm("'" + x.title + "' 기록을 지울까요?")) await save(x, true);
        }, "extraChip"),
      )
      .join("") +
    (evening() ? btn("🌙 오늘 마치기", dayEnd, "link dayEnd") : "") +
    btn("＋ 방금 한 일", justDid, "link") +
    "</div>"
  );
}
// 제목 줄 오른쪽: 탐험 가방 · 오늘 컨디션
function pickLinks() {
  return (
    '<span class="pickBtns">' +
    // 짧은 칩 두 개: 🎒 20 · 🌱 조금만 (모드 아이콘은 '오늘의 모드' 카드와 같아요)
    btn("🎒 " + bagCount(), () => bag(), "pickChip") +
    btn({ rest: "🛌", light: "🌱", normal: "⚔️" }[energyOf(me).mode] + " " + ENERGY[energyOf(me).mode], () => moodSettings(), "pickChip") +
    "</span>"
  );
}
// ── 장소로 묶은 집안일: 방 버튼 8칸 → 누른 방의 일만 바로 아래에 ──
// 오늘 내가 할 남은 일 (하고 싶을 때·접어 둔 일·주간은 빼요)
const leftIn = (list) =>
  list.filter((q) => !q.freq && [me, 2, 3].includes(q.who) && !optional(q) && !done(q, me) && !folded(q, me)).length;
function roomGrid(draw) {
  const list = worklist();
  return (
    '<div class="roomGrid" role="group" aria-label="장소별 집안일">' +
    [...PLACES, ["all", "전체"]]
      .map(([k, name]) => {
        const mine = k === "all" ? list : list.filter((q) => placeOf(q) === k),
          left = leftIn(mine),
          clear = mine.length > 0 && mine.every((q) => optional(q) || done(q, 0) || done(q, 1));
        return btn(
          '<i class="rgIcon" aria-hidden="true" style="' + ROOM_ICON[k] + '"></i><b>' + name + "</b>" +
            // 현우 화면에는 남은 숫자를 보여주지 않아요 (재촉 없음)
            (clear ? '<em class="ok">✔</em>' : left && me === 0 ? "<em>" + left + "</em>" : ""),
          () => {
            room = room === k ? "" : k;
            weekOpen = false;
            filter = 0;
            draw();
          },
          "rgTile" + (room === k ? " on" : "") + (clear ? " clear" : "") + (mine.length ? "" : " none"),
        ).replace("<button ", '<button aria-expanded="' + (room === k) + '" ');
      })
      .join("") +
    "</div>"
  );
}
function roomList(draw) {
  const all = worklist().filter((q) => placeOf(q) === room),
    // 남은 일 먼저, 상대 담당 · 내일로 접어 둔 일은 뒤로
    rank = (q) => (done(q, 0) || done(q, 1) ? 8 : 0) + (folded(q, me) ? 4 : 0) + (q.who === 1 - me ? 2 : 0) + (optional(q) ? 1 : 0),
    sort = (l) => l.sort((a, b) => rank(a) - rank(b)),
    daily = sort(all.filter((q) => !q.freq)),
    week = sort(all.filter((q) => q.freq)),
    ask = asks(room),
    show = weekOpen || !daily.length;
  return (
    '<section class="roomBox">' +
    ask +
    daily.map((q) => task(q, true)).join("") +
    (week.length
      ? btn((show ? "▼" : "▶") + " 이번 주 안에 " + week.length, () => {
          weekOpen = !weekOpen;
          draw();
        }, "rgWeek") + (show ? week.map((q) => task(q, true)).join("") : "")
      : "") +
    (all.length || ask ? "" : '<p class="rgEmpty">오늘 여기는 할 일이 없어요 ✓</p>') +
    "</section>"
  );
}
function listBody(type, draw) {
  return (
    '<div class="tabs seg" role="group" aria-label="담당 필터">' +
    ["전체", "내 담당", "함께"]
      .map((s, i) =>
        btn(
          s,
          () => {
            filter = i;
            draw();
          },
          filter === i ? "on" : "",
        ),
      )
      .join("") +
    "</div>" +
    (type === "task" ? tools() : "") +
    [0, 1]
      .map((i) => {
        const list = (
          type === "task"
            ? worklist()
            : rows(type).filter((q) => done(q, 0) || done(q, 1) || babyDay(q))
        ).filter(
          // "누구든" 퀘스트는 내 담당·함께 어느 쪽에서도 보여요
          (q) => q.freq === i && (!filter || q.who === 3 || q.who === (filter === 1 ? me : 2)),
        );
        return (
          "<h3>" +
          (i ? (type === "task" ? "주간 · 정기" : "주간") : "데일리") +
          " <small>" +
          (i && type === "task"
            ? "일정별 갱신"
            : (i ? "월요일" : "매일") + " 00:00") +
          "</small></h3>" +
          (list.map((q) => task(q)).join("") ||
            (filter
              ? empty("해당하는 퀘스트가 없어요")
              : emptyAction("등록된 퀘스트가 없어요", "＋ 퀘스트 추가", () =>
                  quest(type, type === "baby" ? { type, who: 3, freq: i } : undefined),
                )))
        );
      })
      .join("") +
    (type === "task"
      ? btn(
          "▲ 목록 접기",
          () => {
            room = "";
            filter = 0;
            draw();
          },
          "wide listToggle",
        )
      : "") +
    "</div>"
  );
}
