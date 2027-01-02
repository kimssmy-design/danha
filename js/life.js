import { now } from "./mode.js";
import { today, rows, names } from "./game.js";
import { save, me, saveNote, photoOf, hasBig } from "./store.js";
import { btn, line, form, emptyAction, esc, modal } from "./ui.js";
import { pair } from "./photo.js";
import { say, paste, bubble, tagField, TAGS, ageAt, nextMile, shortDate } from "./quotes.js";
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
      tagField(x),
      ...(x.image ? [["clear", "기존 사진", ["유지", "제거"]]] : []),
    ],
    async ({ file, clear, ...v }) =>
      saveNote(v, file.size ? await pair(file) : clear === "1" ? null : undefined),
  );
}
const hasPhoto = (x) => x.image?.startsWith("data:image/jpeg;base64,");
const allNotes = () =>
  rows("note").sort((a, b) => b.date.localeCompare(a.date) || b.time - a.time);
// 크게 보기: 사진 + 한 줄 + 날짜 · 지금 보던 목록 안에서 좌우로 넘기기
function viewNote(ids, i) {
  const x = rows("note").find((n) => n.id === ids[i]);
  if (!x) return;
  const d = new Date(x.date + "T12:00:00Z"),
    label = TAGS.find((t) => t[0] === x.tag)?.[1];
  modal(
    shortDate(x.date) + " (" + "일월화수목금토"[d.getUTCDay()] + ")",
    '<div class="nView">' +
      (hasPhoto(x) ? '<img alt="단하 사진" src="' + esc(x.image) + '">' : x.quote ? "" : '<div class="nNoPic">📝</div>') +
      (x.quote ? '<div class="qBub big"><i class="qFace" aria-hidden="true"></i><b>' + esc(x.title) + "</b>" + (x.memo ? "<small>(" + esc(x.memo) + ")</small>" : "") + "</div>" : "<p>" + esc(x.title || "") + "</p>") +
      "<small>" + [ageAt(x.date), label, (names[x.owner] || "") + " 기록"].filter(Boolean).map(esc).join(" · ") + "</small>" +
      '<div class="nNav">' +
      btn("◀ 이전", () => viewNote(ids, i + 1), i + 1 < ids.length ? "" : "off") +
      btn("✎ 고치기", () => (x.quote ? say(x) : diary(x))) +
      btn("다음 ▶", () => viewNote(ids, i - 1), i > 0 ? "" : "off") +
      "</div></div>",
  );
  // 작은 사진을 먼저 보여주고, 큰 사진이 오면 바꿔요 (인터넷이 끊기면 작은 사진 그대로)
  const img = document.querySelector(".nView img");
  if (img && hasBig(x)) {
    img.classList.add("wait");
    photoOf(x)
      .then((src) => (img.src = src))
      .catch(() => {})
      .finally(() => img.classList.remove("wait"));
  }
}
// 성장 일기: 사진 카드와 말풍선 카드가 섞인 격자 (최근 12장 = 3칸 × 4줄, 더 보기로 늘려요)
// 위의 버튼 네 개로 골라 봐요: 전체 · 어록 · 태그 · 달
let shown = 12,
  view = "all",
  tagSel = TAGS[0][0],
  month = "";
export function notes(draw) {
  const all = allNotes(),
    qs = all.filter((x) => x.quote);
  if (!all.length)
    return (
      "<h3>성장 일기</h3>" +
      emptyAction("오늘의 단하를 사진이나 한마디로 남겨 보세요", "📷 첫 일기", () => diary()) +
      btn("📋 적어 둔 어록 붙여넣기", () => paste(), "wide nMore")
    );
  const go = (v) => () => {
    view = v;
    shown = 12;
    draw?.();
  };
  // 기록이 있는 달만 넘겨 봐요
  const months = [...new Set(all.map((x) => x.date.slice(0, 7)))];
  if (!months.includes(month)) month = months[0];
  const mi = months.indexOf(month),
    list = view === "quote" ? qs : view === "tag" ? all.filter((x) => x.tag === tagSel) : view === "month" ? all.filter((x) => x.date.startsWith(month)) : all,
    ids = list.map((x) => x.id),
    mile = nextMile(qs.length);
  const sub =
    view === "tag"
      ? '<div class="nTabs sub">' + TAGS.map(([k, l]) => btn(l, () => ((tagSel = k), go("tag")()), k === tagSel ? "on" : "")).join("") + "</div>"
      : view === "month"
        ? '<div class="nMonth">' +
          btn("◀", () => ((month = months[mi + 1]), go("month")()), mi + 1 < months.length ? "" : "off") +
          "<b>" + month.slice(0, 4) + "년 " + +month.slice(5) + "월 <small>" + list.length + "개</small></b>" +
          btn("▶", () => ((month = months[mi - 1]), go("month")()), mi > 0 ? "" : "off") +
          "</div>"
        : view === "quote"
          ? '<div class="qMile"><span><b>모은 말 ' + qs.length + "개</b><em>" + mile + '개 되면 💎 10</em></span><div><i style="width:' + Math.round((100 * qs.length) / mile) + '%"></i></div></div>'
          : "";
  const cards = list.slice(0, shown);
  return (
    '<div class="nHead"><h3>성장 일기</h3><small>사진 ' + (all.length - qs.length) + " · 어록 " + qs.length + "</small></div>" +
    '<div class="nTabs">' +
    [["all", "전체"], ["quote", "💬 어록"], ["tag", "🌟 태그"], ["month", "📅 달"]].map(([k, l]) => btn(l, go(k), view === k ? "on" : "")).join("") +
    "</div>" +
    sub +
    (view === "quote"
      ? '<div class="qList">' +
        cards.map((x, i) => btn('<i class="qFace" aria-hidden="true"></i>' + bubble(x, x.owner === 1 ? names[1] + " 기록" : ""), () => viewNote(ids, i), "qBub")).join("") +
        "</div>"
      : '<div class="nGrid">' +
        cards
          .map((x, i) =>
            btn(
              (hasPhoto(x) ? '<img loading="lazy" alt="" src="' + esc(x.image) + '">' : '<span class="nText">' + esc(x.title || "") + "</span>") +
                '<i class="nDate">' + esc(x.date.slice(5).replace("-", ".")) + "</i>",
              () => viewNote(ids, i),
              "nCard" + (hasPhoto(x) ? "" : " text") + (x.quote ? " quote" : ""),
            ),
          )
          .join("") +
        "</div>") +
    (list.length ? "" : '<p class="rgEmpty">' + (view === "quote" ? "단하가 한 말을 💬 한 말로 남겨 보세요" : "아직 여기에 담긴 기록이 없어요") + "</p>") +
    (list.length > shown
      ? btn("더 보기 · " + (list.length - shown) + "개", () => {
          shown += 12;
          draw?.();
        }, "wide nMore")
      : "") +
    (view === "quote" ? btn("📋 여러 개 붙여넣기", () => paste(), "wide nMore") : "")
  );
}
