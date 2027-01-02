"use client";

import { Pagenation, LabelWithUtil } from "@/components/common";
import SeriesCard from "./SeriesCard";
import { groupPage } from "./series";
import { useSeriesLayout } from "@/contexts/BlogAppearance";

import { PaginatedResponseDto, PostListItemType } from "@/types";
import { useTranslations } from "next-intl";
import { cn } from "@/utils/cn";

import { LuCircleAlert } from "react-icons/lu";
import { useAuth } from "@/contexts/AuthContext";
import { BlogItemFallback } from "./blogItem";
import { PagenationFallback } from "@/components/common/pageNation";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, type MouseEvent } from "react";
import { useHeaderStore } from "@/store/header";
import { useSearchParams } from "next/navigation";

interface BlogListViewProps {
  allPosts: null | PaginatedResponseDto<PostListItemType>;
  itemViewType: "list" | "thumbnail";
  group?: string;
  category?: string;
  postType?: string;
  tag?: string | string[];

  pageIndex: number;
  pageSize: number;
}

export default function BlogInner({
  allPosts,
  itemViewType,
  group,
  category,
  postType,
  tag,

  pageIndex,
  pageSize,
}: BlogListViewProps) {
  const { user } = useAuth();

  const setDefaultSetting = useHeaderStore((state) => state.setDefaultSetting);
  useEffect(() => {
    setDefaultSetting();
    // eslint-disable-next-line
  }, []);

  // 쿼리스트링에 에러가 있을 시 처리
  const params = useSearchParams();
  useEffect(() => {
    const errorType = params.get("error");

    if (errorType === "unauthorized") {
      //
    }
    // eslint-disable-next-line
  }, []);

  if (!allPosts && !user) {
    return <BlogListFallback itemViewType={itemViewType} />;
  }

  return (
    <BlogListView
      allPosts={allPosts}
      itemViewType={itemViewType}
      group={group}
      category={category}
      postType={postType}
      tag={tag}
      pageIndex={pageIndex}
      pageSize={pageSize}
    />
  );
}

// 목록의 방문 기록에만 붙여 같은 주소로 새로 진입한 경우와 구분한다.
function rememberFeed(event: MouseEvent<HTMLDivElement>) {
  if (
    event.button ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  const link = event.target instanceof Element && event.target.closest("a");
  if (!link || !/\/blog\/\d+\/?$/.test(link.pathname)) return;
  const expanded: Record<string, number> = {};
  event.currentTarget
    .querySelectorAll<HTMLElement>("ol[data-series-id]")
    .forEach((list) => {
      expanded[list.dataset.seriesId!] = list.scrollTop;
    });
  history.replaceState(
    {
      ...history.state,
      blogFeed: {
        href: location.href,
        y: window.scrollY,
        expanded,
      },
    },
    "",
  );
}

function BlogListView({
  allPosts,
  group,
  category,
  itemViewType,
  postType,
  tag,
}: BlogListViewProps) {
  const t = useTranslations("blog");
  const seriesLayout = useSeriesLayout();
  useEffect(() => {
    const saved = history.state?.blogFeed;
    if (saved?.href !== location.href) return;
    const frame = requestAnimationFrame(() => window.scrollTo(0, saved.y));
    return () => cancelAnimationFrame(frame);
  }, []);
  const cards = groupPage(
    allPosts?.data ?? [],
    !(group || category || tag || postType),
  );

  return (
    <div className="col-span-full h-fit md:col-span-3">
      {/*  */}
      <LabelWithUtil
        isTag={typeof tag !== "undefined"}
        title={
          allPosts?.subject ||
          postType ||
          (allPosts?.totalCount ? "All" : "unknown")
        }
        amount={allPosts?.totalCount ?? 0}
        itemViewType={itemViewType}
      />

      <div
        onClickCapture={rememberFeed}
        className={cn(
          "col-span-full",
          itemViewType === "thumbnail" &&
            allPosts &&
            "grid grid-cols-2 gap-x-[1.5vw] gap-y-[2.5vw] md:grid-cols-3",
        )}
      >
        {/* BLOGITEMS */}
        {cards.length ? (
          cards.map(({ cover, episodes, count }, index) => (
            <SeriesCard
              key={[count, ...episodes.map((post) => post.id)].join("-")}
              count={count}
              cover={cover}
              episodes={episodes}
              index={index}
              last={index === cards.length - 1}
              view={itemViewType}
              layout={seriesLayout}
            />
          ))
        ) : (
          <div
            className={
              "col-span-4 mb-5 flex h-80 flex-col items-center justify-center py-10 text-gray-200"
            }
          >
            <LuCircleAlert size={24} className="mb-1" />
            <span className="text-lg font-semibold">{t("noPost.title")}</span>
            <span>{t("noPost.desc")}</span>
          </div>
        )}

        {/* PAGE-NATION */}
        <div className="col-span-full mt-5 scale-75 md:col-span-3 md:scale-100">
          <Pagenation
            pageSize={allPosts?.pageSize ?? 12}
            totalCount={allPosts?.totalCount ?? 1}
            currentPage={allPosts?.currentPage ?? 1}
          />
        </div>
      </div>
    </div>
  );
}

interface BlogListFallbackProps {
  itemViewType: "list" | "thumbnail";
}

function BlogListFallback({ itemViewType }: BlogListFallbackProps) {
  const arr = Array.from({ length: 12 }, (_, i) => i + 1);
  return (
    <div className="col-span-full grid h-fit grid-cols-3 gap-x-[1.5vw] md:col-span-3">
      <Skeleton
        className={cn("h-8 w-24", itemViewType === "thumbnail" && "mb-5")}
      />
      <div
        className={cn(
          "col-span-full",
          itemViewType === "thumbnail" &&
            "grid grid-cols-2 gap-x-[1.5vw] gap-y-[4.5vw] md:grid-cols-3",
        )}
      >
        {/* BLOGITEMS */}
        {arr.map((key) => (
          <BlogItemFallback key={key} itemViewType={itemViewType} />
        ))}

        {/* PAGE-NATION */}
        <div className="col-span-full scale-75 md:col-span-3 md:scale-100">
          <PagenationFallback />
        </div>
      </div>
    </div>
  );
}
