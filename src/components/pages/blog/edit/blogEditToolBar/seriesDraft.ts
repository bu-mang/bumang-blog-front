import type { SeriesEntry } from "@/types/dto/blog/edit";

// 소속 글이 없는 시리즈도 검색 대상에 남기되 회차 목록에는 넣지 않는다.
export function seriesMembers(entries: SeriesEntry[]) {
  return entries.filter((row) => row.id !== null);
}

export type SeriesChange =
  | { seriesSlug: null }
  | {
      seriesSlug: string;
      seriesTitle?: string;
      seriesOrder: number[];
      seriesBaseOrder: number[];
    };

// undefined는 변경 없음, null은 입력 오류. 연결 해제는 { seriesSlug: null }로 전송한다.
export function seriesPayload(change?: SeriesChange) {
  if (!change?.seriesSlug) return change;
  const { seriesTitle, ...membership } = change;
  if (seriesTitle === undefined) return membership;
  const title = seriesTitle.trim();
  if (!title || title.length > 120) return null;
  return { ...membership, seriesTitle: title };
}

export function matchingSlugs(names: Map<string, string>, term: string) {
  return Array.from(names.keys()).filter(
    (slug) =>
      slug.includes(term) || names.get(slug)?.toLowerCase().includes(term),
  );
}
