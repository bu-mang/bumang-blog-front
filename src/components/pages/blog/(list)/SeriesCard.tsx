"use client";

import SeriesSkeleton, {
  SERIES_THUMBNAIL_GRID,
} from "@/components/pages/blog/SeriesSkeleton";
import { useSeriesEpisodes } from "@/hooks/useSeriesEpisodes";
import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { LuChevronDown, LuLayers } from "react-icons/lu";
import type { PostListItemType } from "@/types";
import type { SeriesLayout } from "@/constants/blogSeries";
import { getThumbnailByGroup } from "@/utils/getThumnailByGroup";
import { cn } from "@/utils/cn";
import BlogItem from "./blogItem";
import { FEED_IMAGE_SIZES } from "./blogItem/blogItemImage";
import styles from "./blogItem/CardBadge.module.css";
import { useSeriesLoading, useSeriesMotion } from "./useSeriesMotion";

interface Props {
  cover: PostListItemType;
  count: number;
  episodes: PostListItemType[];
  view: "list" | "thumbnail";
  index: number;
  last: boolean;
  layout: SeriesLayout;
}

export default function SeriesCard({
  cover,
  episodes: pageEpisodes,
  count: total,
  view,
  index,
  last,
  layout,
}: Props) {
  const t = useTranslations("blog");
  const toggle = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const inline = layout === "inline";
  const { card, panel, open, visible, restore, toggleOpen } =
    useSeriesMotion(inline);
  const expandedInline = inline && visible;
  const list = useRef<HTMLOListElement>(null);
  const { seriesId } = cover;
  const restoredTop = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (
      process.env.NODE_ENV === "development" &&
      seriesId &&
      location.hash === `#series-${seriesId}`
    ) {
      restore();
      toggle.current?.scrollIntoView({ block: "center" });
      return;
    }
    const saved = history.state?.blogFeed;
    if (!seriesId || total < 2 || saved?.href !== location.href) return;
    const top = saved.expanded[seriesId];
    if (typeof top === "number") {
      restoredTop.current = top;
      restore();
    }
  }, [seriesId, total, restore]);
  const query = useSeriesEpisodes(seriesId, open && total > 1);
  const episodes = seriesId ? query.data : pageEpisodes;
  const count = total > 1 && episodes?.length ? episodes.length : total;
  const grid = view === "thumbnail";
  const loading =
    visible &&
    !!seriesId &&
    !episodes?.length &&
    (query.isPending || query.isFetching);
  const { placeholder, fading } = useSeriesLoading(loading, open, inline, list);

  useEffect(() => {
    if (!open || !episodes || restoredTop.current === undefined) return;
    const frame = requestAnimationFrame(() => {
      if (list.current) list.current.scrollTop = restoredTop.current ?? 0;
      restoredTop.current = undefined;
    });
    return () => cancelAnimationFrame(frame);
  }, [open, episodes]);

  // 카드 높이와 열 수가 뷰포트에 따라 달라지므로 다섯째 행의 중간을 측정한다.
  useLayoutEffect(() => {
    const element = list.current;
    if (!inline || !open || !element || !episodes) return;
    const items = Array.from(element.children) as HTMLElement[];
    const measure = () => {
      const rows = items.filter(
        (item, i) => !i || item.offsetTop !== items[i - 1].offsetTop,
      );
      const fifth = rows[4];
      element.toggleAttribute("data-lenis-prevent", !!fifth);
      element.style.maxHeight = fifth
        ? `${fifth.offsetTop + fifth.offsetHeight / 2}px`
        : "";
    };
    measure();
    const observer = new ResizeObserver(measure);
    items.slice(0, 15).forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [inline, open, episodes, grid]);

  function post(
    item: PostListItemType,
    compact = false,
    isLast = last,
    part?: number,
  ) {
    return (
      <BlogItem
        {...item}
        index={index}
        isLastItem={isLast}
        itemViewType={view}
        compact={compact}
        thumbnailBadge={
          inline && part ? (
            <span
              className={cn(
                styles.series,
                "pointer-events-none bg-black/75 font-semibold tabular-nums",
              )}
            >
              {t("seriesPart", { number: part })}
            </span>
          ) : undefined
        }
      />
    );
  }

  if (total === 1) return post(cover);

  const seriesName = cover.seriesTitle || cover.seriesSlug;
  const showLabel = t("seriesShow", { count });
  const trigger = {
    "aria-controls": panelId,
    "aria-expanded": open,
    "aria-label":
      seriesName + " · " + (open ? t("seriesCollapse", { count }) : showLabel),
    onClick: () => {
      toggle.current?.focus({ preventScroll: true });
      restoredTop.current = undefined;
      toggleOpen();
    },
  };

  return (
    <section
      ref={card}
      className={cn(
        "relative min-w-0 self-start",
        expandedInline && [
          styles.expanded,
          "col-span-full rounded-xl border bg-secondary/30 p-3 md:p-5",
        ],
      )}
    >
      {!expandedInline && (
        <>
          {grid && cover.visibility?.thumbnail !== false && (
            <div
              className="pointer-events-none absolute inset-x-0 top-0 aspect-video"
              aria-hidden
            >
              {/* 같은 최적화 URL을 재사용해 커버 가장자리의 색을 반영한다. */}
              {[...(count > 2 ? [2] : []), 1].map((depth) => (
                <span
                  key={depth}
                  className={cn(
                    "absolute h-4 overflow-hidden rounded-t-lg bg-secondary",
                    depth === 2
                      ? "inset-x-[6%] -top-2.5"
                      : "inset-x-[3%] -top-1.5",
                  )}
                >
                  <Image
                    src={
                      cover.thumbnailUrl ||
                      getThumbnailByGroup(
                        cover.visibility?.category === false
                          ? null
                          : cover.groupSlug,
                        "blogItem",
                      )
                    }
                    alt=""
                    sizes={FEED_IMAGE_SIZES}
                    fill
                    className={cn(
                      "scale-125 object-cover blur-md",
                      depth === 2 ? "opacity-40" : "opacity-80",
                    )}
                  />
                </span>
              ))}
            </div>
          )}
          {post(cover)}
          {grid && (
            <div className="pointer-events-none absolute inset-x-0 top-0 aspect-video [container-type:inline-size]">
              <button
                type="button"
                {...trigger}
                className={cn(
                  styles.series,
                  "pointer-events-auto flex min-h-6 items-center gap-1 bg-black/80 font-normal hover:bg-black",
                )}
              >
                <LuLayers aria-hidden />
                {t("seriesCount", { count })}
              </button>
            </div>
          )}
        </>
      )}
      <div
        className={
          expandedInline ? undefined : "mt-2 rounded-lg bg-secondary/60"
        }
      >
        <button
          type="button"
          ref={toggle}
          {...trigger}
          className={cn(
            "flex w-full items-center gap-1 rounded-lg py-2 pl-3 pr-2 text-left text-sm font-medium transition-colors duration-200 ease-in-out hover:bg-secondary motion-reduce:transition-none md:gap-2 md:pr-3",
            expandedInline && "mb-3",
          )}
        >
          <LuLayers className="w-4 shrink-0" aria-hidden />
          <span className="min-w-0 truncate" title={seriesName ?? undefined}>
            {seriesName}
          </span>
          <LuChevronDown
            aria-hidden
            className={cn(
              "ml-auto shrink-0 transition-transform duration-300 ease-in-out motion-reduce:transition-none",
              open && "rotate-180",
            )}
          />
        </button>
        <div
          ref={panel}
          id={panelId}
          hidden={!visible}
          aria-hidden={!open}
          className={cn("relative", !inline && "pb-2")}
        >
          {(loading || (fading && visible && !!episodes?.length)) && (
            <div
              ref={placeholder}
              aria-hidden={!loading}
              className={
                loading
                  ? undefined
                  : "pointer-events-none absolute inset-x-0 top-0"
              }
            >
              <SeriesSkeleton
                variant={inline ? view : "accordion"}
                count={Math.min(3, total)}
                withTags={
                  inline && pageEpisodes.some((item) => item.tags.length > 0)
                }
              />
            </div>
          )}
          {visible && !episodes?.length && !loading && (
            <div role="alert" className="p-3 text-sm">
              {t("seriesError")}
              <button
                type="button"
                className="ml-2 underline"
                disabled={query.isFetching}
                onClick={() => void query.refetch()}
              >
                {t("seriesRetry")}
              </button>
            </div>
          )}
          {visible && !!episodes?.length && (
            <ol
              ref={list}
              data-series-accordion={!inline ? "" : undefined}
              data-series-id={open ? seriesId : undefined}
              // 긴 목차는 Lenis가 휠을 가로채지 않도록 브라우저에 맡긴다.
              data-lenis-prevent={
                !inline && episodes.length > 4 ? "" : undefined
              }
              tabIndex={0}
              aria-label={seriesName ?? showLabel}
              className={cn(
                "relative overflow-y-auto [scrollbar-width:none] data-[lenis-prevent]:overscroll-y-contain [&::-webkit-scrollbar]:hidden",
                inline && grid && SERIES_THUMBNAIL_GRID,
                !inline && "max-h-[12.375rem] px-2 [&>li]:h-11",
              )}
            >
              {episodes.map((item, i) => (
                <li key={item.id} className="min-w-0">
                  {post(item, !inline, i === count - 1, item.episode ?? i + 1)}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
