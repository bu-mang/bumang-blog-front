"use client";

import { PATHNAME } from "@/constants/routes/pathnameRoutes";
import type { BlogCardProps } from "./index";
import { cn } from "@/utils/cn";
import { typography } from "@/components/ui/typography";
import BlogItemImage from "./blogItemImage";
import { formatViewCount } from "@/utils/formatViewCount";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { Link } from "@/i18n/navigation";
import { LuEye, LuMoveRight } from "react-icons/lu";

export default function BlogThumbnailItem({
  thumbnailBadge,
  draftStatus,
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
  const contentStyle = cn(
    "line-clamp-1 flex-1 flex-nowrap",
    typography.preview,
  );
  const tagWrapperStyle = "flex flex-wrap gap-1 mt-1.5";
  const formattedDate = date && format(date, "yyyy.MM.dd.");

  return (
    <div className="group">
      {/* 이미지·제목·본문 → 글로 이동 */}
      <Link href={"/blog/" + id} className="block" onClick={handleNavigate}>
        {/* IMAGE */}
        <div className="relative aspect-video w-full cursor-pointer overflow-hidden [container-type:inline-size]">
          <BlogItemImage
            index={index}
            draftStatus={draftStatus}
            bodyLevel={bodyLevel}
            thumbnailUrl={thumbnailUrl}
            groupSlug={groupSlug}
            hideThumbnail={hideThumbnail}
            size={size}
            grid
          />
          {thumbnailBadge}
        </div>

        {/* TITLE */}
        <div className="mb-1 mt-2 text-primary group-hover:text-secondary">
          <div className={cn("flex-1 flex-wrap", typography.thumbnailTitle)}>
            {title}
          </div>
        </div>

        {/* CONTENT */}
        <div className={contentStyle}>{previewText}</div>
      </Link>

      {/* GROUP & CATEGORY → 필터 이동 (호버 언더라인) */}
      <div className={cn("mb-1.5 mt-3 flex flex-col", typography.postMeta)}>
        {categoryLabel && (
          <span className="line-clamp-1">
            {groupSlug != null ? (
              <Link
                href={`${PATHNAME.BLOG}?group=${groupSlug}`}
                className="hover:text-secondary hover:underline"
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
                className="hover:text-secondary hover:underline"
              >
                {categoryLabel}
              </Link>
            ) : (
              categoryLabel
            )}
          </span>
        )}
        <div className="flex flex-wrap items-center justify-between gap-1">
          {(formattedDate || view != null) && (
            <div className="flex items-center gap-1.5">
              {formattedDate && (
                <div
                  className={cn(
                    "shrink-0 tabular-nums",
                    authorRole === "guest" && "text-destructive",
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

          {bodyLevel === "public" && (
            <LuMoveRight
              size={10}
              className="animate-arrow text-tertiary opacity-0 transition-all duration-500 group-hover:opacity-100"
            />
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
              className="h-fit shrink-0 truncate rounded-3xs bg-muted px-1 py-0.5 text-xs font-normal text-on-muted shadow-sm transition-all hover:text-primary"
            >
              {tag.title}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
