import { useLocale } from "next-intl";
import type { DraftStatus } from "@/services/api/blog/drafts";
import { cn } from "@/utils/cn";
import { readerDraftBadge } from "@/utils/postVisibility";

// 작성자가 글에 붙인 표시다. 발행 여부나 읽기 권한을 판정하지 않는다.
export default function DraftStatusBadge({
  status,
  className,
}: {
  status?: DraftStatus | null;
  className?: string;
}) {
  const ko = useLocale() === "ko";
  const label = readerDraftBadge(status, ko);
  if (!label) return null;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-2xs font-semibold leading-4",
        status === "DRAFT" &&
          "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200",
        status === "READY" &&
          "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200",
        className,
      )}
    >
      {label}
    </span>
  );
}
