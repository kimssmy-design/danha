import { key, testing } from "./mode.js";
let opened;
async function database() {
  if (!opened)
    opened = new Promise((resolve, reject) => {
      const r = indexedDB.open(key, 1);
      r.onupgradeneeded = () => r.result.createObjectStore("records");
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  return opened;
}
export async function edit(fn) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("records", "readwrite"),
      s = tx.objectStore("records"),
      q = s.get("data");
    let result;
    q.onsuccess = () => {
      try {
        result = fn(q.result);
        if (result !== q.result) s.put(result, "data");
      } catch (e) {
        reject(e);
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(Error("저장 공간을 확인해 주세요."));
  });
}
export function backup(rows) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 4, testing, rows })], {
      type: "application/json",
    }),
  );
  const a = document.createElement("a");
  a.download = "danha-" + new Date().toISOString().slice(0, 10) + ".json";
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function restore(file) {
  if (!file.size) throw Error("백업 파일을 골라 주세요.");
  const v = JSON.parse(await file.text());
  if (
    v.version !== 4 ||
    v.testing !== testing ||
    !Array.isArray(v.rows) ||
    !v.rows.every(
      (x) =>
        x &&
        typeof x.id === "string" &&
        ["items", "claims", "weeks", "entries", "targets"].includes(x.c) &&
        (!x.date || /^\d{4}-\d\d-\d\d$/.test(x.date)) &&
        (!x.week || /^\d{4}-\d\d-\d\d$/.test(x.week)),
    )
  )
    throw Error("같은 저장 모드에서 만든 4 버전 백업을 선택하세요.");
  if (confirm("현재 모드의 모든 기록을 백업 내용으로 교체할까요?")) {
    await edit(() => v.rows);
    location.reload();
  }
}
