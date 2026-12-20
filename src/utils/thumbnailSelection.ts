// BlockNote 블록이 없는 대표 이미지도 같은 방식으로 식별한다.
// 외부 CDN은 쿼리에 따라 다른 이미지를 줄 수 있으므로 URL 전체를 쓴다.
export function imageIdentity(value: string): string {
  try {
    const url = new URL(value);
    const bucket = url.hostname.match(
      /^(.+)\.s3(?:\.[a-z0-9-]+)?\.amazonaws\.com$/,
    )?.[1];
    if (bucket && url.protocol === "https:") {
      return (
        "s3:" +
        JSON.stringify([
          bucket,
          decodeURIComponent(url.pathname.slice(1)),
          url.searchParams.get("versionId"),
        ])
      );
    }
  } catch {
    // 상대 경로나 인코딩이 유효하지 않은 기존 글은 원래 문자열을 보존한다.
  }
  return value;
}

export function thumbnailSelection(
  saved: string | null | undefined,
  images: string[],
  selected?: string,
) {
  const candidates = new Map<string, string>();
  for (const url of [saved, ...images]) {
    if (!url) continue;
    const key = imageIdentity(url);
    if (!candidates.has(key)) candidates.set(key, url);
  }
  const keys = [...candidates.keys()];
  return {
    candidates,
    selected: selected && candidates.has(selected) ? selected : keys.at(0),
  };
}
