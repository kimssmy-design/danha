// ─────────────────────────────────────────────────────────────
// 샤샤와 샤워의 집 지키기: 고양이 기분 + 집 청결도
//
// 저장된 퀘스트·완료 기록만 보고 "지금 상태"를 계산해요.
// 그래서 새로 쌓이는 데이터가 거의 없어요. 새로 저장하는 건
// "오늘은 쉬기" 표시와 "기록 목표" 설정, 두 가지뿐이에요.
// 코인 벌칙이나 추가 보상은 없어요.
// ─────────────────────────────────────────────────────────────
import { worklist, complete, slot, optional } from "./routines.js";
import { today, rows, done, monday, shift, names, writers } from "./game.js";
import { actor, data, save } from "./store.js";
import { now } from "./mode.js";
import { btn, modal, dialog } from "./ui.js";
import { phase, kind } from "./shift.js";
import { candidates } from "./pick.js";

// ── 그림 칸 위치 ──
// cats.png: 위 샤샤, 아래 샤워 / 왼쪽부터 기쁨 · 서운함 · 삐침
// chores.png: 위 빨래통 · 접시 · 먼지 / 아래 장난감 · 재활용품 · 반짝임
const CATS = [
  { name: "샤샤", row: "0%" },
  { name: "샤워", row: "100%" },
];
const FACE = { happy: "0%", sad: "50%", sulky: "100%" };
const PROP = {
  laundry: ["0%", "0%", "빨래"],
  dishes: ["50%", "0%", "설거지"],
  dust: ["100%", "0%", "청소"],
  toys: ["0%", "100%", "정리"],
  recycle: ["50%", "100%", "분리수거"],
  sparkle: ["100%", "100%", "반짝임"],
};

// ── 집안일 이름 → 소품 종류 (같은 종류는 소품 하나로 묶어요) ──
const KINDS = [
  ["laundry", /빨래|세탁|건조|개기|이불|수건/],
  ["dishes", /설거지|식탁|그릇|주방/],
  ["toys", /단하|거실|장난감/],
  ["recycle", /분리수거|재활용|쓰레기/],
];
export const kindOf = (q) =>
  (KINDS.find(([, re]) => re.test(q.title || "")) || ["dust"])[0];

// ── 대사 ──
// 샤샤: 무심하고 능청스러움, 짧은 반말
// 샤워: 호들갑, 느낌표, "~다옹!!"
// 담당자 이름은 절대 넣지 않아요.
const LINES = [
  {
    1: {
      laundry: ["양말 한 짝이 나한테 말을 걸었어.", "빨래통이 날 부르네. 난 못 들은 걸로."],
      dishes: ["접시가 쌓였네. 난 안 씻어.", "싱크대에서 컵이 날 쳐다봐."],
      dust: ["먼지가 굴러다녀. 친구 하자는데?", "바닥에 털 뭉치가… 아, 내 거 아냐."],
      toys: ["장난감이 길을 막았어. 돌아가지 뭐.", "오리 인형이 내 자리에 누웠어."],
      recycle: ["상자 하나 생겼네. 내 거지?", "페트병이 굴러가. 잡을까 말까."],
    },
    2: ["내 낮잠 자리에 빨래가 누워 있어…", "흠… 오늘 집이 좀 어수선하네.", "기다리는 중이야. 아마도."],
    3: ["먼지한테도 방 하나 내줄 거야?", "…나 지금 등 돌리고 있는 거 보여?", "흥. 츄르로 풀릴 기분 아니야."],
    yay: ["…뭐, 나쁘지 않네. 자리 비워뒀어.", "오, 방금 그거 좀 멋있었어."],
    clear: ["집사야, 오늘은 같이 늘어지자.", "완벽해. 이제 내 낮잠만 남았어."],
  },
  {
    1: {
      laundry: ["빨래통이 산이 됐다옹!! 등산 가는 거냐옹?!", "양말이 탈출했다옹!! 잡아야 한다옹!"],
      dishes: ["접시가 탑을 쌓았다옹!! 무너지면 어떡해!", "컵에서 뭐가 자라고 있다옹?!"],
      dust: ["먼지 괴물이 나타났다옹!! 도와줘!!", "털 뭉치가 나보다 크다옹?!"],
      toys: ["장난감 밟았다옹!! 발바닥 아프다옹!", "블록 성이 생겼다옹!! 내 영토다옹?!"],
      recycle: ["상자 산이다옹!! 들어가도 돼?!", "페트병이 굴러다닌다옹!! 사냥한다옹!"],
    },
    2: ["흑… 내 낮잠 자리에 빨래가 누워 있다옹…", "집이 점점 정글이 되고 있다옹…!", "나 혼자 집 지키느라 힘들다옹…"],
    3: ["먼지한테도 방 하나 내줄 거냐옹?!", "나 지금 등 돌리고 앉았다옹!! 진짜다옹!!", "흥흥!! 오늘은 안아줘도 안 풀린다옹!!"],
    yay: ["역시 내 집사!! 자리 비워뒀다옹!", "우와아!! 반짝반짝이다옹!!"],
    clear: ["오늘 집 완전 반짝반짝이다옹!!", "집사 최고다옹!! 같이 뒹굴자옹!!"],
  },
];
const REST = ["오늘은 쉬는 날. 나도 같이 쉴래.", "오늘은 쉬는 날이다옹~ 뒹굴뒹굴!"];
const REMIND = {
  ledger: ["그러고 보니 오늘 가계부는 조용하네.", "오늘 가계부는 조용하다옹~"],
  diary: ["오늘 단하 이야기 한 줄, 남겨 볼래?", "단하 오늘 뭐 했는지 궁금하다옹~"],
};

// 같은 상태에서는 늘 같은 대사가 나오도록, 상태 이름으로 고르기
function pick(list, key) {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return list[Math.abs(h) % list.length];
}

// ── 시간 계산 (한국 시간) ──
const kstMinutes = () => {
  const d = new Date(now() + 9 * 3600000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};
const at = (date, hhmm) => Date.parse(date + "T" + hhmm + ":00+09:00");
// 기간 마지막 날 (주간 → 일요일, 매달 → 말일, 분기 → 분기 말일)
function lastDay(q, d) {
  if (q.rule?.startsWith("매달"))
    return shift(shift(d.slice(0, 7) + "-01", 32).slice(0, 7) + "-01", -1);
  if (q.rule?.startsWith("분기")) {
    const m = +d.slice(5, 7),
      end = m - ((m - 1) % 3) + 2;
    const next = end === 12 ? +d.slice(0, 4) + 1 + "-01" : d.slice(0, 5) + String(end + 1).padStart(2, "0");
    return shift(next + "-01", -1);
  }
  return shift(monday(d), 6);
}
// "지연"이 시작되는 시각 (예정 시각과는 달라요)
//  · 데일리: 예정 시각 + 60분, 시각이 없으면 저녁 8시
//  · 정기: 기간 마지막 날 저녁 8시
export function deadline(q, d = today()) {
  if (optional(q)) return Infinity; // 하고 싶을 때 하는 일은 밀리지 않아요
  if (q.freq) return at(lastDay(q, d), "20:00");
  // 일상 사건에 묶은 일은 시각으로 재촉하지 않아요: 저녁 9시까지 여유 (재우고 하는 일은 밀리지 않아요)
  if (q.anchor) return at(d, q.anchor === "sleep" ? "23:59" : "21:00");
  const s = slot(q);
  const t = s && s !== "-" ? at(d, s) + 3600000 : at(d, "20:00");
  // 현우 퇴근날: 오전엔 일하고 자는 중이라, 현우 일은 저녁 8시 전엔 밀리지 않아요
  return q.who === 1 && kind(d) === "after" ? Math.max(t, at(d, "20:00")) : t;
}

// ── 지금 상태 계산 ──
// 집(가족 공통): 끝나지 않은 일 중 마감이 지난 것 → 소품
// 나(현재 캐릭터): 그중 내 몫이 아직 안 끝난 것 → 배지 · 말풍선
export function status() {
  const t = now(),
    p = actor,
    d = today();
  const list = worklist().filter((q) => q.type === "task");
  // 현우 몫은 밀림으로 치지 않아요 (소품·별·고양이 모두): 하면 보너스, 안 해도 0
  const late = list
    .filter((q) => q.who !== 1 && !complete(q) && !folded(q) && t >= deadline(q, d))
    .sort((a, b) => deadline(a, d) - deadline(b, d));
  // 현우가 근무 중이거나 자는 중이면 현우를 재촉하지 않아요
  // 현우는 재촉하지 않아요 (선영 전용 모드)
  const busy = p === 1;
  const mine = busy ? [] : late.filter((q) => (q.who === 2 ? !done(q, p) : q.who === p));
  const kinds = [...new Set(late.map(kindOf))];
  const props = kinds.slice(0, 2).map((k) => ({ kind: k, q: late.find((q) => kindOf(q) === k) }));
  const hours = mine.length ? (t - deadline(mine[0], d)) / 3600000 : 0;
  let level = !mine.length ? 0 : hours >= 4 || mine.length >= 3 ? 3 : hours >= 2 || mine.length >= 2 ? 2 : 1;
  // 현우 근무날엔 선영 혼자 육아 중이라 고양이가 서운해하는 데까지만 (삐치지 않아요)
  if (p === 0 && phase() === "duty") level = Math.min(level, 1);
  const myList = list.filter((q) => (q.who === p || q.who === 2) && !optional(q));
  const clear = myList.length > 0 && myList.every((q) => done(q, p)) && !late.length;
  return { late, mine, props, level, clear, all: list };
}
// 집 청결도: 밀린 일 0건 ✦✦✦ / 1건 ✦✦ / 2건 ✦ / 3건 이상 없음
export const cleanliness = (s) => Math.max(0, 3 - s.late.length);

// ── 오늘은 쉬기 · 기록 목표 (현재 캐릭터별로 저장) ──
const restId = (p) => "mood_rest_" + today() + "_" + p;
const resting = (p = actor) => data.some((x) => x.c === "items" && x.id === restId(p));
// ── 오늘 컨디션: 쉬기 / 조금만 / 보통 (기본은 보통, 매일 고르지 않아도 돼요) ──
//  · 쉬기: 재촉 문구만 숨겨요 (예전 "오늘은 쉬기"와 같아요)
//  · 조금만: 고른 순간의 추천 3개만 오늘 할 일로 남기고, 나머지는 "내일로 접어 둔 일"
//    → 접어 둔 일은 밀림·집 소품·고양이 서운함에 들어가지 않아요
const energyId = (p) => "energy_" + today() + "_" + p;
export function energyOf(p = actor) {
  if (resting(p)) return { mode: "rest", keep: [] };
  const e = data.find((x) => x.c === "items" && x.id === energyId(p));
  return e?.mode === "light" ? { mode: "light", keep: e.keep || [] } : { mode: "normal", keep: [] };
}
export const ENERGY = { rest: "쉬기", light: "조금만", normal: "보통" };
// 그 사람이 "조금만"으로 접어 둔 일인지 (p를 안 주면 둘 중 누구라도)
export function folded(q, p) {
  if (q.freq || q.type !== "task" || optional(q)) return false;
  return (p == null ? [0, 1] : [p]).some((o) => {
    const e = energyOf(o);
    return e.mode === "light" && (q.who === o || q.who === 2) && !e.keep.includes(q.id);
  });
}
export async function setEnergy(mode, p = actor) {
  const rest = data.find((x) => x.c === "items" && x.id === restId(p)),
    light = data.find((x) => x.c === "items" && x.id === energyId(p));
  if (mode !== "rest" && rest) await save(rest, true);
  if (mode !== "light" && light) await save(light, true);
  if (mode === "rest" && !rest)
    await save({ id: restId(p), c: "items", type: "moodrest", owner: p, date: today() });
  if (mode === "light")
    await save({
      id: energyId(p),
      c: "items",
      type: "energy",
      owner: p,
      date: today(),
      mode: "light",
      keep: candidates(p, true).slice(0, 3).map((q) => q.id),
    });
}
const goalOf = (p = actor) =>
  data.find((x) => x.c === "items" && x.id === "mood_goal_" + p) || {};

function remindLine(cat) {
  const p = actor,
    m = kstMinutes(),
    g = goalOf(p),
    week = monday(today());
  if (m < 19 * 60 || m >= 22 * 60) return null; // 저녁 7~10시에만
  const thisWeek = (list) => list.filter((x) => x.date >= week && x.date <= today());
  if (g.ledger) {
    const mine = data.filter(
      (x) => x.c === "entries" && (x.owner === p || x.loggedBy === writers[p]),
    );
    const w = thisWeek(mine);
    if (w.length < g.ledger && !w.some((x) => x.date === today()))
      return { key: "ledger", text: REMIND.ledger[cat] };
  }
  if (g.diary) {
    const w = thisWeek(rows("note").filter((x) => x.owner === p));
    if (w.length < g.diary && !w.some((x) => x.date === today()))
      return { key: "diary", text: REMIND.diary[cat] };
  }
  return null;
}

// ── 완료 연출 ──
let party = null, // { kind, until }
  lastKinds = [],
  timer = 0;
// 퀘스트를 완료하기 직전에 불러요. 밀린 일이었다면 반짝임 + 기쁜 얼굴.
export function celebrate(q) {
  const s = status();
  if (!s.late.includes(q)) return;
  party = { kind: kindOf(q), slot: Math.max(0, lastKinds.indexOf(kindOf(q))), until: Date.now() + 3000 };
  clearTimeout(timer);
  timer = setTimeout(() => {
    party = null;
    refreshMood();
  }, 3000);
}

// ── 화면 ──
let jump = () => {};
export function onPropTap(fn) {
  jump = fn;
}
const catDay = () => Math.floor(Date.parse(today()) / 86400000) % 2;

function propButton(k, pos, q) {
  const [x, y, label] = PROP[k];
  return btn(
    '<i style="--x:' + x + ";--y:" + y + '"></i>',
    () => jump(q),
    "prop " + pos,
  ).replace("<button ", '<button aria-label="' + label + ' 퀘스트로 이동" ');
}
function catSprite(cat, face) {
  return (
    '<i class="catFace" aria-hidden="true" style="--x:' +
    FACE[face] +
    ";--y:" +
    CATS[cat].row +
    '"></i>'
  );
}

// 현우 근무 주기에 맞춘 한 줄 [샤샤, 샤워]
const SHIFT = {
  duty: ["근무 잘 다녀와. 집은 내가 지킬게.", "불 끄러 간 집사 최고다옹! 집은 내가 지킨다옹!"],
  sleep: ["자. 아무도 안 깨울게.", "쉿… 집사 자는 중이다옹. 나도 옆에서 잘 거다옹."],
  solo: ["오늘은 혼자네. 하나만 해도 충분해.", "오늘은 혼자 육아하는 날이다옹! 하나만 해도 대단한 거다옹!"],
};
function shiftKey() {
  const h = phase();
  if (actor === 1) return h === "duty" || h === "sleep" ? h : "";
  return h === "duty" ? "solo" : "";
}
// 집 그림 위 레이어 + 청결도 별 + 고양이 한 줄
export function moodZone() {
  const s = status(),
    cat = catDay(),
    L = LINES[cat],
    p = actor,
    m = kstMinutes(),
    night = m >= 22 * 60 || m < 8 * 60,
    rest = resting(p),
    quiet = night || rest;
  lastKinds = s.props.map((x) => x.kind);
  const partyOn = party && party.until > Date.now();

  // 집 위 소품 (가족 공통)
  let props = s.props
    .map((x, i) => propButton(x.kind, i ? "b" : "a", x.q))
    .join("");
  if (partyOn)
    props +=
      '<i class="prop sparkle ' +
      (party.slot ? "b" : "a") +
      '" aria-hidden="true"><i style="--x:100%;--y:100%"></i></i>';
  else if (s.clear)
    props += '<i class="prop sparkle calm b" aria-hidden="true"><i style="--x:100%;--y:100%"></i></i>';

  // 고양이 말풍선 (현재 캐릭터 기준)
  let face = null,
    text = "",
    key = "";
  if (partyOn) {
    face = "happy";
    key = "yay";
    text = pick(L.yay, today() + party.kind);
  } else if (s.level && !quiet) {
    face = s.level === 3 ? "sulky" : "sad";
    const kind = kindOf(s.mine[0]);
    key = s.level + kind;
    text = s.level === 1 ? pick(L[1][kind], today() + kind) : pick(L[s.level], today() + s.level);
  } else if (s.clear) {
    face = "happy";
    key = "clear";
    text = pick(L.clear, today());
  } else if (!night && SHIFT[shiftKey()]) {
    // 현우 근무·잠 / 선영 혼자 육아하는 날: 재촉 대신 응원 한 줄
    face = "happy";
    key = shiftKey();
    text = SHIFT[key][cat];
  } else if (rest && !night) {
    // 쉬는 날: 재촉 대신 쉬자는 말 (여기서 고양이를 눌러 끌 수 있어요)
    face = "happy";
    key = "rest";
    text = REST[cat];
  }
  const remind = !s.level || quiet ? remindLine(cat) : null;
  if (!face && remind) {
    face = "happy";
    key = "remind";
  }

  const stars = cleanliness(s);
  const badge = s.mine.length && !quiet ? s.mine.length : 0;
  const line = face
    ? '<div class="moodline" data-key="' +
      key +
      '">' +
      btn(catSprite(cat, face), settings, "cat").replace(
        "<button ",
        '<button aria-label="' + CATS[cat].name + " · 기분 설정\" ",
      ) +
      '<p class="bubble" role="status">' +
      (text ? "<span>" + text + "</span>" : "") +
      (remind ? '<small class="remind">' + remind.text + "</small>" : "") +
      "</p></div>"
    : "";
  return (
    '<div class="moodZone" data-badge="' +
    badge +
    '"><div class="props">' +
    props +
    btn(
      "✦".repeat(stars) + '<span class="off">' + "✦".repeat(3 - stars) + "</span>",
      settings,
      "clean",
    ).replace("<button ", '<button aria-label="집 청결도 ' + stars + '/3 · 고양이 설정" ') +
    "</div>" +
    line +
    "</div>"
  );
}

// 화면 전체를 다시 그리지 않고 고양이 영역만 새로 그려요 (스크롤 유지)
export function refreshMood() {
  const zone = document.querySelector(".moodZone");
  if (!zone) return;
  const html = moodZone();
  const box = document.createElement("div");
  box.innerHTML = html;
  const next = box.firstElementChild;
  // 바뀐 게 없으면 그대로 둬요 (대사가 괜히 깜빡이지 않게)
  if (next.innerHTML.replace(/id="b[^"]+"/g, "") === zone.innerHTML.replace(/id="b[^"]+"/g, "")) return;
  zone.replaceWith(next);
  afterDraw();
}
// 소품 레이어를 집 그림 위치에 딱 맞춰 겹쳐요 (화면 폭이 바뀌어도)
function placeProps() {
  const rpg = document.querySelector(".rpg"),
    estate = rpg?.querySelector(".estate"),
    layer = rpg?.querySelector(".moodZone .props");
  if (!estate || !layer) return;
  const a = rpg.getBoundingClientRect(),
    b = estate.getBoundingClientRect();
  Object.assign(layer.style, {
    left: b.left - a.left + "px",
    top: b.top - a.top + "px",
    width: b.width + "px",
    height: b.height + "px",
  });
}
// 화면을 그린 직후 불러요: 소품 위치 맞추기 + 내 칩에 배지
export function afterDraw() {
  placeProps();
  badgeChip();
}
addEventListener("resize", placeProps);
// 내 캐릭터 칩에 "밀림 N" 배지 달기
export function badgeChip() {
  const n = +(document.querySelector(".moodZone")?.dataset.badge || 0);
  document.querySelectorAll(".chip .late").forEach((x) => x.remove());
  const chip = document.querySelector(".chip.p" + actor);
  if (n && chip) chip.insertAdjacentHTML("beforeend", '<span class="late" aria-label="밀린 일 ' + n + '건">밀림 ' + n + "</span>");
}

// 고양이를 누르면: 오늘은 쉬기 · 기록 목표
export function settings() {
  const p = actor,
    g = goalOf(p),
    rest = resting(p);
  const choice = (field, label, opts) =>
    "<h3>" +
    label +
    "</h3><div class=\"tabs seg\">" +
    opts
      .map(([n, t]) =>
        btn(
          t,
          async () => {
            await save({ ...g, id: "mood_goal_" + p, c: "items", type: "moodgoal", owner: p, [field]: n });
            settings();
          },
          (g[field] || 0) === n ? "on" : "",
        ),
      )
      .join("") +
    "</div>";
  // 게임 공지처럼: 고양이가 묻고 → 세 가지 모드 카드 중 하나 고르기
  const c = catDay(),
    now = energyOf(p).mode;
  const ASK = [
    "오늘 컨디션은 어때, " + names[p] + "?",
    names[p] + " 집사! 오늘 몇 개 할 거다옹?",
  ];
  const MODES = [
    ["rest", "🛌", "쉬는 날", "재촉 OFF", "추천·밀림 알림을 멈춰요"],
    ["light", "🌱", "조금만", "할 일 3개", "나머지는 내일로 접어요"],
    ["normal", "⚔️", "보통", "평소대로", "오늘 할 일을 다 보여줘요"],
  ];
  modal(
    "📜 오늘의 모드",
    '<div class="eNotice">' +
      '<div class="eSay">' + catSprite(c, now === "rest" ? "sad" : "happy") +
      "<p><b>" + CATS[c].name + "</b>" + ASK[c] + "</p></div>" +
      '<div class="eModes">' +
      MODES.map(([m, icon, name, tag, desc]) =>
        btn(
          '<i>' + icon + "</i><b>" + name + "</b><em>" + tag + "</em><small>" + desc + "</small>",
          async () => {
            await setEnergy(m, p);
            dialog.close();
          },
          "eMode" + (now === m ? " on" : ""),
        ),
      ).join("") +
      "</div>" +
      '<p class="eFoot">오늘만 적용돼요 · 내일은 다시 보통 · 밤 10시~오전 8시는 고양이도 조용해요</p>' +
      "<details class=\"eMore\"><summary>🔔 기록 알림 설정</summary>" +
      "<p><small>켜면 저녁에 말풍선 끝에 한 줄로만 살짝 알려줘요.</small></p>" +
      choice("ledger", "가계부 기록 목표", [[0, "끄기"], [3, "주 3회"], [5, "주 5회"], [7, "매일"]]) +
      choice("diary", "단하 일기 목표", [[0, "끄기"], [3, "주 3회"], [7, "매일"]]) +
      "</details></div>",
  );
}

// 시간이 흐르거나 화면으로 돌아오면 다시 계산
setInterval(refreshMood, 60000);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") refreshMood();
});
