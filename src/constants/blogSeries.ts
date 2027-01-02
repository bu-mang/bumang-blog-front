// 전체 너비로 펼치기, 대표 카드 아래에 회차 목록 펼치기
export const seriesLayouts = ["inline", "accordion"] as const;
export type SeriesLayout = (typeof seriesLayouts)[number];
