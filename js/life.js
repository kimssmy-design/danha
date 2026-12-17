import { now } from "./mode.js";
import { today, rows, names } from "./game.js";
import { save, me } from "./store.js";
import { btn, line, form, emptyAction, esc, modal } from "./ui.js";
let shopping = 0;
export function food(x = { type: shopping ? "shop" : "food", checked: false }) {
  form(
    x.type === "food" ? "식재료" : "살 것",
    x,
    [
      ["title", "품목과 수량"],
      ...(x.type === "food" ? [["expiry", "유통기한", "date"]] : []),
    ],
    (v) => save(v),
  );
}
export function fridge(draw) {
  return (
    '<h2>냉장고 · 장보기</h2><div class="tabs">' +
    ["식재료", "살 것"]
      .map((s, i) =>
        btn(
          s,
          () => {
            shopping = i;
            draw();
          },
          shopping === i ? "on" : "",
        ),
      )
      .join("") +
    "</div>" +
    (rows(shopping ? "shop" : "food")
      .sort((a, b) =>
        shopping ? a.checked - b.checked : a.expiry.localeCompare(b.expiry),
      )
      .map((x) => {
        const n = (Date.parse(x.expiry) - Date.parse(today())) / 86400000;
        return shopping
          ? '<div class="row">' +
              btn(x.checked ? "✔" : "□", () =>
                save({ ...x, checked: !x.checked }),
              ) +
              line(
                x.title,
                x.checked ? "구매 완료" : "구매 전",
                () => food(x),
                x.checked ? "mint" : "",
              ) +
              "</div>"
          : line(
              x.title,
              x.expiry +
                " · " +
                (n < 0 ? -n + "일 지남" : n ? "D-" + n : "오늘까지"),
              () => food(x),
              n <= 2 ? "danger" : "",
            );
      })
      .join("") ||
      '<div class="pantry"><img src="art/basket.webp" alt=""><strong>' +
        (shopping ? "장보기 목록이 비었어요" : "냉장고가 비었어요") +
        "</strong>" +
        btn(
          shopping ? "＋ 살 것 적기" : "＋ 첫 식재료 등록",
          () => food(),
          "on",
        ) +
        "</div>")
  );
}
async function photo(file) {
  const img = await createImageBitmap(file),
    c = document.createElement("canvas"),
    scale = Math.min(1, 1000 / Math.max(img.width, img.height));
  c.width = img.width * scale;
  c.height = img.height * scale;
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  img.close();
  for (const q of [0.8, 0.6, 0.4, 0.25]) {
    const url = c.toDataURL("image/jpeg", q);
    if (url.length < 750000) return url;
  }
  throw Error("더 작은 사진을 골라주세요");
}
// 한 줄 일기: 사진 한 장 + 한 줄 (사진이 먼저)
export function diary(
  x = { type: "note", date: today(), owner: me, time: now(), coins: 3 },
) {
  form(
    x.id ? "일기 고치기" : "📷 오늘의 단하",
    x,
    [
      ["file", x.image ? "사진 바꾸기 (그대로 두려면 비워 두세요)" : "사진 한 장", "file", "", 'accept="image/*"'],
      ["title", "한 줄", "text", x.title || "", 'maxlength="60" placeholder="예: 처음으로 혼자 양말 신었어요"'],
      ["date", "날짜", "date"],
      ...(x.image ? [["clear", "기존 사진", ["유지", "제거"]]] : []),
    ],
    async ({ file, clear, ...v }) =>
      save({
        ...v,
        image: file.size
          ? await photo(file)
          : clear === "1"
            ? ""
            : v.image || "",
      }),
  );
}
const hasPhoto = (x) => x.image?.startsWith("data:image/jpeg;base64,");
const allNotes = () =>
  rows("note").sort((a, b) => b.date.localeCompare(a.date) || b.time - a.time);
// 크게 보기: 사진 + 한 줄 + 날짜 · 좌우로 넘기기
function viewNote(i) {
  const list = allNotes(),
    x = list[i];
  if (!x) return;
  const d = new Date(x.date + "T12:00:00Z");
  modal(
    x.date.slice(2).replaceAll("-", ".") + " (" + "일월화수목금토"[d.getUTCDay()] + ")",
    '<div class="nView">' +
      (hasPhoto(x) ? '<img alt="단하 사진" src="' + esc(x.image) + '">' : '<div class="nNoPic">📝</div>') +
      "<p>" + esc(x.title || "") + "</p>" +
      "<small>" + esc(names[x.owner] || "") + " 기록</small>" +
      '<div class="nNav">' +
      btn("◀ 이전", () => viewNote(i + 1), i + 1 < list.length ? "" : "off") +
      btn("✎ 고치기", () => diary(x)) +
      btn("다음 ▶", () => viewNote(i - 1), i > 0 ? "" : "off") +
      "</div></div>",
  );
}
// 성장 일기: 인스타그램처럼 사진 카드 격자 (최근 12장 = 3칸 × 4줄, 더 보기로 늘려요)
let shown = 12;
export function notes(draw) {
  const list = allNotes();
  if (!list.length)
    return "<h3>성장 일기</h3>" + emptyAction("오늘의 단하를 사진 한 장으로 남겨 보세요", "📷 첫 일기", () => diary());
  return (
    '<div class="nHead"><h3>성장 일기</h3><small>' + list.length + "장</small>" +
    "</div>" +
    '<div class="nGrid">' +
    list
      .slice(0, shown)
      .map((x, i) =>
        btn(
          (hasPhoto(x)
            ? '<img loading="lazy" alt="" src="' + esc(x.image) + '">'
            : '<span class="nText">' + esc(x.title || "") + "</span>") +
            '<i class="nDate">' + esc(x.date.slice(5).replace("-", ".")) + "</i>",
          () => viewNote(i),
          "nCard" + (hasPhoto(x) ? "" : " text"),
        ),
      )
      .join("") +
    "</div>" +
    (list.length > shown
      ? btn("더 보기 · " + (list.length - shown) + "장", () => {
          shown += 12;
          draw?.();
        }, "wide nMore")
      : "")
  );
}
