// globals.css의 불투명 HSL 토큰을 sRGB 8비트로 변환한다.
export function hex(value: string) {
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.toUpperCase();
  const match = /^hsl\(([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\)$/.exec(value);
  if (!match) throw new Error("테마 색 형식을 확인하세요: " + value);
  const [, h, s, l] = match.map(Number);
  const light = l / 100,
    amp = (s / 100) * Math.min(light, 1 - light);
  return (
    "#" +
    [0, 8, 4]
      .map((n) => {
        const k = (n + h / 30) % 12;
        const c = light - amp * Math.max(-1, Math.min(k - 3, 9 - k, 1));
        return Math.round(255 * c)
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
      .toUpperCase()
  );
}

function luminance(value: string) {
  const rgb = hex(value);
  return [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
    const s = parseInt(rgb.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return (
      sum + weight * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4)
    );
  }, 0);
}
export function contrast(a: string, b: string) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// 불투명한 바탕 위에 올린 반투명 배경의 8비트 sRGB 근삿값.
export function composite(
  foreground: string,
  background: string,
  alpha: number,
) {
  const fg = hex(foreground);
  const bg = hex(background);
  return (
    "#" +
    [1, 3, 5]
      .map((i) => {
        const front = parseInt(fg.slice(i, i + 2), 16);
        const back = parseInt(bg.slice(i, i + 2), 16);
        return Math.round(front * alpha + back * (1 - alpha))
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
      .toUpperCase()
  );
}
