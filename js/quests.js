import {
  worklist,
  editTask,
  levels,
  pay,
  tools,
  slot,
  ruleLabel,
} from "./routines.js";
import { now } from "./mode.js";
import { target } from "./game.js";
import { sound, reward, portrait } from "./village.js";
import { actor as me, me as registered, data, save } from "./store.js";
import { today, rows, stats, done, doneId, names } from "./game.js";
import { btn, modal, dialog, tag, form, empty, esc, line } from "./ui.js";
import { pix } from "./pixels.js";
let filter = 0;
const pending = (p) =>
  data.find((x) => x.c === "claims" && x.owner === p && x.status === "대기");
function player(p) {
  const { xp, coins, tickets } = stats(p);
  return btn(
    '<div class="person">' +
      portrait(p, 42) +
      "<span>" +
      names[p] +
      "<small>LV." +
      (1 + Math.floor(xp / 100)) +
      (p === me ? " ◀ 선택" : "") +
      '</small></span></div><div class="bar"><i style="width:' +
      (xp % 100) +
      '%"></i></div><div class="split">' +
      (xp % 100) +
      " XP<span>면제 " +
      tickets +
      '</span></div><div class="bar coin"><i style="width:' +
      Math.min(100, Math.max(0, coins / 10)) +
      '%"></i></div><div class="cash">' +
      pix(7, 21) +
      coins +
      " / 1000</div>",
    () => rewards(p),
    "player p" + p,
  );
}
function rewards(p) {
  const a = stats(p),
    claim = pending(p);
  const history = data
    .filter((x) => x.owner === p && ["claims", "weeks"].includes(x.c))
    .sort((a, b) => b.time - a.time);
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
    form("상대에게 줄 벌칙", x, [["title", "내용"]], (v) => save(v));
  modal(
    names[p] + " · 보상함",
    "<h3>" +
      a.coins +
      " 코인</h3>1,000 코인 = 50,000원<p>면제권 " +
      a.tickets +
      "장 · 미완료 항목에서 사용</p>" +
      (claim
        ? p === registered
          ? "상대 승인 대기 중"
          : btn(
              "5만 원 지급 승인",
              () => {
                if (stats(p).coins < 1000) throw Error("잔액 부족");
                return act({
                  ...claim,
                  status: "지급",
                  coins: -1000,
                  time: now(),
                  date: today(),
                });
              },
              "on",
            ) + btn("거절", () => act({ ...claim, status: "거절" }))
        : p === registered
          ? btn(
              "용돈 교환 신청",
              () => {
                if (stats(p).coins < 1000)
                  throw Error("1,000코인부터 신청할 수 있어요");
                return act({
                  c: "claims",
                  owner: p,
                  time: now(),
                  status: "대기",
                  date: today(),
                });
              },
              "on",
            )
          : "") +
      "<details><summary>최근 완료 기록</summary>" +
      (rows("done")
        .filter((v) => v.owner === p)
        .sort((a, b) => b.time - a.time)
        .slice(0, 30)
        .map(
          (v) =>
            "<p>" +
            esc(v.date.slice(5)) +
            " · " +
            esc(v.title || "퀘스트") +
            (v.recorder != null ? " · " + names[v.recorder] + " 기록" : "") +
            " " +
            (v.skip ? "면제" : "+" + v.xp + " XP") +
            "</p>",
        )
        .join("") || empty("아직 완료한 일이 없어요")) +
      "</details>" +
      "<h3>용돈 · 주간 벌칙</h3>" +
      history
        .map(
          (x) =>
            "<p>" +
            esc(x.date) +
            " " +
            (x.c === "weeks"
              ? "최대 50코인 차감 / " + esc(x.title)
              : "5만 원 " + esc(x.status)) +
            "</p>",
        )
        .join("") +
      (p === registered
        ? "<h3>상대에게 줄 벌칙 카드</h3>" +
          rows("card")
            .filter((x) => x.owner === registered)
            .map((x) => line(x.title, "수정", () => card(x)))
            .join("") +
          btn("+ 카드 추가", () => card())
        : ""),
  );
}
export function questJump(draw) {
  const list = worklist().filter((q) => !q.freq && [me, 2].includes(q.who));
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
    '<div><div class="players">' +
    player(0) +
    player(1) +
    '</div><section class="stats">' +
    ["데일리", "정기", "총 클리어", "연속일"]
      .map(
        (s, i) =>
          "<span>" +
          s +
          "<strong>" +
          [...counts, a.total, a.streak + "일"][i] +
          "</strong></span>",
      )
      .join("") +
    "</section>" +
    btn(
      names[me] +
        " 이번 주 " +
        a.count +
        "/" +
        target(me) +
        " · " +
        (a.count >= target(me)
          ? "목표 달성"
          : target(me) - a.count + "건 남음") +
        "   ›",
      () => rewards(me),
      "wide " + (a.count >= target(me) ? "mint" : "danger"),
    ) +
    (pending(1 - registered)
      ? btn("용돈 신청 도착 · 확인", () => rewards(1 - registered), "wide on")
      : "") +
    "</div>"
  );
}
export function quest(type, x) {
  if (type === "task") return editTask(x);
  x ??= { type, who: me, freq: 0 };
  form(
    "육아 퀘스트",
    x,
    [
      ["title", "할 일"],
      ["who", "담당", names],
      ["freq", "반복", ["데일리", "주간"]],
    ],
    (v) => {
      if (
        (done(x, 0) || done(x, 1)) &&
        (x.who !== +v.who || x.freq !== +v.freq)
      )
        throw Error("완료를 먼저 취소해 주세요");
      return save({
        ...v,
        who: +v.who,
        freq: +v.freq,
      });
    },
    !done(x, 0) && !done(x, 1),
  );
}
function task(q) {
  const hit = done(q, me),
    mine = q.who === me || q.who === 2,
    monthly = /매달|분기/.test(q.rule),
    duo = q.who === 2,
    xp = monthly ? 50 : q.freq ? 30 : duo ? 20 : 10,
    coins = monthly ? 25 : q.freq ? 15 : duo ? 10 : q.type === "baby" ? 3 : 5;
  async function check(skip) {
    if (hit) {
      if (hit.owner !== me) throw Error("완료한 사람이 취소할 수 있어요");
      if (
        !hit.skip &&
        Math.floor((stats(me).xp - hit.xp) / 100) <
          Math.floor(stats(me).xp / 100) - stats(me).tickets
      )
        throw Error("먼저 사용한 면제권을 취소하세요");
      if (confirm("완료를 취소할까요?")) {
        if (
          q.step &&
          rows("task").some(
            (x) => x.step > q.step && (done(x, 0) || done(x, 1)),
          )
        )
          throw Error("뒤 단계의 완료부터 취소해 주세요");
        await save(hit, true);
      }
    } else {
      if (!mine) throw Error("담당자만 완료할 수 있어요");
      if (skip && stats(me).tickets < 1) throw Error("면제권이 없어요");
      sound();
      const before = stats(me).xp;
      await save(
        {
          id: doneId(q, me),
          title: q.title,
          recorder: registered,
          kind: q.type,
          duo,
          regular: !!q.freq,
          gems: skip ? 0 : monthly ? 5 : q.freq || duo ? 2 : 0,
          type: "done",
          owner: me,
          time: now(),
          date: today(),
          skip,
          xp: skip ? 0 : xp,
          coins: skip ? 0 : coins,
        },
        false,
        true,
      );
      reward(!skip && (before % 100) + xp >= 100);
      document.querySelector(".reward")?.remove();
      const fx = document.createElement("div");
      fx.setAttribute("role", "status");
      fx.className = "reward";
      fx.textContent = skip
        ? "면제 완료"
        : (before % 100) + xp >= 100
          ? "★ 레벨 업! 면제권 +1 ★"
          : "+" + xp + " XP  ·  +" + coins + " 코인";
      if (!skip) {
        const gems = monthly ? 5 : q.freq || duo ? 2 : 0;
        if ((before % 100) + xp >= 100)
          fx.innerHTML += "<br>+" + xp + " XP · +" + coins + " 코인";
        if (gems)
          fx.innerHTML += ' · <i class="ruby" aria-label="보석"></i> +' + gems;
      }
      document.body.append(fx);
      setTimeout(() => fx.remove(), 1600);
    }
  }
  return (
    '<div class="task ' +
    (hit ? "mint" : "") +
    '">' +
    btn(hit ? "✔" : "□", () => check(false), "check") +
    (/세탁|빨래|건조기|이불/.test(q.title)
      ? pix(9, 34)
      : /우유|젖병/.test(q.title)
        ? pix(8, 34)
        : /물 갈기|가습기/.test(q.title)
          ? pix(11, 34)
          : /냉장/.test(q.title)
            ? pix(5, 34)
            : pix(q.type === "baby" ? 6 : 2, 32)) +
    btn(
      esc(q.title) +
        " " +
        tag(q.who) +
        "<small>" +
        (q.type === "task"
          ? [slot(q), q.freq ? ruleLabel(q.rule) : "", levels[q.level]]
              .filter(Boolean)
              .map(esc)
              .join(" · ") + " · "
          : "") +
        (hit
          ? hit.skip
            ? "면제"
            : "완료"
          : "+" + xp + " XP · " + coins + " 코인") +
        (q.who === 2 && done(q, 1 - me)
          ? " / " + names[1 - me] + " 완료"
          : "") +
        "</small>",
      () => quest(q.type, q),
      "plain",
    ) +
    (!hit && mine && stats(me).tickets
      ? btn("면제", () => confirm("보상 없이 면제할까요?") && check(true))
      : "") +
    "</div>"
  );
}
export function tasks(type, draw) {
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
    '<div class="questList"><h2>' +
    (type === "baby" ? "단하 · 육아" : "집안일") +
    ' 퀘스트</h2><div class="tabs">' +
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
        const list = (type === "task" ? worklist() : rows(type)).filter(
          (q) => q.freq === i && (!filter || q.who === (filter === 1 ? me : 2)),
        );
        return (
          "<h3>" +
          (i ? (type === "task" ? "주간 · 정기" : "주간") : "데일리") +
          " <small>" +
          (i && type === "task"
            ? "일정별 갱신"
            : (i ? "월요일" : "매일") + " 00:00") +
          "</small></h3>" +
          (list.map(task).join("") || empty("등록된 퀘스트가 없어요"))
        );
      })
      .join("") +
    "</div>"
  );
}
