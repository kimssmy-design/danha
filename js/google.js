// 구글 집안일 달력 연동
// 앱 → GAS 서버(선영 계정) → 구글 캘린더 순서로 일정을 주고받아요.
// 일정은 앱에 따로 저장하지 않고, 열 때마다 구글 원본을 불러와요.
import { call, configured } from "./calendar-session.js";
import { me, save, data } from "./store.js";
import { btn, modal, dialog, form, esc } from "./ui.js";
import { today, shift } from "./game.js";
import { testing, now } from "./mode.js";

// 앱이 다루는 달력 두 개 (실제 달력 ID는 GAS 서버만 알아요)
// who: 달력 점 색깔 번호 (2 = 가족색, 4 = 공휴일색)
const HOME = { key: "home", name: "집안일 달력", who: 2, write: true };
const HOLIDAY = { key: "holiday", name: "대한민국 공휴일", who: 4, write: false };

let records = [], // 불러온 구글 일정
  status = "", // 달력 위에 보여줄 상태 문구
  serial = 0, // 가장 최근 요청 번호 (늦게 도착한 옛 응답은 버림)
  month, // 지금 보고 있는 달 (YYYY-MM)
  redraw = () => {},
  showing = false, // 지금 화면이 달력 탭인지
  loaded = false; // 한 번이라도 불러오기에 성공했는지

// 화면을 새로 그릴 때마다 호출돼요. 달력 탭이면 toolbar()가 showing을 다시 켜요.
export function prepare(draw) {
  redraw = draw;
  showing = false;
}
export function visible() {
  return records;
}
// 일정을 추가할 수 있는 구글 달력 목록
export function writable() {
  return configured && loaded ? [HOME] : [];
}

// 구글 시간(UTC 등) → 한국 시간 "YYYY-MM-DDTHH:MM"
const kst = (x) =>
  new Date(Date.parse(x) + 32400000).toISOString().slice(0, 16);
const midnight = (d) => d + "T00:00:00+09:00";

// 구글 일정 하나 → 달력 화면용 모양
function shape(c, raw) {
  if (!raw.start) return null;
  const start = raw.start.date || kst(raw.start.dateTime),
    end = raw.end?.date || kst(raw.end.dateTime);
  return {
    c,
    raw,
    title: raw.summary || "제목 없음",
    date: start.slice(0, 10),
    clock: start.slice(11),
    // 끝나는 날(그날은 포함 안 됨). 밤 12시를 넘기는 일정은 다음 날까지 표시
    until:
      end.length === 10 || end.endsWith("T00:00")
        ? end.slice(0, 10)
        : shift(end.slice(0, 10), 1),
    who: c.who,
  };
}

export async function sync(m = month) {
  month = m || today().slice(0, 7);
  if (!configured) return;
  const id = ++serial;
  status = "불러오는 중…";
  if (showing) redraw();
  // "다가오는 일정"용 오늘부터 90일 + 지금 보고 있는 달
  const first = month + "-01",
    last = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 1))
      .toISOString()
      .slice(0, 10);
  const ranges = [[today(), shift(today(), 90)]];
  if (first < today() || last > ranges[0][1]) ranges.push([first, last]);
  try {
    const r = await call("list", {
      ranges: ranges.map(([a, b]) => [midnight(a), midnight(b)]),
    });
    if (id !== serial) return;
    records = [
      ...r.home.map((x) => shape(HOME, x)),
      ...r.holiday.map((x) => shape(HOLIDAY, x)),
    ].filter(Boolean);
    loaded = true;
    status =
      (r.holidayFailed ? "공휴일은 못 불러왔어요 · " : "") +
      "동기화 완료 · " +
      new Date().toLocaleTimeString("ko-KR", {
        hour: "2-digit",
        minute: "2-digit",
      });
  } catch (e) {
    if (id !== serial) return;
    status = "불러오기 실패 · " + e.message;
  }
  if (showing) redraw();
}

export function toolbar(m) {
  month = m;
  showing = true;
  if (testing)
    return "<small>체험판은 연습 일정만 저장해요. 구글 집안일 달력은 가족 공유 모드에서 보여요.</small>";
  if (!configured)
    return "<small>구글 집안일 달력은 가족 공유 모드에서 보여요.</small>";
  // 처음 달력 탭을 열었을 때 자동으로 한 번 불러오기
  if (!loaded && !status) queueMicrotask(() => sync(m));
  return (
    '<section class="googlebar">' +
    btn("새로고침", () => sync()) +
    '<small title="' +
    esc(status) +
    '">' +
    esc(status) +
    "</small></section>"
  );
}

// 구글 일정 추가·수정 창 (x가 있으면 수정)
export function googleForm(c, d, x) {
  const raw = x?.raw;
  const quest = raw?.extendedProperties?.private?.danhaQuest;
  const fields = [
    ["title", "일정", "text", x?.title || ""],
    ["date", "시작일", "date", d],
    ["clock", "시각 · 비우면 종일", "time", x?.clock || "", "optional"],
    [
      "duration",
      "소요 시간(분) · 종일은 하루",
      "number",
      x?.clock
        ? Math.max(
            1,
            Math.round(
              (Date.parse(raw.end.dateTime) - Date.parse(raw.start.dateTime)) /
                60000,
            ),
          )
        : 60,
      'min="1"',
    ],
    [
      "quest",
      "퀘스트로 쓰기",
      ["사용 안 함", "진행 중", "완료"],
      quest || "0",
    ],
  ];
  if (!raw) fields.push(["repeat", "반복", ["한 번", "매주", "매년"]]);
  form(
    c.name + (raw?.recurringEventId ? " · 이번 회차만" : ""),
    {},
    fields,
    async (v) => {
      const timed = v.clock !== "",
        start = v.date + "T" + v.clock + ":00+09:00";
      if (v.quest === "2" && v.date > today())
        throw Error("미래 일정은 완료할 수 없어요");
      const body = {
        summary: v.title,
        start: timed ? { dateTime: start } : { date: v.date },
        end: timed
          ? {
              dateTime: new Date(
                Date.parse(start) + v.duration * 60000,
              ).toISOString(),
            }
          : { date: shift(v.date, 1) },
        extendedProperties: { private: { danhaQuest: v.quest } },
      };
      if (+v.repeat > 0)
        body.recurrence = [
          "RRULE:FREQ=" + (v.repeat === "1" ? "WEEKLY" : "YEARLY"),
        ];
      const { event } = await call("save", {
        id: raw?.id,
        etag: raw?.etag,
        body,
      });
      // 완료로 저장하면 보상 XP (같은 일정은 한 번만)
      if (v.quest === "2" && event?.id) {
        try {
          await credit(event);
        } catch {
          alert(
            "일정은 저장됐지만 보상 적립에 실패했어요. 완료 상태로 다시 저장해 주세요.",
          );
        }
      }
      await sync();
    },
    false,
  );
  if (raw)
    dialog.querySelector(".modalBody").insertAdjacentHTML(
      "beforeend",
      btn(
        "구글 달력에서 이 일정 삭제",
        async () => {
          if (!confirm("구글 달력 원본에서도 이 일정 한 건을 삭제할까요?"))
            return;
          await call("remove", { id: raw.id, etag: raw.etag });
          dialog.close();
          await sync();
        },
        "danger",
      ),
    );
}

// 일정을 눌렀을 때 보여주는 창
export function details(x) {
  const { raw, c } = x;
  // 앱에서 고쳐도 안전한 일정만 수정 허용 (초대된 일정, 여러 날 종일 일정 등은 제외)
  const editable =
    c.write &&
    !raw.locked &&
    !raw.attendees?.length &&
    (!raw.eventType || raw.eventType === "default") &&
    (!raw.start.date || shift(raw.start.date, 1) === raw.end.date);
  modal(
    c.name,
    "<p>" +
      esc(x.title) +
      "</p><p>" +
      esc(
        x.date +
          " " +
          x.clock +
          " ~ " +
          (raw.end.date
            ? shift(raw.end.date, -1)
            : kst(raw.end.dateTime).replace("T", " ")),
      ) +
      "</p>" +
      (editable
        ? btn("수정 · 삭제", () => googleForm(c, x.date, x), "primary")
        : "<p>읽기 전용 · 변경은 구글 캘린더에서 해주세요.</p>"),
  );
}

export function label(x) {
  const q = x.raw.extendedProperties?.private?.danhaQuest;
  return (
    x.c.name +
    (x.raw.recurringEventId ? " · 반복" : "") +
    (q === "1" ? " · □ 퀘스트" : q === "2" ? " · ✓ 완료" : "")
  );
}

async function credit(event) {
  const owner = me;
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify([owner, HOME.key, event.id])),
  );
  if (owner !== me) return;
  const id =
    "gquest_" +
    Array.from(new Uint8Array(bytes), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  if (data.some((x) => x.c === "items" && x.id === id)) return;
  await save(
    {
      id,
      type: "bonus",
      owner,
      time: now(),
      date: today(),
      xp: 10,
      gems: 0,
      coins: 0,
    },
    false,
    true,
  );
}

// 다른 앱에 갔다가 돌아오면, 달력 탭을 보고 있을 때만 새로 불러오기
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && showing && loaded && !dialog.open) sync();
});
