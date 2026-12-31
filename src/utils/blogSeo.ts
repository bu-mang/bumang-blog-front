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

function imageUrl(value: string | null) {
  if (!value) return;
  try {
    const url = new URL(value, siteUrl);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {
    // 유효하지 않은 과거 썸네일은 구조화 데이터에서 제외한다.
  }
}

// 작성자에게 내려온 원문을 그대로 OG·JSON-LD에 넣지 않는다.
export function publicMetadataPost(post: PostDetailResponseDto) {
  const visible = post.publicVisibility;
  if (
    post.bodyLevel !== "public" ||
    visible?.listed !== true ||
    visible.title !== true
  )
    return null;
  return {
    id: post.id,
    title: post.title,
    authorNickname: post.authorNickname,
    previewText: visible.preview !== true ? undefined : post.previewText,
    allowThumbnail: visible.thumbnail === true,
    thumbnailUrl: visible.thumbnail !== true ? null : post.thumbnailUrl,
    group: visible.category !== true ? null : post.group,
    category: visible.category !== true ? null : post.category,
    tags: visible.tags !== true ? [] : post.tags,
    createdAt:
      visible.date !== true ? undefined : (post.createdAt ?? undefined),
    contentUpdatedAt:
      visible.date !== true ? undefined : (post.contentUpdatedAt ?? undefined),
  };
}

export function blogPosting(detail: PostDetailResponseDto, locale: BlogLocale) {
  const post = publicMetadataPost(detail);
  if (!post) return null;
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
  data: Pick<
    PostListItemType,
    "id" | "bodyLevel" | "contentUpdatedAt" | "visibility"
  >[];
};

export async function publicPostUrls(
  load: (page: number, size: number) => Promise<SitemapPage>,
) {
  const urls = new Map<string, { url: string; lastModified?: string }>();
  for (let page = 1; ; page++) {
    const { totalCount, pageSize, data } = await load(page, 1000);
    for (const post of data) {
      if (
        post.bodyLevel !== "public" ||
        post.visibility?.listed !== true ||
        post.visibility.title !== true
      )
        continue;
      for (const locale of locales) {
        const url = postUrl(post.id, locale);
        urls.set(url, {
          url,
          ...(post.visibility.date === true &&
            post.contentUpdatedAt && { lastModified: post.contentUpdatedAt }),
        });
      }
    }
    if (!data.length || page * pageSize >= totalCount) break;
  }
  return [...urls.values()];
}
