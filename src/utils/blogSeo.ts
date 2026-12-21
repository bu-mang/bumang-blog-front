import type { PostDetailResponseDto } from "@/types/dto/blog/[id]";
import type { PostListItemType } from "@/types/dto/blog/(list)";

export const siteUrl = new URL(
  process.env.NEXT_PUBLIC_SITE_URL || "https://bumang.xyz",
).origin;
export const locales = ["ko", "en"] as const;
export type BlogLocale = (typeof locales)[number];

export function postUrl(id: number, locale: BlogLocale) {
  return `${siteUrl}/${locale}/blog/${id}`;
}

export function postAlternates(id: number, locale: BlogLocale) {
  const ko = postUrl(id, "ko");
  return {
    canonical: postUrl(id, locale),
    languages: { ko, en: postUrl(id, "en"), "x-default": ko },
  };
}

function imageUrl(value: string) {
  if (!value) return;
  try {
    const url = new URL(value, siteUrl);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {
    // 유효하지 않은 과거 썸네일은 구조화 데이터에서 제외한다.
  }
}

export function blogPosting(post: PostDetailResponseDto, locale: BlogLocale) {
  if (post.readPermission !== null) return null;
  const url = postUrl(post.id, locale);
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    url,
    mainEntityOfPage: url,
    headline: post.title,
    description: post.previewText,
    author: { "@type": "Person", name: post.authorNickname },
    image: imageUrl(post.thumbnailUrl),
    datePublished: post.createdAt,
    dateModified: post.contentUpdatedAt ?? undefined,
  }).replace(/</g, "\\u003c");
}

type SitemapPage = {
  totalCount: number;
  pageSize: number;
  data: Pick<PostListItemType, "id" | "readPermisson" | "contentUpdatedAt">[];
};

export async function publicPostUrls(
  load: (page: number, size: number) => Promise<SitemapPage>,
) {
  const urls = new Map<string, { url: string; lastModified?: string }>();
  for (let page = 1; ; page++) {
    const { totalCount, pageSize, data } = await load(page, 1000);
    for (const post of data) {
      // 목록 API의 필드명은 readPermisson이다.
      if (post.readPermisson !== null) continue;
      for (const locale of locales) {
        const url = postUrl(post.id, locale);
        urls.set(url, {
          url,
          ...(post.contentUpdatedAt && { lastModified: post.contentUpdatedAt }),
        });
      }
    }
    if (!data.length || page * pageSize >= totalCount) break;
  }
  return [...urls.values()];
}
