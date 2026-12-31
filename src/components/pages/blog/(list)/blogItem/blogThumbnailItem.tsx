"use client";

import { PATHNAME } from "@/constants/routes/pathnameRoutes";
import type { BlogCardProps } from "./index";
import { cn } from "@/utils/cn";
import BlogItemImage from "./blogItemImage";
import { formatViewCount } from "@/utils/formatViewCount";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { Link } from "@/i18n/navigation";
import { LuEye, LuLockKeyhole, LuMoveRight } from "react-icons/lu";

export default function BlogThumbnailItem({
  index,
  title,
  previewText,
  categoryLabel,
  categorySlug,
  groupLabel,
  groupSlug,
  tags,
  createdAt: date,
  hideThumbnail,
  id,
  thumbnailUrl,
  size = "sm",
  bodyLevel,
  handleNavigate,
  authorRole,
  view,
}: BlogCardProps) {
  const t = useTranslations("blog");
  const contentStyle =
    "line-clamp-1 flex-1 flex-nowrap text-sm font-normal text-foreground/75";
  const tagWrapperStyle = "flex flex-wrap gap-1 mt-1.5";
  const formattedDate = date && format(date, "yyyy.MM.dd.");

  return (
    <div className="group">
      {/* 이미지·제목·본문 → 글로 이동 */}
      <Link href={"/blog/" + id} className="block" onClick={handleNavigate}>
        {/* IMAGE */}
        <div className="relative aspect-video w-full cursor-pointer overflow-hidden rounded-lg bg-secondary">
          <BlogItemImage
            index={index}
            thumbnailUrl={thumbnailUrl}
            groupSlug={groupSlug}
            hideThumbnail={hideThumbnail}
            grid
          />
        </div>

        {/* TITLE */}
        <div className="mb-1 mt-2 group-hover:text-gray-500 dark:text-gray-50 dark:group-hover:text-white">
          <div
            className={"flex-1 flex-wrap text-base font-medium leading-tight"}
          >
            {title}
          </div>
        </div>

        {/* CONTENT */}
        <div className={contentStyle}>{previewText}</div>
      </Link>

      {/* GROUP & CATEGORY → 필터 이동 (호버 언더라인) */}
      <div className="mb-1.5 mt-3 flex flex-col text-xs font-normal text-[#757579] dark:text-[#92929c]">
        {categoryLabel && (
          <span className="line-clamp-1">
            {groupSlug != null ? (
              <Link
                href={`${PATHNAME.BLOG}?group=${groupSlug}`}
                className="hover:text-gray-500 hover:underline"
              >
                {groupLabel}
              </Link>
            ) : (
              groupLabel
            )}
            {groupLabel && ": "}
            {categorySlug != null ? (
              <Link
                href={`${PATHNAME.BLOG}?category=${categorySlug}`}
                className="hover:text-gray-500 hover:underline"
              >
                {categoryLabel}
              </Link>
            ) : (
              categoryLabel
            )}
          </span>
        )}
        <div
          className={cn(
            "flex flex-wrap items-center gap-1",
            bodyLevel === "public" && "justify-between",
          )}
        >
          {(formattedDate || view != null) && (
            <div className="flex items-center gap-1.5">
              {formattedDate && (
                <div
                  className={cn(
                    "shrink-0 tabular-nums",
                    authorRole === "guest" && "text-red-400",
                  )}
                >
                  {authorRole === "guest" ? `deleted at 00:00` : formattedDate}
                </div>
              )}

              {view != null && (
                <span className="flex items-center gap-1 tabular-nums">
                  <LuEye size={11} />
                  {formatViewCount(view, t("viewsUnderTen"))}
                </span>
              )}
            </div>
          )}

          {/* 잠금 */}
          {bodyLevel === "public" ? (
            <LuMoveRight
              size={10}
              className="animate-arrow text-gray-200 opacity-0 transition-all duration-500 group-hover:opacity-100"
            />
          ) : (
            <div className="flex items-center gap-0.5 transition-colors group-hover:text-destructive">
              <LuLockKeyhole
                size={10}
                className="my-1.5 text-gray-200 transition-colors group-hover:text-destructive"
              />
              <span className="capitalize transition-colors group-hover:text-destructive">
                {bodyLevel}
              </span>
            </div>
          )}
        </div>
      </div>
      {/* TAGS → 필터 이동 (호버 배경·글자 진하게) */}
      {tags.length > 0 && (
        <div className={tagWrapperStyle}>
          {tags?.map((tag) => (
            <Link
              key={tag.id}
              href={`${PATHNAME.BLOG}?tag=${tag.slug}`}
              className="h-fit shrink-0 truncate rounded-3xs bg-gray-1 px-1 py-0.5 text-xs font-normal text-gray-200 shadow-sm transition-all hover:bg-gray-5 hover:text-gray-500 dark:bg-gray-700 dark:hover:bg-gray-600 dark:hover:text-white"
            >
              {tag.title}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
