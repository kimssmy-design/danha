import { now } from "./mode.js";
import { today, rows, names } from "./game.js";
import { save, me } from "./store.js";
import { btn, line, form, emptyAction, esc } from "./ui.js";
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
export function diary(
  x = { type: "note", date: today(), owner: me, time: now(), coins: 3 },
) {
  form(
    "한 줄 일기",
    x,
    [
      ["date", "날짜", "date"],
      ["title", "오늘의 단하"],
      ["file", "사진 한 장 (선택)", "file", "", 'accept="image/*"'],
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
export function notes() {
  return (
    "<h3>성장 일기</h3>" +
    (rows("note")
      .sort((a, b) => b.date.localeCompare(a.date) || b.time - a.time)
      .map(
        (x) =>
          "<article>" +
          (x.image?.startsWith("data:image/jpeg;base64,")
            ? '<img loading="lazy" alt="일기 사진" src="' + esc(x.image) + '">'
            : "") +
          line(x.title, x.date + " · " + names[x.owner], () => diary(x)),
      )
      .join("") || emptyAction("단하의 하루를 남겨 보세요", "＋ 첫 일기 쓰기", () => diary()))
  );
}
