// 사진을 작게 줄여서 글자(data:)로 바꿔요
export async function photo(file) {
  const img = await createImageBitmap(file),
    c = document.createElement("canvas"),
    scale = Math.min(1, 1000 / Math.max(img.width, img.height));
  c.width = img.width * scale;
  c.height = img.height * scale;
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  img.close();
  for (const q of [0.8, 0.6, 0.4, 0.25]) {
    const url = c.toDataURL("image/jpeg", q);
    if (url.length < 750000) return url;
  }
  throw Error("더 작은 사진을 골라주세요");
}
// 목록용 작은 사진 (짧은 쪽 320px)
export async function small(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas"),
    scale = Math.min(1, 320 / Math.min(img.naturalWidth, img.naturalHeight));
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, c.width, c.height);
  let out = "";
  for (const q of [0.75, 0.6, 0.4, 0.2]) {
    out = c.toDataURL("image/jpeg", q);
    if (out.length < 60000) break;
  }
  return out;
}
// 고른 사진 → { small: 목록용, big: 크게 보기용 }
export async function pair(file) {
  const big = await photo(file);
  return { small: await small(big), big };
}
