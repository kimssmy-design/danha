import {
  supported,
  configured,
  returned,
  begin,
  resume,
  forget,
  remember,
  restore,
  drop,
} from "./calendar-session.js";
// expired: 서버에 저장된 자동 연결 열쇠가 만료돼서 "다시 승인"이 필요한 상태
// showing: 지금 화면이 달력 탭인지 (달력 탭일 때만 구글에서 일정을 다시 불러옴)
let expired = false,
  showing = false;
let automatic = false,
  renewing = null,
  renewAt,
  started = false;
function holidaySource() {
  return {
    slot: 3,
    id: lists.find((c) => c.id.includes("south_korea#holiday@"))?.id || holiday,
    write: false,
  };
}
async function refreshSaved() {
  if (renewing) return renewing;
  const owner = me,
    attempt = serial;
  renewing = (async () => {
    try {
      const r = await resume();
      if (!r || owner !== me || attempt !== serial) return;
      automatic = true;
      expired = false;
      token = r.access_token;
      expires = Date.now() + r.expires_in * 1000 - 60000;
      clearTimeout(renewAt);
      renewAt = setTimeout(
        () => {
          if (!document.hidden) refreshSaved();
        },
        Math.max(1000, expires - Date.now()),
      );
      if (!lists.length) {
        const snapshot = await pages("users/me/calendarList", {
          fields: "nextPageToken,items(id,summary,summaryOverride,accessRole)",
        });
        if (!automatic || owner !== me) return;
        lists = snapshot;
        const selected = await restore(lists, me);
        if (!automatic || owner !== me) return;
        if (selected.length) active = [...selected, holidaySource()];
        else if (!dialog.open) settings();
      }
      status = "자동 연결됨";
      // 다른 탭에 있으면 토큰만 받아 두고, 달력 탭을 열 때 불러와요
      if (!showing) return;
      if (active.length) await sync(month || today().slice(0, 7));
      else redraw();
    } catch (e) {
      if (owner !== me || attempt !== serial) return;
      reset();
      expired = e.code === "reconnect";
      status =
        "자동 연결 실패 · " +
        (e.message === "Failed to fetch"
          ? "서버 배포를 확인하세요"
          : e.message);
      redraw();
    } finally {
      renewing = null;
    }
  })();
  return renewing;
}
import { me, save, data } from "./store.js";
import { btn, modal, dialog, form, esc } from "./ui.js";
import { today, shift } from "./game.js";
import { testing, now } from "./mode.js";
const client_id =
  "339411103005-ovb6p49ggir9ru3ls8upf8eb5n7k6ttu.apps.googleusercontent.com";
const scope = ["calendar.calendarlist.readonly", "calendar.events"]
  .map((x) => "https://www.googleapis.com/auth/" + x)
  .join(" ");
const api = "https://www.googleapis.com/calendar/v3/";
const holiday = "ko.south_korea#holiday@group.v.calendar.google.com";
const source = ["선영개인", "우리가족", "학교일정", "대한민국 공휴일"];
let identity,
  token = "",
  expires,
  lists = [],
  active = [],
  records = [],
  status = "",
  serial = 0,
  month,
  redraw;
export function reset() {
  clearTimeout(renewAt);
  automatic = false;
  expired = false;
  serial++;
  token = "";
  records = [];
  lists = [];
  active = [];
  status = "";
  identity = me;
}
export function prepare(draw) {
  redraw = draw;
  // 화면을 새로 그릴 때마다 일단 false, 달력 탭이면 toolbar()가 true로 바꿔요
  showing = false;
  if (identity !== me) {
    reset();
    if (dialog.open) dialog.close();
  }
  if (supported && configured && !started) {
    started = true;
    queueMicrotask(refreshSaved);
  }
  if (token && Date.now() >= expires && !automatic) {
    reset();
    status = "인증 만료 · 다시 연결해 주세요";
  }
}
function check() {
  if (!token || identity !== me || Date.now() >= expires)
    throw Error("Google을 다시 연결해 주세요");
}
async function request(path, method = "GET", body, etag) {
  check();
  const current = token;
  const r = await fetch(api + path, {
    method,
    headers: {
      Authorization: "Bearer " + token,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(etag ? { "If-Match": etag } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!token || (token !== current && !automatic) || identity !== me)
    throw Error("사용자가 변경됐습니다");
  if (r.status === 401 && token === current) {
    if (automatic) drop();
    reset();
    redraw();
    throw Error("인증이 만료되었습니다. 다시 연결해 주세요");
  }
  if (!r.ok)
    throw Error(
      r.status === 412
        ? "다른 곳에서 변경된 일정입니다. 새로고침해 주세요"
        : "Google " + r.status + " · 캘린더 권한과 API 설정을 확인해 주세요",
    );
  return r.status === 204 ? {} : r.json();
}
async function pages(path, params = {}) {
  const out = [];
  let next;
  do {
    const result = await request(
      path +
        "?" +
        new URLSearchParams({
          ...params,
          ...(next ? { pageToken: next } : {}),
        }),
    );
    out.push(...(result.items || []));
    next = result.nextPageToken;
  } while (next);
  return out;
}
const path = (c) => "calendars/" + encodeURIComponent(c.id) + "/events";
const kst = (x) =>
  new Date(Date.parse(x) + 32400000).toISOString().slice(0, 16);
const midnight = (d) => d + "T00:00:00+09:00";
export function visible() {
  return records;
}
export function writable() {
  return active.filter((c) => c.write);
}
export async function sync(m = month) {
  month = m;
  if (automatic && Date.now() >= expires) return renewing || refreshSaved();
  if (!token || !active.length) return;
  const id = ++serial;
  status = "동기화 중…";
  redraw();
  const first = m + "-01",
    last = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 1))
      .toISOString()
      .slice(0, 10);
  // "다가오는 일정"용으로 오늘부터 90일 + 지금 보고 있는 달만 불러와요
  const ranges = [[today(), shift(today(), 90)]];
  if (first < today() || last > ranges[0][1]) ranges.push([first, last]);
  const failed = [];
  const result = await Promise.all(
    active.map(async (c) => {
      try {
        const map = new Map();
        for (const [a, b] of ranges) {
          const items = await pages(path(c), {
            timeMin: midnight(a),
            timeMax: midnight(b),
            timeZone: "Asia/Seoul",
            singleEvents: true,
            maxResults: 1000,
            fields:
              "nextPageToken,items(id,etag,status,summary,start,end,recurringEventId,eventType,extendedProperties,attendees,locked)",
          });
          for (const raw of items) {
            if (raw.status === "cancelled" || !raw.start) continue;
            const start = raw.start.date || kst(raw.start.dateTime),
              end = raw.end?.date || kst(raw.end.dateTime);
            map.set(raw.id, {
              c,
              raw,
              title: raw.summary || "제목 없음",
              date: start.slice(0, 10),
              clock: start.slice(11),
              until:
                end.length === 10 || end.endsWith("T00:00")
                  ? end.slice(0, 10)
                  : shift(end.slice(0, 10), 1),
              who: [0, 2, 3, 4][c.slot],
            });
          }
        }
        return [...map.values()];
      } catch {
        failed.push(source[c.slot]);
        return [];
      }
    }),
  );
  if (id !== serial) return;
  records = result.flat();
  status = failed.length
    ? "불러오기 실패 · " + failed.join(", ")
    : "동기화 완료 · " +
      new Date().toLocaleTimeString("ko-KR", {
        hour: "2-digit",
        minute: "2-digit",
      });
  redraw();
}
function settings() {
  const slots = me === 0 ? [0, 1, 2] : [1];
  const choices = lists.filter(
    (c) =>
      ["reader", "writer", "owner"].includes(c.accessRole) &&
      !c.id.includes("#holiday@"),
  );
  form(
    "표시할 Google 캘린더",
    {},
    slots.map((i) => {
      const match = choices.filter((c) =>
        [c.summary, c.summaryOverride].some(
          (name) => name === source[i] || (i === 1 && name === "우리가족 일정"),
        ),
      );
      return [
        "c" + i,
        source[i],
        [
          ["-", "선택 안 함"],
          ...choices.map((c, j) => [
            String(j),
            (c.summaryOverride || c.summary) +
              (c.accessRole === "reader" ? " (읽기 전용)" : ""),
          ]),
        ],
        String(
          choices.findIndex(
            (c) =>
              c.id === active.find((a) => a.slot === i)?.id ||
              (active.length === 0 && match.length === 1 && match[0] === c),
          ),
        ).replace("-1", "-"),
      ];
    }),
    async (v) => {
      const next = [];
      for (const slot of slots) {
        const c = choices[+v["c" + slot]];
        if (!c) continue;
        if (next.some((a) => a.id === c.id))
          throw Error("같은 달력은 한 번만 선택하세요");
        next.push({
          id: c.id,
          slot,
          write: ["owner", "writer"].includes(c.accessRole),
        });
      }
      if (!next.length) throw Error("표시할 캘린더를 하나 이상 선택하세요");
      next.push({
        slot: 3,
        id:
          lists.find((c) => c.id.includes("south_korea#holiday@"))?.id ||
          holiday,
        write: false,
      });
      if (automatic) await remember(next);
      active = next;
      records = [];
      await sync();
    },
    false,
  );
}
function connect() {
  if (!window.google?.accounts?.oauth2)
    throw Error(
      "Google 인증 도구를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요",
    );
  const user = me,
    attempt = ++serial;
  const client = google.accounts.oauth2.initTokenClient({
    client_id,
    scope,
    include_granted_scopes: false,
    error_callback: () => alert("연결이 취소됐거나 팝업이 차단됐습니다"),
    callback: async (r) => {
      if (attempt !== serial || me !== user) return;
      if (r.error || !r.access_token)
        return alert("Google 권한을 확인해 주세요");
      token = r.access_token;
      expires = Date.now() + Number(r.expires_in) * 1000 - 30000;
      const key = token;
      setTimeout(
        () => {
          if (token === key) {
            reset();
            dialog.close();
            redraw();
          }
        },
        Math.max(0, expires - Date.now()),
      );
      try {
        lists = await pages("users/me/calendarList", {
          fields: "nextPageToken,items(id,summary,summaryOverride,accessRole)",
        });
        if (token === key) {
          redraw();
          settings();
        }
      } catch (e) {
        if (token === key) {
          reset();
          redraw();
        }
        alert(e.message);
      }
    },
  });
  client.requestAccessToken({ prompt: "select_account" });
}
export function toolbar(m) {
  month = m;
  showing = true;
  if (testing)
    return "<small>체험판은 연습 일정만 저장해요. Google 연결은 배포한 앱에서 이용하세요.</small>";
  return (
    '<section class="googlebar">' +
    (token
      ? btn("달력 선택", settings) +
        btn("새로고침", () => sync()) +
        btn(automatic ? "자동 연결 해제" : "연결 종료", async () => {
          if (automatic) {
            if (!confirm("이 기기의 자동 연결을 해제할까요?")) return;
            await forget();
          }
          reset();
          redraw();
        })
      : btn(
          "Google 캘린더 연결",
          () =>
            modal(
              "Google 연결",
              "<p>본인 계정을 선택하세요. Google 권한은 계정의 여러 달력에 적용됩니다. 앱에서는 선택한 달력과 한국 공휴일만 읽습니다. 일정은 Google에 직접 저장합니다.</p>" +
                (supported && configured
                  ? btn(
                      "자동 연결 시작",
                      async () => {
                        await begin(client_id, scope);
                      },
                      "primary wide",
                    ) + "<p>이 기기에서 다음부터 자동으로 연결해요.</p>"
                  : supported
                    ? "<p>자동 연결은 calendar-gas.js에 GAS 웹 앱 주소를 넣으면 사용할 수 있어요.</p>"
                    : "") +
                btn(
                  supported ? "이번만 연결" : "계정 선택",
                  () => {
                    dialog.close();
                    connect();
                  },
                  "primary",
                ),
            ),
          "primary",
        )) +
    (supported && configured && !token && expired
      ? btn(
          "자동 연결 다시 승인",
          () => begin(client_id, scope),
          "primary",
        )
      : supported && configured && !token && status.startsWith("자동 연결 실패")
        ? btn("다시 시도", refreshSaved)
        : "") +
    "<small>" +
    esc(status) +
    "</small></section>"
  );
}
export function googleForm(c, d, x) {
  const raw = x?.raw,
    key = token;
  const dest = path(c) + (raw ? "/" + encodeURIComponent(raw.id) : "");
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
      "내 일정 퀘스트",
      ["사용 안 함", "진행 중", "완료"],
      quest || "0",
    ],
  ];
  if (!raw) fields.push(["repeat", "반복", ["한 번", "매주", "매년"]]);
  form(
    source[c.slot] + (raw?.recurringEventId ? " · 이번 회차만" : ""),
    {},
    fields,
    async (v) => {
      if (key !== token) throw Error("다시 연결해 주세요");
      const timed = v.clock !== "",
        start = v.date + "T" + v.clock + ":00+09:00";
      if (v.quest === "2" && v.date > today())
        throw Error("미래 일정은 완료할 수 없어요");
      const body = {
        summary: v.title,
        start: timed
          ? { dateTime: start, timeZone: "Asia/Seoul" }
          : { date: v.date },
        end: timed
          ? {
              dateTime: new Date(
                Date.parse(start) + v.duration * 60000,
              ).toISOString(),
              timeZone: "Asia/Seoul",
            }
          : { date: shift(v.date, 1) },
        extendedProperties: {
          private: { ...raw?.extendedProperties?.private, danhaQuest: v.quest },
        },
      };
      if (+v.repeat > 0)
        body.recurrence = [
          "RRULE:FREQ=" + (v.repeat === "1" ? "WEEKLY" : "YEARLY"),
        ];
      const saved = await request(
        dest,
        raw ? "PATCH" : "POST",
        body,
        raw?.etag,
      );
      if (v.quest === "2" && saved.id && v.date <= today()) {
        try {
          await credit(c, saved);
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
        "Google에서 이 일정 삭제",
        async () => {
          if (
            key !== token ||
            !confirm("Google 원본에서도 이 일정 한 건을 삭제할까요?")
          )
            return;
          await request(dest, "DELETE", undefined, raw.etag);
          dialog.close();
          await sync();
        },
        "danger",
      ),
    );
}
export function details(x) {
  const { raw, c } = x;
  const editable =
    c.write &&
    !raw.locked &&
    !raw.attendees?.length &&
    (!raw.eventType || raw.eventType === "default") &&
    (!raw.start.date || shift(raw.start.date, 1) === raw.end.date);
  modal(
    source[c.slot],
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
        : "<p>읽기 전용 · 변경은 Google 캘린더에서 해주세요.</p>"),
  );
}
export function label(x) {
  const q = x.raw.extendedProperties?.private?.danhaQuest;
  return (
    source[x.c.slot] +
    (x.raw.recurringEventId ? " · 반복" : "") +
    (q === "1" ? " · □ 퀘스트" : q === "2" ? " · ✓ 완료" : "")
  );
}

async function credit(c, event) {
  const owner = me,
    key = token;
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify([owner, c.id, event.id])),
  );
  if (owner !== me || key !== token) return;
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
window.addEventListener("online", () => {
  if (!token && supported && configured && started && !dialog.open)
    refreshSaved();
});
document.addEventListener("visibilitychange", () => {
  // 달력 탭을 보고 있을 때만 다시 불러와요 (가계부 등 다른 탭에서는 그대로)
  if (document.hidden || !showing) return;
  if (automatic && Date.now() >= expires) refreshSaved();
  else if (token && month && !dialog.open) sync();
});
