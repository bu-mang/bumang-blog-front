import { typography } from "@/components/ui/typography";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import ArchivedBody from "@/components/pages/blog/[id]/blogDetailInnerView/ArchivedBody";
import { getPublicEdition } from "@/services/api/blog/editions.server";
import { postAlternates, type BlogLocale } from "@/utils/blogSeo";

type Params = { locale: BlogLocale; id: string; edition: string };

function resolveEdition({ id, edition }: Params) {
  if (
    ![id, edition].every(
      (n) => /^[1-9]\d{0,9}$/.test(n) && Number(n) <= 2147483647,
    )
  )
    notFound();
  return getPublicEdition(Number(id), Number(edition));
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const item = await resolveEdition(params);
  return {
    title: item
      ? item.title +
        (params.locale === "ko"
          ? ` · ${item.editionNo}판`
          : ` · Edition ${item.editionNo}`)
      : undefined,
    robots: { index: false, follow: true },
    alternates: postAlternates(Number(params.id), params.locale),
  };
}

export default async function ArchivedEdition({ params }: { params: Params }) {
  const item = await resolveEdition(params);
  if (!item) notFound();
  const ko = params.locale === "ko";
  const currentHref = `/blog/${item.postId}`;
  return (
    <article className="col-span-full mb-16 min-w-0 lg:col-start-3 lg:col-end-9">
      <header className="mb-9">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted px-5 py-4 text-sm">
          <span>
            {ko
              ? `이 글은 이전 판입니다 (${item.editionNo}판).`
              : `You are reading an earlier edition (${item.editionNo}).`}
          </span>
          <Link
            prefetch={false}
            href={currentHref}
            className="font-semibold underline underline-offset-4"
          >
            {ko
              ? `최신 ${item.currentEdition}판 읽기`
              : `Read edition ${item.currentEdition}`}{" "}
            →
          </Link>
        </div>
        <h1 className={`mb-4 ${typography.postTitle}`}>
          {item.title}
        </h1>
        <p className={typography.detailMeta}>
          {item.isBaseline
            ? ko
              ? "보관일"
              : "Saved"
            : ko
              ? "발행일"
              : "Published"}{" "}
          <time dateTime={item.createdAt}>
            {new Date(item.createdAt).toLocaleDateString(
              ko ? "ko-KR" : "en-US",
              { timeZone: "Asia/Seoul", dateStyle: "long" },
            )}
          </time>
        </p>
      </header>
      <ArchivedBody key={item.editionNo} content={item.content} />
      <footer className="mt-12 border-t pt-6">
        <Link
          prefetch={false}
          href={currentHref}
          className="underline underline-offset-4"
        >
          {ko ? "현재 글과 댓글 보기" : "Latest article and comments"} →
        </Link>
      </footer>
    </article>
  );
}
