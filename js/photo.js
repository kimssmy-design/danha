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
