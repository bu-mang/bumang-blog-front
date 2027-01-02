// 글의 역할을 공유하고 줄 수·정렬·여백은 배치하는 쪽에서 정한다.
const cardTitle = "text-base font-medium";
export const typography = {
  adminTitle: "text-2xl font-semibold tracking-tight sm:text-3xl",
  postTitle:
    "text-balance break-keep [overflow-wrap:anywhere] text-2xl font-semibold leading-[1.4] text-primary md:text-4xl md:leading-[1.4] lg:text-5xl lg:leading-[1.4]",
  cardTitle,
  thumbnailTitle: `${cardTitle} leading-tight`,
  articleBody: "text-base font-normal leading-7 text-primary",
  preview: "text-sm font-normal text-secondary",
  detailMeta: "text-sm text-tertiary",
  listMeta: "text-xs text-tertiary",
  postMeta: "text-xs font-normal text-post-meta",
} as const;
