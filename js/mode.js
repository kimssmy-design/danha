const params = new URLSearchParams(location.search);
export const testing =
  params.has("test") ||
  params.has("demo") ||
  (!params.has("local") &&
    !params.has("shared") &&
    location.pathname.endsWith("/preview.html"));
export const shared =
  !testing &&
  (params.has("shared") ||
    (params.has("launch") && localStorage.danhaStart === "shared")) &&
  !document.querySelector("meta[name=offline]");
export const mode = testing ? "테스트" : shared ? "가족 공유" : "이 기기";
export const key = "danha-home-v4-" + (testing ? "test" : "local");
export const kst = () =>
  new Date(Date.now() + 32400000).toISOString().slice(0, 10);
export const dateNow = () => (testing && localStorage.testDay) || kst();
export const now = () =>
  Date.now() +
  Math.round((Date.parse(dateNow()) - Date.parse(kst())) / 86400000) * 86400000;
