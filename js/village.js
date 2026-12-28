import { now } from "./mode.js";
import { btn, modal, dialog } from "./ui.js";
import { phase } from "./shift.js";
import { yardHTML, paintYard } from "./yard.js";
export function portrait(p, size) {
  return (
    '<i class="face face' +
    p +
    '" style="--size:' +
    size +
    'px" aria-hidden="true"></i>'
  );
}
const seasons = ["봄", "여름", "가을", "겨울"];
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

export function scene(tab, corner = "") {
  const label = [
    "단하네 퀘스트",
    "마을 달력",
    "우리 집 장부",
    "단하네 부엌",
    "단하의 하루",
  ][Math.max(0, tab)];
  return (
    // 제목 줄은 그림과 따로 둬서, 스크롤해도 위에 고정돼요
    '<div class="titleboard">' +
    label +
    corner +
    "</div>" +
    (tab > 0
      ? ""
      : // 배경·집·가족을 따로 겹쳐 그리는 마당 (js/yard.js)
        '<div class="landscape"><div class="garden" role="img" aria-label="선영, 단하, 현우와 검은 코숏, 뱅갈의 마당"><div class="yard">' +
        yardHTML(clock()[0]) +
        "</div>" +
        Array.from(
          { length: 16 },
          (_, i) => '<i style="--x:' + i * 6 + "%;--d:-" + i * 1.7 + 's"></i>',
        ).join("") +
        "</div></div>")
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
        // 시간대 색 막을 꺼서 시간 선택은 뺐어요 (계절만 고르기)
        "</div><p>" +
        btn("선택한 풍경 적용", () => apply(s * 4 + t), "primary") +
        "</p>" +
        btn("오늘 날짜에 맞추기", () => apply(-1)),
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
  // 현우 근무 중이면 근무복 그림으로 (art/spring_duty.webp · art/seasons_duty.webp)
  if (garden) {
    garden.className = "garden season" + s + " time" + t + (phase() === "duty" ? " duty" : "");
    const yard = garden.querySelector(".yard");
    if (yard) paintYard(yard, s);
  }
  if (b)
    b.textContent =
      (choice < 0 ? "자동 " : "") + seasons[s] + " ▾";
}
setInterval(render, 60000);
export { sound } from "./audio.js";
