import { install, installed } from "./install.js";
import { prepare, sync } from "./google.js";
import { panel, budget } from "./rpg.js";
import { testing, shared, mode, kst, now } from "./mode.js";
import { backup, restore, edit } from "./offline.js";
import { catalog } from "./catalog.js";
import { data, save, everything, movePhotos } from "./store.js";
import { small } from "./photo.js";
import { form } from "./ui.js";
import { soundMenu } from "./audio.js";
import { scene, mount, portrait } from "./village.js";
import { afterDraw } from "./mood.js";
import { watchLevel } from "./levelup.js";
import "./pull.js";
import { demo, connect, local, me, join } from "./store.js";
import { today, settle, names, shift } from "./game.js";
import { $, btn, modal, esc } from "./ui.js";
import { pix } from "./pixels.js";
import { questJump, dashboard, tasks, quest } from "./quests.js";
import { calendar, eventForm } from "./calendar.js";
import { ledger, expense, quickExpense } from "./ledger.js";
import { fridge, food, notes, diary } from "./life.js";
import { say } from "./quotes.js";
const main = $("main"),
  foot = $("footer"),
  tabs = ["홈", "달력", "가계부", "냉장고", "단하"];
// 당겨서 새로고침했을 때는 보던 탭으로
let tab = Math.min(4, +sessionStorage.backTab || 0),
  date = today(),
  ready = false;
sessionStorage.removeItem("backTab");
// 홈 화면 아이콘을 길게 눌러 연 바로가기: 단하 탭과 입력창을 바로 열어요 (?say · ?pic)
const query = new URLSearchParams(location.search);
let quick = query.has("say") ? say : query.has("pic") ? diary : null;
if (quick) {
  tab = 4;
  query.delete("say");
  query.delete("pic");
  // 새로고침해도 입력창이 또 열리지 않게 주소를 되돌려요
  history.replaceState(null, "", "?" + query.toString().replace(/=(?=&|$)/g, ""));
}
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
        "보상 연습 · 100 XP + 1,000 포인트",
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
    '<div class="quick"><p>✅ 체크하면 완료 · 제목을 누르면 수정</p><p>🏠 꾸미기에서 가구를, 👗 옷장에서 옷을 사요.</p><p>🐾 작은 일 하나면 발자국이 찍혀요. 쉬어도 이어져요.</p></div>' +
      (installed() || testing
        ? ""
        : btn("홈 화면에 설치", install, "wide primary")) +
      "<details><summary>게임 규칙</summary><p>레벨이 오를수록 다음 레벨까지 XP가 조금씩 더 필요해요. 패스는 매주 월요일 5장씩 새로 생기고 이월되지 않아요. 선영이 주간 목표(직접 한 일, 현우가 도와준 일 포함)를 채우면 월요일에 「나에게 주는 상」 카드가 하나 뽑혀요. 현우는 목표 없이 하고 싶을 때만 함께해요. 못 채워도 깎이는 건 없어요. 캐릭터를 누르면 용돈 포인트를 봐요. 1,000P가 모이고 돈을 받으면 「받았어요」를 눌러요.</p><p>함께는 한 사람만 체크해도 완료예요 (먼저 한 사람 20 XP, 상대 10 XP). 빨래는 세탁 → 건조 → 개기 순서예요. 방 꾸미기에서 가구를 길게 누르면 옮겨요. 현우방 가구는 선영이 선물할 수도 있어요.</p></details><details><summary>기록 · 저장 설정</summary><p>사진은 축소돼요. 원본은 따로 보관하세요.</p>" +
      (demo
        ? btn(names[1 - me] + (me ? "으로 전환" : "로 전환"), () => {
            $("dialog").close();
            return local(1 - me, draw);
          }) +
          btn("백업 저장", async () => backup(await everything())) +
          btn("백업 복원", () =>
            form(
              "이 기기의 기록 복원",
              {},
              [["file", "직접 저장한 JSON 파일", "file", "", "accept=.json"]],
              (v) => restore(v.file),
            ),
          )
        : // 가족 공유: 지금 불러온 모든 기록을 파일 하나로 내려받아요 (한 달에 한 번 추천)
          btn("가족 기록 백업 받기", async () => backup(await everything()), "wide")) +
      (!shared && !testing ? '<p><a href="?shared">가족 공유로 이동</a></p>' : "") +
      (testing ? btn("테스트 도구", testMenu) : "") +
      '<p><a href="' +
      (testing || shared ? "?local" : "?test") +
      '">' +
      (testing || shared ? "기기 저장 모드로" : "테스트 모드로") +
      "</a></p></details>",
  );
}
function draw() {
  prepare(draw);
  const first = !ready;
  if (!testing && !ready) localStorage.danhaStart = shared ? "shared" : "local";
  ready = true;
  main.innerHTML =
    // 위쪽 도구 줄 대신: 제목 오른쪽 끝 ♪ 하나 (소리 설정 + 사용법·백업)
    scene(
      tab,
      btn(
        "♪",
        () =>
          soundMenu(() =>
            btn("? 사용법 · 백업", help, "wide") +
              (testing ? btn("테스트 " + today().slice(5), testMenu, "wide") : "") +
              '<p class="soundMode"><small>' + mode + "</small></p>",
          ),
        "soundCorner",
      ),
    ) +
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
        tasks("baby", draw) +
        "</div>" +
        "<div>" +
        notes(draw) +
        "</div></div>",
    ][tab]();
  main.dataset.page = tab;
  mount();
  afterDraw();
  watchLevel();
  foot.innerHTML =
    '<div class="actions">' +
    (tab === 0 ? questJump(draw) : "") +
    (tab === 2 ? btn("＋ 금액만", () => quickExpense()) : "") +
    btn(
      [
        "＋ 퀘스트 추가",
        "＋ 일정 추가",
        "＋ 지출 기록",
        "＋ 항목 추가",
        "＋ 육아",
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
    (tab === 4 ? btn("💬 한 말", () => say(), "sayBtn") + btn("📷 사진", () => diary(), "primary") : "") +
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
  if (first && tab === 1) sync();
  // 예전 일기의 큰 사진을 뒤에서 조용히 옮겨요 (한 번 옮기면 끝)
  if (first) setTimeout(() => movePhotos(small), 4000);
  if (quick) {
    const open = quick;
    quick = null;
    setTimeout(() => open(), 50);
  }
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
    '</p>익명 인증과 Firestore 규칙을 확인하세요.<p><a href="?shared">다시 시작</a></p>';
}
function start() {
  if (shared) localStorage.danhaStart = "shared";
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
                // 새 기기: 가족 비밀번호만 넣으면 등록돼요
                main.innerHTML =
                  "<h2>" +
                  names[p] +
                  ' 기기 등록</h2><p>가족 비밀번호를 넣어 주세요.</p><label>가족 비밀번호<input id="familyPin" type="password" autocomplete="off" maxlength="40"></label>' +
                  btn(
                    "연결하기",
                    async () => {
                      const pin = document.getElementById("familyPin").value;
                      if (!pin.trim()) throw Error("가족 비밀번호를 넣어 주세요.");
                      await join(p, pin);
                      localStorage.danhaUser = p;
                      location.reload();
                    },
                    "primary wide",
                  ) +
                  "<details><summary>비밀번호 없이 등록하기 (Firebase 콘솔)</summary><p>members 컬렉션에 아래 ID로 문서를 만들고 who 필드를 숫자 " +
                  p +
                  "로 저장한 뒤 아래 버튼을 누르세요.</p><p><code>" +
                  esc(uid) +
                  "</code></p>" +
                  btn(
                    "등록 확인",
                    () => {
                      localStorage.danhaUser = p;
                      location.reload();
                    },
                  ) +
                  "</details>";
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
    (!installed() && !testing
      ? btn("홈 화면에 설치", install, "wide primary")
      : "") +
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
