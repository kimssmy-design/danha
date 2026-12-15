export function pix(i, size = 32) {
  const n = i === 10 ? 4 : i === 11 ? 8 : i - 2;
  return (
    '<i class="item item' +
    n +
    '" aria-hidden="true" style="--sz:' +
    size +
    "px;--x:" +
    [0, 50, 100][n % 3] +
    "%;--y:" +
    Math.floor(n / 3) * 50 +
    '%"></i>'
  );
}
