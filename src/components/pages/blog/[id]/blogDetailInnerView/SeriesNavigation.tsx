"use client";

import SeriesSkeleton from "@/components/pages/blog/SeriesSkeleton";
import MaskedPostTitle from "@/components/pages/blog/MaskedPostTitle";
import DraftStatusBadge from "@/components/pages/blog/DraftStatusBadge";
import { LuLayers } from "react-icons/lu";
import { ArrowLeft, ChevronDown, LockKeyhole } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { useBlogBack } from "@/hooks/useBlogBack";
import { useSeriesEpisodes } from "@/hooks/useSeriesEpisodes";
import { Link } from "@/i18n/navigation";
import type { PostListItemType } from "@/types";
import type { PostDetailResponseDto } from "@/types/dto/blog/[id]";
import { useCheckPermission } from "@/utils/canReadArticle";
import { cn } from "@/utils/cn";

function Episode({
  item,
  current,
}: {
  item: PostListItemType;
  current: boolean;
}) {
  const allowed = useCheckPermission(item.bodyLevel);
  const showTitle = item.visibility?.title ?? allowed;
  const t = useTranslations("alert.noPermission");
  const label = (
    <>
      <span className="w-4 shrink-0 text-center tabular-nums opacity-75">
        {item.episode}
      </span>
      <span className="line-clamp-2 min-w-0 break-words">
        <DraftStatusBadge
          status={item.draftStatus}
          className="mr-1.5 align-middle"
        />
        {showTitle ? item.title : <MaskedPostTitle />}
      </span>
    </>
  );
  const row = "flex items-baseline gap-2 rounded-md px-2 py-2";
  if (!allowed && !current) {
    return (
      <span
        className={cn(row, "text-muted-foreground")}
        title={t("desc") + item.bodyLevel}
      >
        {label}
        <LockKeyhole className="ml-auto shrink-0" size={12} aria-hidden />
        <span className="sr-only">{t("desc") + item.bodyLevel}</span>
      </span>
    );
  }
  return (
    <Link
      href={"/blog/" + item.id}
      prefetch={false}
      title={showTitle ? item.title : undefined}
      aria-current={current ? "page" : undefined}
      className={cn(
        row,
        "hover:bg-muted focus-visible:bg-muted",
        current
          ? "bg-secondary font-semibold text-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}

export default function SeriesNavigation({
  visibilityClass,
  post,
}: {
  visibilityClass: string;
  post: PostDetailResponseDto;
}) {
  const back = useBlogBack();
  const t = useTranslations("blogDetail");
  const blog = useTranslations("blog");
  const [open, setOpen] = useState(false);
  const id = useId();
  const list = useRef<HTMLOListElement>(null);
  const query = useSeriesEpisodes(post.seriesId, !!post.seriesId);
  const title = post.seriesTitle || post.seriesSlug || t("seriesContents");

  useEffect(() => {
    const container = list.current;
    const active = container?.querySelector<HTMLElement>(
      '[aria-current="page"]',
    );
    if (!container || !active) return;
    // 회차 목록만 움직이고 본문 스크롤 위치는 유지한다.
    const observer = new ResizeObserver(() => {
      container.toggleAttribute(
        "data-lenis-prevent",
        container.scrollHeight > container.clientHeight,
      );
      if (container.clientHeight) {
        container.scrollTop =
          active.offsetTop - (container.clientHeight - active.offsetHeight) / 2;
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [post.id, query.data]);

  return (
    <div className="col-span-full min-w-0 lg:col-span-2">
      <nav
        aria-label={t("postNavigation")}
        className={cn(
          "mb-4 flex min-w-0 flex-wrap items-center justify-between gap-2 text-sm lg:mb-0 lg:max-h-[calc(100dvh-88px)] lg:w-full lg:flex-col lg:flex-nowrap lg:items-start lg:justify-start lg:gap-4",
          post.seriesId != null &&
            "lg:pl-3 lg:before:absolute lg:before:inset-y-0 lg:before:left-0 lg:before:w-[2px] lg:before:bg-gradient-to-b lg:before:from-transparent lg:before:via-gray-50 lg:before:to-transparent",
          visibilityClass,
        )}
      >
        <button
          type="button"
          onClick={back}
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-md pl-2 pr-3 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft size={16} aria-hidden />
          {t("back")}
        </button>
        {post.seriesId != null && (
          <>
            <button
              type="button"
              className="flex min-h-10 min-w-0 flex-1 items-center justify-end gap-2 rounded-md px-2 hover:bg-muted lg:hidden"
              aria-controls={id}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              <LuLayers className="shrink-0" aria-hidden />
              <span className="truncate font-medium">{title}</span>
              <ChevronDown
                size={16}
                aria-hidden
                className={cn("shrink-0", open && "rotate-180")}
              />
            </button>
            <div
              id={id}
              className={cn(
                "relative min-h-0 w-full pt-3 before:absolute before:inset-x-0 before:top-0 before:h-[2px] before:bg-gradient-to-r before:from-transparent before:via-gray-50 before:to-transparent lg:flex lg:flex-col lg:pt-0 lg:before:hidden",
                !open && "hidden",
              )}
            >
              <h2
                className="mb-2 hidden shrink-0 items-start gap-2 px-2 font-medium lg:flex"
                title={title}
              >
                <LuLayers className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span className="line-clamp-2">{title}</span>
              </h2>
              {query.data?.length ? (
                <ol
                  ref={list}
                  aria-label={title}
                  className="relative max-h-[45dvh] overflow-y-auto data-[lenis-prevent]:overscroll-y-contain lg:max-h-80 lg:min-h-0"
                >
                  {query.data.map((item) => (
                    <li key={item.id}>
                      <Episode item={item} current={item.id === post.id} />
                    </li>
                  ))}
                </ol>
              ) : query.isFetching || query.isPending ? (
                <SeriesSkeleton />
              ) : (
                <div role="alert" className="px-2">
                  <p>{blog("seriesError")}</p>
                  <button
                    type="button"
                    className="py-2 underline"
                    onClick={() => void query.refetch()}
                  >
                    {blog("seriesRetry")}
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </nav>
    </div>
  );
}
