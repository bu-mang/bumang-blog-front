import BlogDetailInner, {
  BlogDetailInnerViewFallback,
} from "@/components/pages/blog/[id]/blogDetailInnerView";
import { postShareImage } from "@/utils/groupThumbnail";
import { PATHNAME } from "@/constants/routes/pathnameRoutes";
import { getBlogDetail } from "@/services/api/blog/[id].server";
import { getPublicEditions } from "@/services/api/blog/editions.server";
import { PostDetailResponseDto } from "@/types/dto/blog/[id]";
import { isAxiosError } from "axios";
import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import {
  blogPosting,
  postAlternates,
  publicMetadataPost,
  type BlogLocale,
} from "@/utils/blogSeo";

interface BlogDetailPageProps {
  params: { id: string; locale: BlogLocale };
}

export async function generateMetadata({
  params,
}: BlogDetailPageProps): Promise<Metadata> {
  const postId = params.id;

  let post: ReturnType<typeof publicMetadataPost> = null;

  try {
    const detail = await getBlogDetail(postId);
    if (detail) post = publicMetadataPost(detail);
  } catch (err) {
    if (isAxiosError(err)) {
      console.log("Metadata fetch error:", err.status);
    }
  }

  if (!post) {
    return { robots: { index: false, follow: false } };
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
  const postId = params.id;

  let post: PostDetailResponseDto | null = null;

  try {
    post = await getBlogDetail(postId);
  } catch (err) {
    console.log("catch");

    if (err instanceof Error) {
      if ("status" in err && err.status === 404) notFound();
      if ("status" in err && (err.status === 401 || err.status === 403)) {
        redirect(PATHNAME.BLOG + "?error=unauthorized");
      }
    }
  }

  if (!post) {
    return <BlogDetailInnerViewFallback />;
  }

  const jsonLd = blogPosting(post, params.locale);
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
