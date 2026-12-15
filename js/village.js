import { now } from "./mode.js";
import { btn, modal, dialog } from "./ui.js";
export function portrait(p, size) {
  return (
    '<i class="face face' +
    p +
    '" style="--size:' +
    size +
    'px" aria-hidden="true"></i>'
  );
}
const seasons = ["봄", "여름", "가을", "겨울"],
  times = ["아침", "낮", "노을", "밤"];
let choice = Number(localStorage.getItem("landChoice") ?? -1);
function clock() {
  const date = new Date(now() + 32400000),
    h = date.getUTCHours();
  return choice < 0
    ? [
        Math.floor(((date.getUTCMonth() + 10) % 12) / 3),
        h < 5 || h >= 20 ? 3 : h < 9 ? 0 : h < 17 ? 1 : 2,
      ]
    : [Math.floor(choice / 4), choice % 4];
}

export function scene(tab) {
  const label = [
    "단하네 퀘스트",
    "마을 달력",
    "우리 집 장부",
    "단하네 부엌",
    "단하의 하루",
  ][Math.max(0, tab)];
  return (
    '<div class="landscape"><div class="titleboard">' +
    label +
    "</div>" +
    (tab > 0
      ? ""
      : '<div class="garden" role="img" aria-label="선영, 단하, 현우와 검은 코숏, 뱅갈의 마당"><div class="panorama"></div>' +
        Array.from(
          { length: 16 },
          (_, i) => '<i style="--x:' + i * 6 + "%;--d:-" + i * 1.7 + 's"></i>',
        ).join("") +
        "</div>") +
    "</div>"
  );
}
function weatherMenu() {
  let [s, t] = clock();
  function show() {
    modal(
      "마당 꾸미기",
      '<h3>계절</h3><div class="options">' +
        seasons
          .map((x, i) =>
            btn(
              x,
              () => {
                s = i;
                show();
              },
              s === i ? "on" : "",
            ),
          )
          .join("") +
        '</div><h3>시간</h3><div class="options">' +
        times
          .map((x, i) =>
            btn(
              x,
              () => {
                t = i;
                show();
              },
              i === t ? "on" : "",
            ),
          )
          .join("") +
        "</div><p>" +
        btn("선택한 풍경 적용", () => apply(s * 4 + t), "primary") +
        "</p>" +
        btn("한국 시간에 맞추기", () => apply(-1)),
    );
  }
  function apply(v) {
    choice = v;
    localStorage.landChoice = String(v);
    dialog.close();
    render();
  }
  show();
}
export function mount() {
  const bar = document.querySelector(".tools");
  if (bar && document.querySelector(".garden")) {
    const b = document.createElement("button");
    b.className = "weather";
    b.onclick = weatherMenu;
    bar.append(b);
  }
  render();
}
function render() {
  const [s, t] = clock(),
    garden = document.querySelector(".garden"),
    b = document.querySelector(".weather");
  if (garden) garden.className = "garden season" + s + " time" + t;
  if (b)
    b.textContent =
      (choice < 0 ? "자동 " : "") + seasons[s] + " " + times[t] + " ▾";
}
setInterval(render, 60000);
let audio;
export function sound() {
  if (localStorage.danhaSound !== "yes" || !window.AudioContext) return;
  audio ??= new AudioContext();
  audio.resume().catch(() => {});
}
export function reward(level) {
  if (!audio || localStorage.danhaSound !== "yes") return;
  (level ? [523, 659, 784, 1047] : [659, 880]).forEach((n, i) => {
    const a = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime + i * 0.09;
    a.type = "square";
    a.frequency.value = n;
    g.gain.setValueAtTime(0.035, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    a.connect(g);
    g.connect(audio.destination);
    a.start(t);
    a.stop(t + 0.16);
  });
}
