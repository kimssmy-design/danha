// 거실 가구 3종 (겨울 트리 · 거실 소파 · 피아노)
// 마을 상점에서 가족 보석으로 사고 3단계까지 강화해요. 집 꾸미기에서 옮기거나 보관할 수 있어요.
// 기록: items/family-rpg 의 livingTiers{tree,sofa,piano} = 지금 단계(0~3), 배치는 기존 layout[101~103]
export const pieces = [
  { id: 101, key: "tree", name: "겨울 트리", x: 15, y: 37, w: [14, 19, 24] },
  { id: 102, key: "sofa", name: "거실 소파", x: 47, y: 49, w: [19, 29, 35] },
  { id: 103, key: "piano", name: "피아노", x: 81, y: 42, w: [19, 23, 27] },
];
// 1단계 구매 3 · 2단계 강화 5 · 3단계 강화 8 (보석)
export const cost = [3, 5, 8];
export const findPiece = (id) => pieces.find((p) => p.id === Number(id));
export const tier = (v, p) => v.livingTiers?.[p.key] || 0;
// 단계별 그림 (n = 1~3)
export function picture(p, n) {
  return (
    '<img class="livingPic" src="art/furniture/' + p.key + "_" + Math.max(1, n) +
    '.webp" alt="' + p.name + " " + n + '단계">'
  );
}
// 방에 놓을 때 폭(%)
export const width = (p, n) => p.w[Math.max(1, n) - 1];
// 구매·강화 (mutate 안에서 불러요 → 보석 차감과 배치를 한 번에 저장)
export function buy(v, p, n, available) {
  if (tier(v, p) !== n || !cost[n]) throw Error("단계를 다시 확인해 주세요");
  if (available < cost[n]) throw Error("보석이 부족해요");
  v.livingTiers ??= {};
  v.livingTiers[p.key] = n + 1;
  v.spent = (v.spent || 0) + cost[n];
  v.layout ??= {};
  // 처음 사면 거실 기본 자리에 바로 놓아요 (강화하면 자리·보관 상태 그대로)
  if (!n) v.layout[p.id] = { room: 0, x: p.x, y: p.y };
}
