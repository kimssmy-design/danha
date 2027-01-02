import { save } from "./store.js";
export const $ = (s) => document.querySelector(s),
  dialog = $("dialog");
export const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const money = (n) => n.toLocaleString("ko-KR") + "원";
export function btn(label, fn, cls = "") {
  const id = "b" + crypto.randomUUID();
  queueMicrotask(() => {
    const b = document.getElementById(id);
    if (b)
      b.onclick = async () => {
        b.disabled = true;
        try {
          await fn();
        } catch (e) {
          alert(e.message);
        } finally {
          b.disabled = false;
        }
      };
  });
  return (
    '<button type="button" class="' +
    cls +
    '" id="' +
    id +
    '">' +
    label +
    "</button>"
  );
}
export function modal(title, body) {
  dialog.innerHTML =
    "<header><h2>" +
    esc(title) +
    "</h2>" +
    btn("닫기", () => dialog.close()) +
    '</header><div class="modalBody">' +
    body +
    "</div>";
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
export function form(title, row, fields, submit, canDelete = true, saveLabel = "저장") {
  // opts에 "advanced"가 들어간 칸은 "더 보기" 안에 접어 둬요
  const more = [];
  const html = fields
    .map(([key, label, kind = "text", value = row[key] ?? "", opts = ""]) => {
      const advanced = /\badvanced\b/.test(opts);
      opts = opts.replace(/\badvanced\b/, "");
      const attrs = ' name="' + key + '" ' + opts;
      const out = (h) => (advanced ? (more.push(h), "") : h);
      // 버튼으로 고르기: { chips: [[값, 이름]…], cols: 한 줄 칸 수, cls }
      if (kind?.chips)
        return out(
          '<div class="pickRow ' + (kind.cls || "") + '" role="radiogroup" aria-label="' + esc(label) + '">' +
            (label ? "<span>" + label + "</span>" : "") +
            '<div style="--cols:' + kind.cols + '">' +
            kind.chips
              .map(
                ([v, l]) =>
                  '<label><input type="radio" name="' + key + '" value="' + esc(v) + '"' +
                  (String(v) === String(value) ? " checked" : "") +
                  "><b>" + esc(l) + "</b></label>",
              )
              .join("") +
            "</div>" +
            // hint: [값, 설명] → 그 버튼을 골랐을 때만 한 줄 설명이 보여요
            (kind.hint
              ? '<small class="pickHint">' + esc(kind.hint[1]) + "</small>"
              : "") +
            "</div>",
        );
      return out(
        '<label class="f-' + key + '">' +
        label +
        (Array.isArray(kind)
          ? "<select" +
            attrs +
            ">" +
            kind
              .map((x, i) => {
                const [v, l] = Array.isArray(x) ? x : [i, x];
                return (
                  '<option value="' +
                  esc(v) +
                  '" ' +
                  (v == value ? "selected" : "") +
                  ">" +
                  esc(l) +
                  "</option>"
                );
              })
              .join("") +
            "</select>"
          : kind === "textarea"
            ? "<textarea " + attrs + (opts.includes("optional") ? "" : " required") + ">" + esc(value) + "</textarea>"
          : "<input " +
            attrs +
            ' type="' +
            kind +
            '" value="' +
            esc(value) +
            '" ' +
            (kind === "file" || opts.includes("optional") ? "" : "required") +
            ">") +
        "</label>",
      );
    })
    .join("") +
    (more.length
      ? '<details class="more"><summary>더 보기</summary>' +
        more.join("") +
        "</details>"
      : "");
  modal(
    title,
    "<form>" +
      html +
      '<button class="primary">' + esc(saveLabel) + "</button></form>" +
      (row.id && canDelete
        ? btn(
            "삭제",
            async () => {
              if (confirm("삭제할까요?")) {
                await save(row, true);
                dialog.close();
              }
            },
            "danger",
          )
        : ""),
  );
  const f = $("dialog form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const b = f.querySelector("button");
    if (b.disabled) return;
    b.disabled = true;
    try {
      const v = Object.fromEntries(new FormData(f));
      for (const k in v)
        if (typeof v[k] === "string") {
          v[k] = v[k].trim();
          if (!v[k] && f.elements[k].required) throw Error("내용을 입력하세요");
        }
      await submit({ ...row, ...v });
      dialog.close();
    } catch (err) {
      alert(err.message);
    } finally {
      b.disabled = false;
    }
  };
}
export const empty = (t) => '<p class="empty">' + t + "</p>";
// 빈 화면 + 바로 추가 버튼 (냉장고 빈 화면과 같은 패턴)
export const emptyAction = (t, label, fn) =>
  '<div class="emptyBox"><p>' + t + "</p>" + btn(label, fn, "on") + "</div>";
export const tag = (p) =>
  '<span class="tag p' + p + '">' + ["선영", "현우", "함께", "누구든"][p] + "</span>";
export const line = (title, sub, fn, cls = "") =>
  btn(
    "<span>" + esc(title) + "<small>" + esc(sub) + "</small></span>›",
    fn,
    "line " + cls,
  );

export const gem = '<i class="ruby" role="img" aria-label="보석"></i>';
