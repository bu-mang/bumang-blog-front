import { Link } from "@/i18n/navigation";
import type { PublicEdition } from "@/services/api/blog/editions.server";
import { useLocale } from "next-intl";
import { BookOpen, ChevronDown } from "lucide-react";

export default function EditionLinks({
  postId,
  current,
  updatedAt,
  editions,
}: {
  postId: number;
  current: number;
  updatedAt?: string | null;
  editions: PublicEdition[];
}) {
  const ko = useLocale() === "ko";
  const date = new Intl.DateTimeFormat(ko ? "ko-KR" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Seoul",
  });
  const label = (n: number) => (ko ? n + "판" : "Edition " + n);
  const heading = (
    <span className="inline-flex flex-wrap items-center justify-center gap-x-2">
      <BookOpen size={15} aria-hidden />
      <span className="font-semibold text-foreground">{label(current)}</span>
      {updatedAt && (
        <span>
          {ko ? "최종 수정" : "Updated"}{" "}
          <time dateTime={updatedAt}>{date.format(new Date(updatedAt))}</time>
        </span>
      )}
    </span>
  );
  if (!editions.length)
    return (
      <div className="mb-8 text-center text-sm text-muted-foreground">
        {heading}
      </div>
    );
  return (
    <details className="group mx-auto mb-8 w-full max-w-xl rounded-xl border px-4 text-sm text-muted-foreground">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 py-3">
        {heading}
        <span className="inline-flex items-center gap-1 text-foreground">
          {ko ? "이전 판 읽기" : "Earlier editions"}{" "}
          <ChevronDown
            size={16}
            aria-hidden
            className="group-open:rotate-180"
          />
        </span>
      </summary>
      <ul className="divide-y border-t">
        {editions.map((e) => (
          <li key={e.editionNo}>
            <Link
              prefetch={false}
              className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3 hover:underline"
              href={`/blog/${postId}/editions/${e.editionNo}`}
            >
              <span className="font-medium text-foreground">
                {label(e.editionNo)}
              </span>
              <span className="min-w-0 flex-1 basis-48 break-words text-foreground">
                {e.title}
              </span>
              <span className="text-xs">
                {e.isBaseline && (ko ? "보관일 " : "Saved ")}
                {date.format(new Date(e.createdAt))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
