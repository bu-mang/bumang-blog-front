import { Skeleton } from "@/components/ui/skeleton";
import { useTranslations } from "next-intl";

export default function SeriesSkeleton({ feed = false }: { feed?: boolean }) {
  const t = useTranslations("blog");
  return (
    <div role="status" className={feed ? "px-3" : "px-2"}>
      <span className="sr-only">{t("seriesLoading")}</span>
      <div aria-hidden className="motion-reduce:animate-none animate-pulse">
        {["w-4/5", "w-3/5", "w-2/3"].map((width) => (
          <div
            key={width}
            className={`flex items-center gap-2 ${feed ? "h-11" : "h-9"}`}
          >
            <Skeleton className={`animate-none h-3 ${feed ? "w-3" : "w-4"}`} />
            <Skeleton className={`animate-none h-3 ${width}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
