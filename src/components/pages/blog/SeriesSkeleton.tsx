import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/utils/cn";
import { useTranslations } from "next-intl";

export const SERIES_THUMBNAIL_GRID = "grid grid-cols-2 gap-4 md:grid-cols-3";

interface Props {
  variant?: "accordion" | "thumbnail" | "list";
  count?: number;
  withTags?: boolean;
}

type ItemProps = { width: string; withTags: boolean };

function Thumbnail({ width, withTags }: ItemProps) {
  return (
    <div className="min-w-0">
      <Skeleton className="animate-none aspect-video w-full rounded-lg" />
      <div className="mb-1 mt-2 space-y-1 py-0.5">
        <Skeleton className={cn("animate-none h-4", width)} />
        <Skeleton className="animate-none h-4 w-1/2 md:hidden" />
      </div>
      <div className="py-1">
        <Skeleton className="animate-none h-3 w-full" />
      </div>
      <div className="mb-1.5 mt-3 space-y-1.5 py-[3px]">
        <Skeleton className="animate-none h-2.5 w-1/2" />
        <Skeleton className="animate-none h-2.5 w-2/5" />
      </div>
      {withTags && <Skeleton className="animate-none h-5 w-1/4" />}
    </div>
  );
}

function ListItem({ width, withTags }: ItemProps) {
  return (
    <div className="flex items-center justify-between gap-3 border-b py-4 last:border-b-0 md:gap-6">
      <div className="min-w-0 flex-1">
        <div className="py-1">
          <Skeleton className={cn("animate-none h-4", width)} />
        </div>
        <div className="space-y-2 py-1">
          <Skeleton className="animate-none h-3 w-full" />
          <Skeleton className="animate-none h-3 w-3/4" />
        </div>
        <div className="mt-3 flex h-4 items-center gap-3">
          <Skeleton className="animate-none h-2.5 w-1/3" />
          <Skeleton className="animate-none h-2.5 w-1/4" />
        </div>
        {withTags && <Skeleton className="animate-none mt-3 h-5 w-16" />}
      </div>
      <Skeleton className="animate-none aspect-video w-1/3 min-w-[120px] max-w-[240px] shrink-0 rounded-lg" />
    </div>
  );
}

export default function SeriesSkeleton({
  variant,
  count = 3,
  withTags = false,
}: Props) {
  const t = useTranslations("blog");
  const accordion = variant === "accordion";
  return (
    <div role="status" className={cn((accordion || !variant) && "px-2")}>
      <span className="sr-only">{t("seriesLoading")}</span>
      <div
        aria-hidden
        className={cn(
          "motion-safe:animate-pulse",
          variant === "thumbnail" && SERIES_THUMBNAIL_GRID,
        )}
      >
        {["w-4/5", "w-3/5", "w-2/3"].slice(0, count).map((width) => {
          if (variant === "thumbnail")
            return <Thumbnail key={width} width={width} withTags={withTags} />;
          if (variant === "list")
            return <ListItem key={width} width={width} withTags={withTags} />;
          return (
            <div
              key={width}
              className={cn(
                "flex items-center gap-2",
                accordion ? "h-11 gap-1 pl-1 pr-2 md:gap-2" : "h-9",
              )}
            >
              <Skeleton className="animate-none h-3 w-4" />
              <Skeleton className={cn("animate-none h-3", width)} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
