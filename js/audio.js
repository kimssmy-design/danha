import { modal, dialog, btn } from "./ui.js";
const track = new Audio();
track.loop = true;
track.preload = "none";
track.src = new URL("../audio/flowerbed_fields.ogg", import.meta.url).href;
const initial = localStorage.danhaSound === "no" ? 0 : 1;
const read = (key, volume) =>
  Math.max(
    0,
    Math.min(100, Number(localStorage[key] ?? initial * volume) || 0),
  );
let music = read("danhaMusic", 21),
  fx = read("danhaFX", 45),
  ctx,
  timer,
  active = false;
function playback() {
  track.volume = music / 100;
  if (!active || !music || document.hidden) {
    track.pause();
    return;
  }
  if (track.paused) track.play().catch(() => {});
}
function pause() {
  track.pause();
  clearTimeout(timer);
  ctx?.suspend().catch(() => {});
}
function resume() {
  if (document.hidden || !active) return;
  playback();
  if (fx) ctx?.resume().catch(() => {});
}
document.addEventListener("visibilitychange", () =>
  document.hidden ? pause() : resume(),
);
window.addEventListener("pagehide", pause);
window.addEventListener("pageshow", resume);
function unlock() {
  if (!fx || !window.AudioContext) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== "running") ctx.resume().catch(() => {});
  } catch {}
}
function note(hz, delay, duration, volume, type = "square", end = hz) {
  if (!ctx || !fx || document.hidden) return;
  const t = ctx.currentTime + delay,
    a = ctx.createOscillator(),
    g = ctx.createGain();
  a.type = type;
  a.frequency.setValueAtTime(hz, t);
  a.frequency.exponentialRampToValueAtTime(end, t + duration);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime((volume * fx) / 100, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  a.connect(g);
  g.connect(ctx.destination);
  a.start(t);
  a.stop(t + duration + 0.005);
}
function tap() {
  note(620, 0, 0.062, 0.115, "triangle", 920);
  note(1240, 0.012, 0.032, 0.017);
}
document.addEventListener(
  "click",
  (e) => {
    if (!e.isTrusted || !e.target.closest("button:enabled,summary,a[href]"))
      return;
    active = true;
    playback();
    unlock();
    clearTimeout(timer);
    if (fx) timer = setTimeout(tap, 20);
  },
  true,
);
export function sound() {
  clearTimeout(timer);
  unlock();
}
// 작물 뽑는 "뽁" 소리: 매번 음이 조금씩 달라요
export function pluck() {
  sound();
  const hz = [392, 440, 494, 523, 587][Math.floor(Math.random() * 5)];
  note(hz * 0.6, 0, 0.07, 0.13, "triangle", hz * 1.5);
  note(hz * 2, 0.06, 0.06, 0.03);
}
// 하루 정산: 한 줄 올라올 때마다 톡, 마지막에 딩동
export function tally(n) {
  sound();
  for (let i = 0; i < n; i++) note(440 + i * 45, 0.25 + i * 0.16, 0.06, 0.045, "triangle");
  if (n) [659, 880].forEach((hz, i) => note(hz, 0.35 + n * 0.16 + i * 0.1, 0.16, 0.05));
}
// 레벨 업 팡파르 (약 1.3초): 빰빰빰 빠밤— 하고 화음으로 끝나요
export function fanfare() {
  sound();
  [[392, 0, 0.1], [523, 0.12, 0.1], [659, 0.24, 0.1], [784, 0.36, 0.2], [659, 0.6, 0.1]].forEach(([hz, t, d]) => {
    note(hz, 0.12 + t, d, 0.06);
    note(hz / 2, 0.12 + t, d, 0.05, "triangle");
  });
  [523, 659, 784, 1047].forEach((hz) => note(hz, 0.84, 0.55, 0.035));
  note(262, 0.84, 0.55, 0.06, "triangle");
}
// extra: 소리 창 아래에 붙일 버튼(사용법 등)을 만드는 함수
let extra = null;
export function soundMenu(more) {
  if (more) extra = more;
  const row = (id, label, value) =>
    '<label style="display:block;margin:16px 0">' +
    label +
    " <output>" +
    value +
    '%</output><input style="width:100%;display:block;min-height:40px;accent-color:#658739" type="range" min="0" max="100" id="' +
    id +
    '" value="' +
    value +
    '"></label>';
  modal(
    "소리 설정",
    "<small>Flowerbed Fields · Zane Little Music</small>" +
      row("danhaMusic", "배경음악", music) +
      row("danhaFX", "효과음", fx) +
      btn(
        music || fx ? "전체 음소거" : "소리 켜기",
        () => {
          clearTimeout(timer);
          if (music || fx) {
            localStorage.danhaLast = JSON.stringify([music, fx]);
            music = fx = 0;
          } else [music, fx] = JSON.parse(localStorage.danhaLast || "[21,45]");
          save();
          tap();
          soundMenu();
        },
        "wide primary",
      ),
  );
  if (extra) document.querySelector("dialog .modalBody")?.insertAdjacentHTML("beforeend", extra());

  function save() {
    localStorage.danhaMusic = music;
    localStorage.danhaFX = fx;
    active = true;
    playback();
    unlock();
  }
  for (const input of dialog.querySelectorAll("input")) {
    input.oninput = () => {
      input.previousElementSibling.textContent = input.value + "%";
      if (input.id === "danhaFX") fx = +input.value;
      else music = +input.value;
      save();
      dialog.querySelector(".primary").textContent =
        music || fx ? "전체 음소거" : "소리 켜기";
    };
    if (input.id === "danhaFX") input.onchange = tap;
  }
}
