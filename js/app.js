import { prepare, sync } from "./google.js";
import { panel, budget } from "./rpg.js";
import { testing, shared, mode, kst, now } from "./mode.js";
import { backup, restore, edit } from "./offline.js";
import { catalog } from "./catalog.js";
import { data, save } from "./store.js";
import { form } from "./ui.js";
import { sound, reward, scene, mount, portrait } from "./village.js";
import { demo, connect, local, me } from "./store.js";
import { today, settle, names, shift } from "./game.js";
import { $, btn, modal, esc } from "./ui.js";
import { pix } from "./pixels.js";
import { dashboard, tasks, quest } from "./quests.js";
import { calendar, eventForm } from "./calendar.js";
import { ledger, expense } from "./ledger.js";
import { fridge, food, notes, diary } from "./life.js";
const main = $("main"),
  foot = $("footer"),
  tabs = ["홈", "달력", "가계부", "냉장고", "단하"];
let tab = 0,
  date = today(),
  ready = false;
const offline = document.querySelector("meta[name=offline]");
function testMenu() {
  const change = (d) => {
    localStorage.testDay = d;
    sessionStorage.testWho = me;
    location.reload();
  };
  modal(
    "테스트 도구",
    "<p>가상 날짜 " +
      today() +
      "</p><p>시간을 앞당겨 주간 목표와 반복 일정을 확인하세요. 실제 기록에는 영향이 없어요.</p>" +
      btn(
        "보상 연습 · 100 XP + 1,000 코인",
        async () => {
          await save({
            type: "practice",
            owner: me,
            xp: 100,
            coins: 1000,
            time: now(),
          });
          $("dialog").close();
        },
        "primary",
      ) +
      btn("날짜 선택", () =>
        form(
          "가상 날짜",
          { date: today() },
          [
            [
              "date",
              "오늘부터 1년 이내",
              "date",
              today(),
              'min="' + today() + '" max="' + shift(kst(), 366) + '"',
            ],
          ],
          (v) => change(v.date),
        ),
      ) +
      btn("다음 날", () => {
        if (today() < shift(kst(), 366)) change(shift(today(), 1));
      }) +
      btn(
        "테스트 초기화",
        async () => {
          if (confirm("테스트 기록과 가상 날짜만 초기화할까요?")) {
            await edit(() => catalog);
            localStorage.removeItem("testDay");
            location.reload();
          }
        },
        "danger",
      ),
  );
}
function help() {
  modal(
    "사용법 · " + mode,
    "<p>🏡 집을 눌러 상점과 꾸미기를 열어요. 전환은 퀘스트 담당만 바꿔요. 출석과 용돈은 등록한 사람 기준이에요.</p><p>✔ 네모를 눌러 완료하고 다시 눌러 취소해요. 제목을 누르면 수정할 수 있어요.</p><p>🏠 분담에서 전체 집안일을 관리해요. 함께는 두 사람이 각각 체크해요. 빨래는 세탁 → 건조 → 개기 순서로 열려요.</p><p>🎟 100 XP마다 면제권 한 장! 면제는 실적만 올라요. 캐릭터를 누르면 완료 기록과 용돈 신청, 벌칙 카드를 볼 수 있어요.</p><p>📅 월요일부터 집안일과 육아를 합쳐 개인 목표에 못 미치면 최대 50코인과 벌칙 카드 한 장이 적용돼요.</p><p>💵 지출 +2, 일기 +3. 삭제하면 회수돼요. 용돈은 상대가 승인하고 직접 송금해요.</p><p>📷 사진은 축소 저장돼요. 원본은 따로 보관하세요.</p>" +
      (demo
        ? btn(names[1 - me] + (me ? "으로 전환" : "로 전환"), () => {
            $("dialog").close();
            return local(1 - me, draw);
          }) +
          btn("백업 저장", () => backup(data)) +
          btn("백업 복원", () =>
            form(
              "이 기기의 기록 복원",
              {},
              [["file", "직접 저장한 JSON 파일", "file", "", "accept=.json"]],
              (v) => restore(v.file),
            ),
          )
        : "") +
      (testing ? btn("테스트 도구", testMenu) : "") +
      '<p><a href="' +
      (testing || shared ? "?local" : "?test") +
      '">' +
      (testing || shared ? "기기 저장 모드로" : "테스트 모드로") +
      "</a></p>",
  );
}
function draw() {
  prepare(draw);
  ready = true;
  main.innerHTML =
    scene(tab, demo) +
    '<div class="tools">' +
    btn("? 사용법", help) +
    btn(localStorage.danhaSound === "yes" ? "♪ 켬" : "♪ 끔", () => {
      localStorage.danhaSound =
        localStorage.danhaSound === "yes" ? "no" : "yes";
      sound();
      reward(false);
      draw();
    }) +
    (testing
      ? btn("테스트 " + today().slice(5), testMenu)
      : "<small>" + mode + "</small>") +
    "</div>" +
    [
      () =>
        '<div class="columns">' +
        "<div>" +
        panel() +
        dashboard() +
        "</div>" +
        tasks("task", draw) +
        "</div>",
      () => calendar(draw),
      () => btn("월 예산 · 절약 보상", budget, "wide on") + ledger(draw),
      () => fridge(draw),
      () =>
        '<div class="columns">' +
        "<div>" +
        panel() +
        tasks("baby", draw) +
        "</div>" +
        "<div>" +
        notes() +
        "</div></div>",
    ][tab]();
  mount();
  foot.innerHTML =
    '<div class="actions">' +
    btn(
      [
        "＋ 퀘스트 추가",
        "＋ 일정 추가",
        "＋ 지출 기록",
        "＋ 항목 추가",
        "＋ 육아 퀘스트",
      ][tab],
      [
        () => quest("task"),
        () => eventForm(),
        () => expense(),
        () => food(),
        () => quest("baby"),
      ][tab],
      "primary",
    ) +
    (tab === 4 ? btn("＋ 일기", () => diary(), "primary") : "") +
    "</div><nav>" +
    tabs
      .map((s, i) =>
        btn(
          pix(i + 2) + s,
          () => {
            tab = i;
            if (i === 1) sync();
            draw();
            scrollTo(0, 0);
          },
          i === tab ? "on" : "",
        ),
      )
      .join("") +
    "</nav>";
  settle().catch((e) => {
    if (!e.message.includes("이미")) console.warn(e);
  });
}
function fail(e) {
  ready = false;
  foot.innerHTML = "";
  $("dialog").close();
  main.innerHTML =
    "<h2>연결을 확인해 주세요</h2><p>" +
    esc(e.message) +
    '</p>익명 인증과 Firestore 규칙을 확인하세요.<p><a href="./">다시 시작</a></p>';
}
function start() {
  main.innerHTML =
    '<div class="intro">' +
    scene(-1, demo) +
    "<h1>누구로 기록할까요?</h1><p>" +
    mode +
    " · " +
    today() +
    '</p><div class="players">' +
    [0, 1]
      .map((p) =>
        btn(
          portrait(p, 66) + "<span>나는 " + names[p] + "</span>",
          () => {
            if (demo)
              return local(p, draw).catch((e) => {
                main.innerHTML =
                  "<h2>저장 공간을 열 수 없어요</h2><p>일반 Chrome 창에서 열고 사이트 데이터 저장을 허용해 주세요.</p>" +
                  esc(e.message);
              });
            main.textContent = "기기 확인 중…";
            connect(
              (uid) => {
                main.innerHTML =
                  "<h2>" +
                  names[p] +
                  " 기기 등록</h2>Firebase 콘솔에서 members 컬렉션에 아래 ID로 문서를 만들고 who 필드를 숫자 " +
                  p +
                  "로 저장하세요.<p><code>" +
                  esc(uid) +
                  "</code></p>" +
                  btn(
                    "등록 확인",
                    () => {
                      localStorage.danhaUser = p;
                      location.reload();
                    },
                    "primary",
                  );
              },
              draw,
              fail,
            ).catch(fail);
          },
          "p" + p,
        ),
      )
      .join("") +
    "</div>" +
    '<div class="welcome"><p>' +
    (testing
      ? "테스트 기록만 저장해요. 상단 날짜 버튼으로 보상과 주간 정산을 시험해 보세요."
      : shared
        ? "처음 한 번 등록한 기기에서 두 사람의 기록을 공유해요."
        : "이 브라우저에 저장해요. 사용법에서 백업할 수 있어요.") +
    "</p>" +
    (testing || shared
      ? '<a class="download" href="?local">이 기기에 저장</a>'
      : '<a class="download" href="?test">테스트 전용으로 열기</a>') +
    (!offline && !shared && !testing
      ? '<a class="download" href="?shared">가족 공유 열기</a>'
      : "") +
    "</div>" +
    "</div>";
}
start();
mount();
if (testing && ["0", "1"].includes(sessionStorage.testWho)) {
  let user = +sessionStorage.testWho;
  sessionStorage.removeItem("testWho");
  local(user, draw);
}
if (!demo && ["0", "1"].includes(localStorage.danhaUser))
  queueMicrotask(() =>
    document
      .querySelectorAll(".intro .players button")
      [+localStorage.danhaUser]?.click(),
  );
setInterval(() => {
  if (ready && today() !== date) {
    date = today();
    $("dialog").close();
    draw();
  }
}, 10000);
