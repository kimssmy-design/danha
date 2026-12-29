// ── 방 꾸미기: 거실 · 주방 · 단하방 · 선영방 · 현우방 ──
// 빈 방 그림 위에, 산 가구를 디자이너가 정해 둔 자리에 겹쳐 그려요. (끌어서 옮기지 않아요 → 그림이 어긋나지 않게)
// 가구마다 1~3단계 (현우방 소품은 1단계짜리도 있어요). 다음 단계를 사면 그 자리의 그림이 바뀌어요.
// 좌표는 원본 그림 픽셀 기준: [가운데 x, 아래쪽 y, 폭, (높이)], 단계마다 다르면 배열.
// 기록: items/family-rpg 의 livingTiers / kitchenTiers / seonyeongStudio / hyunwooTiers = { 가구: 지금 단계(0~3) }
//  (거실의 트리·소파·피아노는 예전 거실 가구 기록 livingTiers 를 그대로 이어 써요)
import { gem, btn, modal, dialog } from "./ui.js";
import { villageData as state, mutate, actor } from "./store.js";
import { balance, level } from "./house.js";

// 가격(보석): 작은 소품 S · 중간 M · 큰 가구 L — 1단계는 하루 만에, 3단계는 1~2주 모아서 사는 정도
const PRICE = { D: [3, 6, 10, 15, 20], D3: [3, 6, 10], D1: [10], S: [3, 8, 15], M: [5, 12, 25], L: [8, 18, 35] };

const ROOMS = {
  living: {
    name: "거실",
    dir: "living",
    store: "livingTiers",
    size: [1586, 992],
    open: () => true,
    items: [
      ["rug", "러그", "M", 744, 983, [483, 650, 780], [163, 224, 260]],
      ["tv", "TV", "L", 920, 714, [302, 398, 460]],
      ["fire", "벽난로", "L", 1370, 716, [181, 235, 335]],
      ["frame", "가족사진", "S", 1370, 349, [132, 166, 200]],
      ["tree", "트리", "M", 142, 730, [143, 201, 254]],
      ["piano", "피아노", "L", 455, 713, [224, 254, 319]],
      ["sofa", "소파", "L", 431, 923, [202, 295, 406]],
      ["table", "탁자", "M", 822, 946, [220, 242, 282]],
      ["fish", "어항", "M", 1390, 958, [118, 181, 272]],
      ["cat", "냥이집", "M", 1118, 940, [147, 161, 220]],
      ["light", "조명", "S", [907, 651, 779], [874, 737, 258], [57, 115, 173]],
    ],
  },
  kitchen: {
    name: "주방",
    dir: "kitchen",
    store: "kitchenTiers",
    size: [1586, 992],
    // 마을 Lv.5 증축(주방)부터 열려요
    open: () => level() >= 5,
    lock: "마을 Lv.5 (주방 증축)에서 열려요",
    items: [
      ["fridge", "냉장고", "L", 139, 715, [166, 195, 250]],
      ["sink", "싱크대", "L", 667, 714, [222, 401, 514], [295, 295, 295]],
      ["stove", "조리대", "L", 1055, 717, [189, 222, 269], [223, 253, 262]],
      ["cabinet", "그릇장", "M", 1412, 713, [230, 256, 321]],
      ["shelf", "선반", "M", 1133, 353, [166, 202, 241]],
      ["herb", "허브", "S", [460, 506, 506], [497, 489, 496], [78, 130, 140]],
      ["coffee", "커피", "M", [850, 813, 836], 492, [83, 89, 118]],
      ["counter", "보조대", "M", 320, 942, [330, 390, 477], [207, 202, 200]],
      // 오븐·밥솥은 조리 보조대 위에 놓여요
      ["oven", "오븐", "M", 226, 765, [142, 130, 178], null, "counter"],
      ["rice", "밥솥", "S", 399, 765, [99, 113, 117], null, "counter"],
      ["dining", "식탁", "L", 1070, 960, [355, 432, 510]],
      // 간식은 식탁 위 (높이는 식탁 단계를 따라가요)
      ["snack", "간식", "S", 1070, [792, 756, 748], [66, 88, 87], null, "dining"],
      ["vase", "꽃병", "S", 739, 493, [50, 62, 72]],
    ],
  },
  // 단하방: 배경과 가구 그림은 art/danha-room 에 있어요
  danha: {
    name: "단하방",
    dir: "danha-room",
    store: "danhaTiers",
    size: [1585, 992],
    open: () => level() >= 10,
    lock: "마을 Lv.10 (단하방 증축)에서 열려요",
    // 새 방이라 예전에 옮겨 둔 자리는 쓰지 않아요 (기록은 남아 있어요)
    pos: "danha2",
    // 5단계 가구(침대 · 책장 · 드레스 · 인형집 · 꽃 화분 · 소파)는 예전 구매 기록과 가격을 그대로 이어 써요.
    // 3단계 · 1단계 가구의 그림 이름에는 _ 가 없어요 (closet1, books1 …)
    file: (key, t) => (["bed", "book", "dress", "house", "plant", "sofa"].includes(key) ? "" : key + t),
    items: [
      ["rug", "러그", "D3", 850, 986, 420],
      ["book", "책장", "D", 160, 745, [180, 205, 215, 235, 260]],
      ["closet", "옷장", "D3", 402, 750, [205, 212, 222]],
      ["books", "그림책", "D1", 612, 752, 182],
      ["desk", "책상", "D3", 850, 756, [252, 262, 275]],
      ["plant", "화분", "D", 1062, 752, [100, 125, 135, 148, 160]],
      ["bed", "침대", "D", 1330, 755, 382],
      ["house", "인형집", "D", 160, 978, [190, 215, 230, 260, 280]],
      ["sofa", "소파", "D", 470, 970, [240, 275, 285, 305, 330]],
      ["toy", "인형", "D3", 850, 932, [142, 156, 156]],
      ["dress", "드레스", "D", 1180, 978, [120, 152, 176, 215, 240]],
      ["horse", "목마", "D1", 1432, 982, 240],
    ],
  },
  // 선영방(아틀리에): 책상 위 재봉기·노트북·꽃병은 책상을 놓은 뒤에 살 수 있어요
  seonyeong: {
    name: "선영방",
    dir: "seonyeong-room",
    store: "seonyeongStudio",
    size: [1585, 992],
    open: () => level() >= 15,
    lock: "마을 Lv.15 (선영방 증축)에서 열려요",
    items: [
      ["rug", "카펫", "M", 808, 961, [853, 983, 1080], [145, 167, 184]],
      ["board", "보드", "M", 844, 361, [359, 414, 460], [179, 206, 229]],
      ["books", "책장", "L", 297, 739, [222, 245, 261], [544, 602, 640]],
      ["lamp", "스탠드", "S", 1146, 738, [122, 135, 145], [433, 479, 515]],
      ["desk", "책상", "L", 761, 749, [677, 677, 677], [259, 259, 259]],
      ["sewing", "재봉기", "M", 632, 529, [101, 146, 185], [111, 132, 152], "desk"],
      ["laptop", "노트북", "L", 956, 533, [108, 141, 223], [95, 113, 139], "desk"],
      ["vase", "꽃병", "S", 487, 525, [47, 85, 112], [94, 121, 134], "desk"],
      ["easel", "이젤", "M", 1300, 755, [198, 217, 239], [369, 404, 444]],
      ["paint", "물감", "S", 1456, 825, [141, 169, 204], [148, 170, 255]],
      ["fabric", "옷감", "S", 247, 874, [140, 161, 192], [118, 148, 250]],
      ["chair", "의자", "M", 741, 811, [145, 179, 186], [182, 254, 265]],
    ],
  },
  hyunwoo: {
    name: "현우방",
    dir: "hyunwoo-room",
    store: "hyunwooTiers",
    size: [1585, 992],
    open: () => true,
    // 현우방은 현우가 직접 꾸며요 (선영은 구경만)
    owner: 1,
    // 소품 하나에 여러 그림이 들어가요: parts(t) = [[파일, x, y, 폭, 높이?], …]
    items: [
      ["rug", "러그", [8], (t) => [["rug", 780, 948, 1000, 175]]],
      ["shelf", "진열장", "L", (t) => [
        ["left", 286, 728, 196, 601], ["right", 1246, 728, 194, 601],
        ["toy1", t === 3 ? 258 : 286, 285, 90],
        ...(t > 1 ? [["toy2", 286, 418, 141], ["helmet", 1246, 285, 119], ["truck", 1246, 418, 145]] : []),
        ...(t === 3 ? [["toy3", 286, 549, 146], ["axe", 1246, 549, 138], ["trophy", 347, 285, 39]] : []),
      ]],
      ["bike", "바이크", [10], (t) => [["bike", 1457, 245, 187]]],
      ["stand", "거치대", [10], (t) => [["stand", 1512, 763, 122]]],
      ["duo", "헬멧", [12], (t) => [["duo", 1235, 738, 166]]],
      ["wall", "벽 장식", "M", (t) => [["wall" + t, 771, 259, [0, 110, 211, 146][t]]]],
      ["desk", "책상", "L", (t) => [["desk" + t, 767, 753, [0, 674, 711, 750][t], 272]]],
      ["monitor", "모니터", "L", (t) => [
        ["monitor" + t, 750, 508, [0, 285, 394, 428][t]],
        ["pc" + t, 1046, 516, [0, 110, 135, 147][t]],
        ["keyboard" + t, 762, 550, 238, 45],
      ], "desk"],
      ["lamp", "조명", [5], (t) => [["lamp", 465, 514, 102]], "desk"],
      ["headset", "헤드셋", [5], (t) => [["headset", 950, 531, 65]], "desk"],
      ["portrait", "액자", [5], (t) => [["portrait", 531, 531, 89]], "desk"],
      ["chair", "의자", "M", (t) => [["chair" + t, 622, 821, [0, 176, 205, 222][t]]]],
    ],
  },
};
// ── 벽지 · 바닥 ── 그림은 art/finishes/방/ (wall_1~3, floor_1~3, _s = 작은 견본). 0번은 원래 모습이라 무료예요.
// 기록: items/family-rpg 의 finishes = { 방: { wall: 0~3, floor: 0~3, own: ["wall1", …] } }
const FINISH = {
  living: { wall: ["살구꽃 리넨", "벽돌빛 체크", "세이지 장미"], floor: ["허니 오크", "밤색 헤링본", "다이아 쪽매"] },
  kitchen: { wall: ["밀크 화이트", "민트 타일", "하늘 체크"], floor: ["화이트 애시", "테라조", "네이비 포인트"] },
  danha: { wall: ["딸기 리본", "무지개 구름", "달빛 왕관"], floor: ["복숭아 마루", "딸기 우유", "인어 진주"], price: [5, 10, 15] },
  seonyeong: { wall: ["빈티지 잔꽃", "비밀의 정원", "로열 골드"], floor: ["헤링본 원목", "화이트 대리석", "세이지 체크"] },
  hyunwoo: { wall: ["스틸 블루", "차콜 루버", "포레스트"], floor: ["내추럴 오크", "그레이 스톤", "다크 월넛"], price: [5, 10, 15] },
};
const FIN_PRICE = [8, 15, 25];
// 1탄은 방이 열리면 바로, 2탄은 마을 Lv.20, 3탄은 Lv.30부터 살 수 있어요
const FIN_LEVEL = [1, 20, 30];
const finOf = (room) => ({ wall: 0, floor: 0, own: [], ...state().finishes?.[room] });

const ORDER = ["living", "kitchen", "danha", "seonyeong", "hyunwoo"];

// 한 가구 정보 (현우방과 거실·주방의 모양을 하나로 맞춰요)
function item(room, row) {
  if (room === "hyunwoo") {
    const [key, name, size, parts, need] = row;
    return { key, name, prices: Array.isArray(size) ? size : PRICE[size], parts, need };
  }
  const [key, name, size, x, y, w, h, need] = row;
  const at = (v, t) => (Array.isArray(v) ? v[t - 1] : v);
  return {
    key, name, need,
    prices: PRICE[size],
    // 간식처럼 다른 가구 위에 놓이는 건 높이(y)를 그 가구 단계에 맞춰요
    parts: (t, base) => [[ROOMS[room].file?.(key, t) || key + "_" + t, at(x, t), at(y, base || t), at(w, t), h ? at(h, t) : null]],
  };
}
const items = (room) => ROOMS[room].items.map((r) => item(room, r));
const max = (it) => it.prices.length;
// 지금 단계
const tiersOf = (room, v = state()) => {
  const t = v[ROOMS[room].store] || {};
  return Object.fromEntries(items(room).map((it) => [it.key, Math.min(max(it), t[it.key] || 0)]));
};
const posKey = (room, key) => (ROOMS[room].pos || room) + ":" + key;

// 옮긴 자리 (원본 픽셀만큼 비켜 놓기). 받침 가구(책상, 식탁…)를 옮기면 위의 소품도 같이 따라가요
const shiftOf = (room, it, list = items(room)) => {
  const own = state().roomPos?.[posKey(room, it.key)] || [0, 0],
    base = it.need ? list.find((x) => x.key === it.need) : null,
    b = base ? shiftOf(room, base, list) : [0, 0];
  return [own[0] + b[0], own[1] + b[1]];
};
// 방 그림: 빈 방 + 산 가구 (preview: 고른 가구를 다음 단계로 미리 보기)
function scene(room, preview, fin = finOf(room)) {
  const R = ROOMS[room],
    t = tiersOf(room),
    [W, H] = R.size;
  return (
    '<div class="roomScene" style="aspect-ratio:' + W + "/" + H + ";background-image:url(art/" + R.dir + '/room.webp)">' +
    ["wall", "floor"].map((k) => (fin[k] ? '<img alt="" class="fin" src="art/finishes/' + room + "/" + k + "_" + fin[k] + '.webp">' : "")).join("") +
    items(room)
      .map((it, _, list) => {
        const now = preview === it.key ? Math.min(max(it), (t[it.key] || 0) + 1) : t[it.key] || 0;
        if (!now) return "";
        const [dx, dy] = shiftOf(room, it, list);
        return it
          .parts(now, it.need ? t[it.need] || 1 : 0)
          .map(([f, x, y, w, h]) => [f, x + dx, y + dy, w, h])
          .map(
            ([f, x, y, w, h]) =>
              '<img alt="" data-k="' + it.key + '" src="art/' + R.dir + "/" + f + '.webp" class="' + (preview === it.key ? "pv" : "") +
              '" style="left:' + (x * 100) / W + "%;top:" + (y * 100) / H + "%;width:" + (w * 100) / W + "%" +
              (h ? ";height:" + (h * 100) / H + "%" : "") + '">',
          )
          .join("");
      })
      .join("") +
    "</div>"
  );
}

// 가구 칸 그림: 다음 단계(다 샀으면 마지막 단계)의 대표 그림
function thumb(room, it) {
  const t = tiersOf(room)[it.key] || 0,
    n = Math.min(max(it), t + 1),
    f = it.parts(n, n)[0][0];
  return '<img alt="" loading="lazy" src="art/' + ROOMS[room].dir + "/" + f + '.webp">';
}

// 미리보기 스위치: 켜 두면 가구·벽지를 누를 때마다 방에 바로 보여요 (탭이나 방을 옮겨도 그대로)
let peek = false;
const actRow = (again, right) =>
  '<div class="rmAct">' +
  btn((peek ? "●" : "○") + " 미리보기", () => ((peek = !peek), again()), "rmPeek" + (peek ? " on" : "")) +
  right + "</div>";
const note = (t) => '<p class="rmNote rmBuy">' + t + "</p>";

// 벽지·바닥 창: 가진 것은 누르면 바로 바뀌고, 없는 것은 고른 뒤 미리보기·사기. sel = ["wall", 2]
function finishes(room, sel = null, pv = peek) {
  const R = ROOMS[room],
    F = FINISH[room],
    fin = finOf(room),
    open = R.open(),
    gift = R.owner != null && actor !== R.owner,
    has = (k, n) => !n || fin.own.includes(k + n),
    cost = (n) => (F.price || FIN_PRICE)[n - 1];
  const [sk, sn] = sel || [],
    price = sel ? cost(sn) : 0;
  const put = async (k, n) => {
    await mutate((v) => {
      const f = ((v.finishes ??= {})[room] ??= { wall: 0, floor: 0, own: [] });
      if (n && !f.own.includes(k + n)) throw Error("방을 다시 열어 주세요");
      f[k] = n;
    });
    finishes(room);
  };
  let action;
  if (!open) action = '<p class="rmNote">🔒 ' + R.lock + "</p>";
  else if (!sel) action = actRow(() => finishes(room), note("가진 것은 바로 바뀌어요"));
  else if (level() < FIN_LEVEL[sn - 1]) action = actRow(() => finishes(room, sel), note("🔒 마을 Lv." + FIN_LEVEL[sn - 1] + "에 열려요"));
  else
    action = actRow(() => finishes(room, sel), btn(
      (gift ? "🎁 선물 " : "사기 · ") + gem + " " + price,
      async () => {
        if (balance() < price) throw Error("보석이 " + (price - balance()) + "개 부족해요");
        await mutate((v) => {
          const f = ((v.finishes ??= {})[room] ??= { wall: 0, floor: 0, own: [] });
          if (f.own.includes(sk + sn)) throw Error("이미 가지고 있어요. 방을 다시 열어 주세요");
          f.own.push(sk + sn);
          f[sk] = sn;
          v.spent = (v.spent || 0) + price;
        });
        finishes(room);
      },
      "primary rmBuy",
    ));
  const row = (k, name) =>
    '<b class="finName">' + name + '</b><div class="rmGrid finGrid">' +
    ["기본", ...F[k]]
      .map((label, n) => {
        const own = has(k, n),
          shut = !open || (!own && level() < FIN_LEVEL[n - 1]);
        return btn(
          '<img alt="" src="art/finishes/' + room + "/" + k + "_" + n + '_s.webp"><b>' + label + "</b>" +
            (fin[k] === n ? '<em class="rmPrice now">★</em>' : own ? "" : '<em class="rmPrice">' + (shut && open ? "Lv." + FIN_LEVEL[n - 1] : gem + cost(n)) + "</em>"),
          () => (!open ? 0 : own ? put(k, n) : finishes(room, [k, n])),
          "rmTile" + (sk === k && sn === n ? " sel" : "") + (fin[k] === n ? " full" : "") + (shut ? " lock" : ""),
        );
      })
      .join("") +
    "</div>";
  modal(
    "🏠 방 꾸미기",
    tabs(room, finishes) +
      scene(room, null, pv && sel ? { ...fin, [sk]: sn } : fin) +
      '<div class="rmBar"><span class="rmGem">' + gem + " " + balance() + "</span><small></small>" + btn("🪑 가구", () => rooms(room), "rmOld") + "</div>" +
      row("wall", "벽지") + row("floor", "바닥") + action,
  );
}
const tabs = (room, go) =>
  '<div class="rmTabs">' +
  ORDER.map((k) => btn(ROOMS[k].name.replace(/(?<=..)방$/, ""), () => go(k), (k === room ? "on" : "") + (ROOMS[k].open() ? "" : " shut"))).join("") +
  "</div>";

// 방 꾸미기 창: 위 = 방 그림, 가운데 = 가구 칸, 아래 = 버튼 하나
// pv: 고른 가구의 다음 단계를 방 안에 미리 보여주기 (미리보기를 켜 뒀을 때. 사거나 옮긴 직후에는 지금 모습)
export function rooms(room = "living", sel = null, pv = peek) {
  const R = ROOMS[room],
    t = tiersOf(room),
    list = items(room),
    rev = state().revision,
    done = list.filter((it) => (t[it.key] || 0) >= max(it)).length,
    open = R.open(),
    // 현우방은 선영이 모은 보석으로 "선물"할 수 있어요 (현우는 집안일을 안 해도 방이 생겨요)
    mine = true,
    gift = R.owner != null && actor !== R.owner;
  const it = list.find((x) => x.key === sel),
    n = it ? t[it.key] || 0 : 0,
    price = it && n < max(it) ? it.prices[n] : 0,
    needOK = !it?.need || (t[it.need] || 0) > 0;
  let action;
  if (!open) action = '<p class="rmNote">🔒 ' + R.lock + "</p>";
  else if (!it) action = actRow(() => rooms(room), note(done === list.length ? "✨ 방 완성!" : "길게 누르면 옮겨요"));
  else if (n >= max(it)) action = actRow(() => rooms(room, it.key), note(it.name + " 최고 단계 ✓"));
  else if (!needOK) action = actRow(() => rooms(room, it.key), note("🔒 " + list.find((x) => x.key === it.need).name + "부터 놓아 주세요"));
  else
    action = actRow(() => rooms(room, it.key), btn(
      (gift ? "🎁 선물 " : n ? "강화 · " : "놓기 · ") + gem + " " + price,
      async () => {
        if (balance() < price) throw Error("보석이 " + (price - balance()) + "개 부족해요");
        await mutate((v) => {
          if (v.revision !== rev) throw Error("방을 다시 열어 주세요");
          const s = (v[R.store] ??= {});
          if ((s[it.key] || 0) !== n) throw Error("단계를 다시 확인해 주세요");
          s[it.key] = n + 1;
          v.spent = (v.spent || 0) + price;
        });
        rooms(room, it.key, false);
      },
      "primary rmBuy",
    ));
  modal(
    "🏠 방 꾸미기",
    tabs(room, rooms) +
      scene(room, pv && open && it && n < max(it) && needOK ? it.key : null) +
      '<div class="rmBar"><span class="rmGem">' + gem + " " + balance() + "</span><small>" + done + "/" + list.length + "</small>" +
      (it && state().roomPos?.[posKey(room, it.key)] && mine
        ? btn("↺ 제자리", () => place(it.key, null), "rmOld")
        : "") +
      btn("🎨 벽지·바닥", () => finishes(room), "rmOld") +
      "</div>" +
      '<div class="rmGrid">' +
      list
        .map((x) => {
          const k = t[x.key] || 0,
            m = max(x);
          return btn(
            thumb(room, x) +
              "<b>" + x.name + "</b>" +
              '<small class="rmDots">' + (m > 1 ? "●".repeat(k) + "○".repeat(m - k) : k ? "✓" : "○") + "</small>" +
              (k < m ? '<em class="rmPrice">' + gem + x.prices[k] + "</em>" : ""),
            () => rooms(room, x.key),
            "rmTile" + (x.key === sel ? " sel" : "") + (k >= m ? " full" : "") + (!open || (x.need && !(t[x.need] || 0)) ? " lock" : ""),
          );
        })
        .join("") +
      "</div>" +
      action,
  );
  // 옮긴 자리 저장 (null = 처음 자리로)
  async function place(key, d) {
    await mutate((v) => {
      v.roomPos ??= {};
      if (d) v.roomPos[posKey(room, key)] = d;
      else delete v.roomPos[posKey(room, key)];
    });
    rooms(room, key, false);
  }
  // 길게 누르기(0.4초) → 끌어서 옮기기. 짧게 누르면 그 가구를 골라요
  const el = dialog.querySelector(".roomScene");
  if (!el || !open || !mine) return;
  const [W, H] = R.size;
  let timer, drag, start;
  const hit = (e) =>
    [...el.querySelectorAll("[data-k]")].reverse().find((i) => {
      const b = i.getBoundingClientRect();
      return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
    });
  el.onpointerdown = (e) => {
    const img = hit(e);
    if (!img || !t[img.dataset.k]) return;
    const key = img.dataset.k;
    start = { x: e.clientX, y: e.clientY };
    clearTimeout(timer);
    timer = setTimeout(() => {
      const box = el.getBoundingClientRect(),
        own = state().roomPos?.[posKey(room, key)] || [0, 0];
      drag = { key, imgs: [...el.querySelectorAll('[data-k="' + key + '"]')], own, sx: W / box.width, sy: H / box.height, d: own };
      // 위에 놓인 소품도 같이 움직여요
      const kids = list.filter((x) => x.need === key).map((x) => x.key);
      drag.imgs.push(...el.querySelectorAll(kids.map((k) => 'img[data-k="' + k + '"]').join(",") || "x"));
      drag.imgs.forEach((i) => ((i.dataset.l = i.style.left), (i.dataset.t = i.style.top), i.classList.add("drag")));
      el.setPointerCapture(e.pointerId);
      navigator.vibrate?.(20);
    }, 400);
  };
  el.onpointermove = (e) => {
    if (!drag) {
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) clearTimeout(timer);
      return;
    }
    const ddx = (e.clientX - start.x) * drag.sx,
      ddy = (e.clientY - start.y) * drag.sy;
    drag.d = [Math.round(drag.own[0] + ddx), Math.round(drag.own[1] + ddy)];
    drag.imgs.forEach((i) => {
      i.style.left = "calc(" + i.dataset.l + " + " + (ddx * 100) / W + "%)";
      i.style.top = "calc(" + i.dataset.t + " + " + (ddy * 100) / H + "%)";
    });
  };
  el.onpointerup = el.onpointercancel = (e) => {
    clearTimeout(timer);
    if (!drag) {
      // 짧게 누르기 = 고르기
      const img = start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8 && hit(e);
      start = null;
      if (img && img.dataset.k !== sel) rooms(room, img.dataset.k);
      return;
    }
    const { key, d } = drag;
    drag = start = null;
    // 방 밖으로 나가지 않게 (가운데·바닥 기준, 원본 픽셀)
    const [dx, dy] = [Math.max(-W / 2, Math.min(W / 2, d[0])), Math.max(-H / 2, Math.min(H / 3, d[1]))];
    place(key, dx || dy ? [dx, dy] : null);
  };
}
export const roomNames = (k) => ROOMS[k]?.name;
