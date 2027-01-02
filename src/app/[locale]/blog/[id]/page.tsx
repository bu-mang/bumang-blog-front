import BlogDetailInner, {
  BlogDetailInnerViewFallback,
} from "@/components/pages/blog/[id]/blogDetailInnerView";
import { postShareImage } from "@/utils/groupThumbnail";
import { PATHNAME } from "@/constants/routes/pathnameRoutes";
import { redirect } from "@/i18n/navigation";
import { getBlogDetail } from "@/services/api/blog/[id].server";
import { getPublicEditions } from "@/services/api/blog/editions.server";
import { PostDetailResponseDto } from "@/types/dto/blog/[id]";
import { Metadata } from "next";
import { headers } from "next/headers";

import {
  blogPosting,
  postAlternates,
  publicMetadataPost,
  type BlogLocale,
} from "@/utils/blogSeo";

interface BlogDetailPageProps {
  params: { id: string; locale: BlogLocale };
}

// Next 14는 리다이렉트 응답을 만들 때 별도 렌더 패스에서 메타데이터를 다시 읽는다.
// React cache가 초기화돼도 같은 요청에서 공개할 내용이 없던 글은 다시 조회하지 않는다.
const skipMetadata = new WeakSet<ReturnType<typeof headers>>();
const noIndex = { robots: { index: false, follow: false } };

export async function generateMetadata({
  params,
}: BlogDetailPageProps): Promise<Metadata> {
  const request = headers();
  if (skipMetadata.has(request)) return noIndex;

  const detail = await getBlogDetail(params.id).catch(() => null);
  const post = detail && publicMetadataPost(detail);

  if (!post) {
    skipMetadata.add(request);
    return noIndex;
  }

  // 태그들을 키워드로 변환
  const keywords = post.tags.map((tag) => tag.label);

  // 카테고리와 그룹 정보를 포함한 풍부한 제목
  const fullTitle = post.category
    ? `${post.title} | ${post.category.label}`
    : post.title;

  const ogImageEntry = postShareImage(post);
  const alternates = postAlternates(post.id, params.locale);

  return {
    // 기본 메타데이터
    title: fullTitle,
    description: post.previewText,
    keywords: keywords.length > 0 ? keywords : undefined,
    authors: [{ name: post.authorNickname }],

    // Open Graph (소셜 미디어 공유 - 카카오톡, 페이스북 등)
    openGraph: {
      type: "article",
      title: post.title,
      description: post.previewText,
      url: alternates.canonical,
      siteName: "Bumang Route53", // 실제 블로그 이름으로 변경
      images: [ogImageEntry],
      publishedTime: post.createdAt,
      modifiedTime: post.contentUpdatedAt ?? undefined,
      section: post.category?.label,
      authors: [post.authorNickname],
      tags: keywords,
    },

    // Twitter Card
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.previewText,
      images: [ogImageEntry.url],
      creator: `@${post.authorNickname}`, // 트위터 핸들이 있다면
    },

    // 기타 SEO
    robots: { index: true, follow: true },
    alternates,
    category: post.category?.label,
  };
}

export default async function BlogDetail({ params }: BlogDetailPageProps) {
  const { id, locale } = params;
  let post: PostDetailResponseDto | null;

  try {
    post = await getBlogDetail(id);
  } catch (err) {
    if (
      err instanceof Error &&
      "status" in err &&
      (err.status === 401 || err.status === 403)
    ) {
      return redirect({ href: PATHNAME.BLOG + "?error=unauthorized", locale });
    }
    return <BlogDetailInnerViewFallback />;
  }

  if (!post) return redirect({ href: PATHNAME.BLOG, locale });

  const jsonLd = blogPosting(post, locale);
  // 판본 조회가 불가능해도 현재 글은 정상적으로 표시한다.
  const editions =
    post.currentEdition > 1 &&
    post.bodyLevel === "public" &&
    post.publicVisibility &&
    Object.values(post.publicVisibility).every(Boolean)
      ? await getPublicEditions(post.id).catch(() => [])
      : [];
  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
      )}
      <BlogDetailInner post={post} editions={editions} />
    </>
  );
}
