// A: 대표 카드 아래에 회차 목록, D: 피드 너비로 카드 전체 펼침.
// 클라이언트 번들에 포함하므로 변경할 때 프론트만 다시 빌드한다.
export type SeriesLayout = "accordion" | "inline";
export const SERIES_LAYOUT: SeriesLayout = "accordion";
