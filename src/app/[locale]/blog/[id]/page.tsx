import BlogDetailInner, {
  BlogDetailInnerViewFallback,
} from "@/components/pages/blog/[id]/blogDetailInnerView";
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

  // Open Graph용 이미지 (썸네일 > 그룹 배너 압축본 > 기본 이미지)
  // 본문 배너 원본은 4K PNG(~12MB)라 크롤러가 거름 → public/og 의 1200px 압축본 사용
  const OG_BANNER_BY_GROUP: Record<string, string> = {
    project: "/og/projects.jpg",
    frontend: "/og/frontend.jpg",
    backend: "/og/backend.jpg",
    "computer science": "/og/computerScience.jpg",
    interactive: "/og/interactive.jpg",
    life: "/og/life.jpg",
    "infra & tooling": "/og/infrastructure.jpg",
  };
  const groupBannerUrl =
    post.allowThumbnail &&
    post.group &&
    OG_BANNER_BY_GROUP[post.group.label.toLowerCase()];
  const ogImage = post.thumbnailUrl || groupBannerUrl || "/bumangRoute53.png";

  // width/height는 크기를 확실히 아는 경우(배너/기본)에만 선언한다.
  // S3 썸네일은 글마다 크기가 달라(예: 600x314) 하드코딩 시 실제와 불일치 →
  // 카카오/페북이 렌더에 실패하므로 치수를 생략해 크롤러가 직접 측정하게 둔다.
  const ogImageEntry =
    ogImage === groupBannerUrl
      ? { url: ogImage, width: 1200, height: 675, alt: post.title }
      : ogImage === "/bumangRoute53.png"
        ? { url: ogImage, width: 1200, height: 630, alt: post.title }
        : { url: ogImage, alt: post.title };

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
      images: [ogImage],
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
