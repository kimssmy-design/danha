// 우리나라 공휴일 (대체공휴일 포함). 인터넷이 없어도 앱이 직접 계산해요.
// 2026년부터 노동절(5/1)·제헌절(7/17)도 공휴일이에요.
// 선거일이나 갑자기 정해지는 임시공휴일은 EXTRA에 한 줄씩 넣으면 돼요.
const EXTRA = {
  // "2027-01-02": "임시공휴일",
};
// [월-일, 이름, 토·일과 겹치면 대체공휴일이 생기는지]
const FIXED = [
  ["01-01", "새해 첫날", false],
  ["03-01", "삼일절", true],
  ["05-01", "노동절", true],
  ["05-05", "어린이날", true],
  ["06-06", "현충일", false],
  ["07-17", "제헌절", true],
  ["08-15", "광복절", true],
  ["10-03", "개천절", true],
  ["10-09", "한글날", true],
  ["12-25", "크리스마스", true],
];
// 음력 명절의 양력 날짜: [설날, 부처님오신날, 추석]
const LUNAR = {
  2026: ["02-17", "05-24", "09-25"],
  2027: ["02-07", "05-13", "09-15"],
  2028: ["01-27", "05-02", "10-03"],
  2029: ["02-13", "05-20", "09-22"],
  2030: ["02-03", "05-09", "09-12"],
  2031: ["01-23", "05-28", "10-01"],
  2032: ["02-11", "05-16", "09-19"],
  2033: ["01-31", "05-06", "09-08"],
  2034: ["02-19", "05-25", "09-27"],
  2035: ["02-08", "05-15", "09-16"],
  2036: ["01-28", "05-03", "10-04"],
  2037: ["02-15", "05-22", "09-24"],
  2038: ["02-04", "05-11", "09-13"],
  2039: ["01-24", "04-30", "10-02"],
  2040: ["02-12", "05-18", "09-21"],
};
const add = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const dow = (d) => new Date(d + "T00:00:00Z").getUTCDay();
const cache = {};
function year(y) {
  if (cache[y]) return cache[y];
  const days = {},
    subs = []; // 대체공휴일이 필요한 날 [마지막 날, 이름]
  const put = (d, name) => {
    const clash = !!days[d];
    days[d] = clash ? days[d] + " · " + name : name;
    return clash;
  };
  for (const [md, name, sub] of FIXED) {
    const d = y + "-" + md;
    put(d, name);
    if (sub && [0, 6].includes(dow(d))) subs.push([d, name]);
  }
  const [seol, buddha, chuseok] = LUNAR[y] || [];
  if (buddha) {
    const d = y + "-" + buddha;
    if (put(d, "부처님오신날") || [0, 6].includes(dow(d))) subs.push([d, "부처님오신날"]);
  }
  // 설날·추석은 앞뒤 하루씩 사흘. 일요일이나 다른 공휴일과 겹칠 때만 대체공휴일이 생겨요
  for (const [md, name] of [[seol, "설날"], [chuseok, "추석"]]) {
    if (!md) continue;
    const mid = y + "-" + md;
    let hit = false;
    for (const n of [-1, 0, 1]) {
      const d = add(mid, n);
      if (put(d, n ? name + " 연휴" : name) || dow(d) === 0) hit = true;
    }
    if (hit) subs.push([add(mid, 1), name]);
  }
  for (const [from, name] of subs.sort((a, b) => a[0].localeCompare(b[0]))) {
    let d = add(from, 1);
    while (days[d] || [0, 6].includes(dow(d))) d = add(d, 1);
    days[d] = name + " 대체공휴일";
  }
  return (cache[y] = days);
}
// 그날의 공휴일 이름 (아니면 "")
export const holiday = (d) => EXTRA[d] || year(+d.slice(0, 4))[d] || "";
// 쉬는 날: 토·일요일이거나 공휴일
export const restDay = (d) => [0, 6].includes(dow(d)) || !!holiday(d);
