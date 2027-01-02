import type * as BlogItems from "@/assets/thumbnails/asBlogItem";
import type * as PostBanners from "@/assets/thumbnails/compressed";

type ThumbnailKey = keyof typeof BlogItems & keyof typeof PostBanners;

// 목록·본문의 WebP와 공유용 /og/{key}.jpg는 같은 그룹 키를 쓴다.
const thumbnails = new Map<string, ThumbnailKey>([
  ["frontend", "frontend"],
  ["backend", "backend"],
  ["database", "database"],
  ["devops", "devops"],
  ["programming-language", "programmingLanguage"],
  ["ai", "ai"],
  ["computer-science", "computerScience"],
  ["game-dev", "gameDev"],
  ["life", "life"],
]);

export function groupThumbnailKey(slug?: string | null): ThumbnailKey {
  return (slug && thumbnails.get(slug)) || "blog";
}

// publicMetadataPost에서 공개가 허용된 항목만 받는다.
export function postShareImage(post: {
  title: string;
  allowThumbnail: boolean;
  thumbnailUrl: string | null;
  group: { slug: string } | null;
}) {
  const alt = post.title;
  if (post.allowThumbnail) {
    // 직접 지정한 이미지의 실제 크기는 글마다 다르다.
    if (post.thumbnailUrl) return { url: post.thumbnailUrl, alt };
    if (post.group?.slug) {
      const key = groupThumbnailKey(post.group.slug);
      return { url: `/og/${key}.jpg`, width: 1200, height: 675, alt };
    }
  }
  return { url: "/bumangRoute53.png", width: 1200, height: 630, alt };
}
