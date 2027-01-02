// ── 단하 어록 ──
// 기록: items 의 type "note" + quote: true { title: 한 말, memo: 그때 상황, date, tag, image } (사진 일기와 같은 자리에 쌓여요)
// 단하 생일은 가족 기록(family-rpg 의 birth)에만 저장해요. 공개된 코드에는 적지 않아요.
import { now } from "./mode.js";
import { today, rows } from "./game.js";
import { save, me, villageData, mutate } from "./store.js";
import { btn, form, esc, modal, dialog } from "./ui.js";
import { sprite, harvest, gain } from "./juice.js";
import { toast } from "./start.js";
import { photo } from "./photo.js";

export const TAGS = [["first", "🌟 처음"], ["art", "🎨 작품"], ["trip", "🚗 나들이"], ["family", "👪 가족"]];
export const tagField = (x) => ["tag", "태그 (안 골라도 돼요)", { chips: [["", "없음"], ...TAGS], cols: 3 }, x.tag || "", "advanced"];
const DAILY = 3, // 하루에 보상받는 어록 수 (기록은 몇 개든)
  XP = 10,
  COINS = 3,
  GEMS = 10;
// 기록한 날 (말한 날짜 date 는 옛날로 고칠 수 있어서, 보상과 발자국은 이 날로 세요)
export const madeOn = (x) => new Date((x.time || 0) + 32400000).toISOString().slice(0, 10);
export const quotes = () => rows("note").filter((x) => x.quote);
const rewardLeft = () =>
  Math.max(0, DAILY - quotes().filter((x) => x.owner === me && x.xp > 0 && madeOn(x) === today()).length);

// 그날 단하 나이: "3살 11개월"
export function ageAt(date) {
  const b = villageData().birth;
  if (!b || date < b) return "";
  const [y, m, d] = b.split("-").map(Number),
    [Y, M, D] = date.split("-").map(Number),
    n = (Y - y) * 12 + M - m - (D < d ? 1 : 0),
    yr = Math.floor(n / 12),
    mo = n % 12;
  return (yr ? yr + "살" : "") + (mo || !yr ? (yr ? " " : "") + mo + "개월" : "") + (M === m && D === d ? " 🎂" : "");
}

// 모은 개수 선물: 10 · 30 · 50, 그 뒤로는 50개마다
export const nextMile = (n) => (n < 10 ? 10 : n < 30 ? 30 : (Math.floor(n / 50) + 1) * 50);
async function miles() {
  const n = quotes().length;
  for (let m = 10; m <= n; m = nextMile(m)) {
    const id = "quote_" + m;
    if (rows("bonus").some((x) => x.id === id)) continue;
    const dup = await save({ id, type: "bonus", owner: me, xp: 0, coins: 0, gems: GEMS, date: today(), time: now() }, false, true);
    if (!dup) gain(sprite("star"), "단하 어록 " + m + "개!", "💎 +" + GEMS, true);
  }
}

// 한 칸 입력창
export function say(x = { type: "note", quote: true, date: today(), owner: me }) {
  const left = rewardLeft(),
    fresh = !x.id,
    birth = villageData().birth;
  form(
    fresh ? "💬 단하가 한 말" : "💬 어록 고치기",
    x,
    [
      ["title", "", "textarea", x.title || "", 'maxlength="300" rows="3" placeholder="들은 그대로 적어요. 키보드 🎤로 말해도 돼요" aria-label="단하가 한 말"'],
      ["date", "말한 날", "date", x.date, 'max="' + today() + '"'],
      ...(birth ? [] : [["birth", "단하 생일 (나이 표시용 · 한 번만)", "date", "", 'optional max="' + today() + '"']]),
      ["memo", "그때 상황", "text", x.memo || "", 'optional advanced maxlength="80" placeholder="예: 밥 먹다가"'],
      tagField(x),
      ["file", x.image ? "사진 바꾸기 (그대로 두려면 비워 두세요)" : "사진", "file", "", 'accept="image/*" advanced'],
    ],
    async ({ file, birth: b, ...v }) => {
      if (b) await mutate((g) => (g.birth = b));
      const image = file?.size ? await photo(file) : v.image || "";
      await save({ ...v, image, ...(fresh ? { time: now(), xp: left ? XP : 0, coins: left ? COINS : 0 } : {}) });
      if (!fresh) return;
      harvest(sprite("danha"));
      if (left) gain(sprite("danha"), "단하 어록", "+" + XP + " XP · " + COINS + "P");
      else toast("💬 단하 어록에 담았어요");
      await miles();
    },
    true,
    fresh && left ? "저장 · +" + XP + " XP" : "저장",
  );
  if (fresh) dialog.querySelector("textarea")?.focus();
}

// ── 여러 개 붙여넣기 (깜비 기록 옮기기) ──
// "💬 12/25(금) (그때 상황) 단하가 한 말" 처럼 날짜로 시작하는 줄마다 하나씩 나눠요.
const LINE = /^[^\d가-힣A-Za-z(]*(?:(\d{4})\s*[./년-]\s*)?(\d{1,2})\s*[./월-]\s*(\d{1,2})\s*일?\s*(?:\(\s*([일월화수목금토])(?:요일)?\s*\))?\s*[:.\-–]?\s*(.*)$/;
const pad = (n) => String(n).padStart(2, "0");
// 연도가 없으면: 오늘보다 뒤가 아니고 요일까지 맞는 가장 가까운 해
function guessDate(y, m, d, wd) {
  const ok = (Y) => {
    const s = Y + "-" + pad(m) + "-" + pad(d),
      t = new Date(s + "T00:00:00Z");
    return !isNaN(t) && t.toISOString().slice(0, 10) === s && s <= today() ? [s, "일월화수목금토"[t.getUTCDay()]] : null;
  };
  if (y) return ok(+y)?.[0];
  const Y = +today().slice(0, 4),
    list = [0, 1, 2, 3, 4].map((i) => ok(Y - i)).filter(Boolean);
  return (list.find((x) => x[1] === wd) || list[0])?.[0];
}
export function parse(text) {
  const out = [];
  let open = false;
  for (const raw of text.split(/\r?\n/)) {
    const s = raw.trim();
    if (!s) continue;
    const m = s.match(LINE),
      date = m && guessDate(m[1], +m[2], +m[3], m[4]);
    if (date) out.push({ date, title: m[5].trim() }), (open = true);
    else if (/^💬/u.test(s)) open = false; // 제목 줄
    else if (open) out.at(-1).title += "\n" + s; // 줄이 바뀐 긴 말
  }
  return out
    .map((x) => {
      // 맨 앞이나 맨 뒤 괄호는 "그때 상황"으로
      const a = x.title.match(/^\(([^()]+)\)\s*([^]+)$/) || [],
        b = x.title.match(/^([^]+?)\s*\(([^()]+)\)$/) || [];
      return a[2] ? { ...x, memo: a[1].trim(), title: a[2].trim() } : b[1] ? { ...x, title: b[1].trim(), memo: b[2].trim() } : x;
    })
    .filter((x) => x.title)
    .map((x) => ({ ...x, title: x.title.slice(0, 300) }));
}
export function paste(text = "") {
  modal(
    "📋 여러 개 붙여넣기",
    '<div class="qPaste"><p>깜비에 적어 둔 기록을 그대로 붙여 넣으세요. 날짜마다 하나씩 나눠 담아요.</p>' +
      '<textarea rows="8" aria-label="붙여 넣을 기록" placeholder="💬 12/25(금) 단하가 한 말">' + esc(text) + "</textarea>" +
      btn("나눠 보기", () => {
        const t = dialog.querySelector("textarea").value,
          all = parse(t),
          fresh = all.filter((x) => !quotes().some((q) => q.date === x.date && q.title === x.title));
        if (!all.length) throw Error("날짜로 시작하는 줄을 찾지 못했어요. 예: 12/25(금) 단하가 한 말");
        check(t, fresh, all.length - fresh.length);
      }, "primary wide") +
      "</div>",
  );
}
function check(text, list, dup) {
  modal(
    "📋 " + list.length + "개 찾았어요",
    '<div class="qPaste">' + (dup ? "<p>이미 담긴 " + dup + "개는 빼 뒀어요.</p>" : "") +
      '<div class="qList">' + list.map((x) => '<div class="qBub small">' + bubble(x) + "</div>").join("") + "</div>" +
      '<div class="rline">' + btn("‹ 고치기", () => paste(text)) +
      (list.length
        ? btn(list.length + "개 저장", async () => {
            const left = rewardLeft(),
              t = now();
            await Promise.all(
              list.map((x, i) =>
                save({ ...x, type: "note", quote: true, owner: me, image: "", time: t - i, xp: i < left ? XP : 0, coins: i < left ? COINS : 0 }),
              ),
            );
            dialog.close();
            const n = Math.min(left, list.length);
            gain(sprite("danha"), "단하 어록 " + list.length + "개", n ? "+" + n * XP + " XP · " + n * COINS + "P" : "✓");
            await miles();
          }, "primary")
        : "") +
      "</div></div>",
  );
}
export const shortDate = (d) => d.slice(2).replaceAll("-", ".");
export const bubble = (x, by = "") =>
  "<b>" + esc(x.title) + "</b><small>" + [shortDate(x.date), ageAt(x.date), x.memo && "(" + x.memo + ")", by].filter(Boolean).map(esc).join(" · ") + "</small>";
