import type { PostListItemType } from "@/types";

// API의 최신순과 페이지 경계를 보존한다. 대표 글과 읽는 순서는 독립적이다.
export function groupPage(posts: PostListItemType[], enabled: boolean) {
  const groups: PostListItemType[][] = [];
  const series = new Map<string, PostListItemType[]>();
  for (const post of posts) {
    const slug = enabled && post.seriesSlug;
    if (!slug) {
      groups.push([post]);
      continue;
    }
    let group = series.get(slug);
    if (!group) {
      group = [];
      series.set(slug, group);
      groups.push(group);
    }
    group.push(post);
  }
  return groups.map(([cover, ...rest]) => ({
    cover,
    count:
      enabled && cover.seriesId
        ? Math.max(cover.seriesCount ?? 0, rest.length + 1)
        : rest.length + 1,
    episodes: [cover, ...rest].sort(
      (a, b) => (a.episode ?? Infinity) - (b.episode ?? Infinity),
    ),
  }));
}
