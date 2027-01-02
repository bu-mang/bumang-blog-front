"use client";

import { Tag } from "@/components/common";
import type { BlogCardProps } from "./index";
import { cn } from "@/utils/cn";
import { typography } from "@/components/ui/typography";
import BlogItemImage from "./blogItemImage";
import { formatViewCount } from "@/utils/formatViewCount";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { Link } from "@/i18n/navigation";
import { LuEye, LuMoveRight } from "react-icons/lu";

export default function BlogListItem({
  thumbnailBadge,
  draftStatus,
  index,
  title,
  previewText,
  categoryLabel,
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
  isLastItem,

  view,
}: BlogCardProps) {
  const t = useTranslations("blog");
  const tagWrapperStyle = "flex flex-wrap gap-1 mt-1.5";
  const formattedDate = date && format(date, "yyyy. MM. dd.");

  return (
    <Link
      href={"/blog/" + id}
      className={cn(
        "group flex items-center justify-between gap-3 border-b py-4 md:gap-6",
        isLastItem && "border-b-0",
      )}
      onClick={handleNavigate}
    >
      <div className="min-w-0 flex-1 break-words">
        {/* TITLE */}
        <div className="flex items-center gap-1.5 font-medium text-primary group-hover:text-secondary">
          <div
            className={cn(
              typography.cardTitle,
              "min-w-0 transition-colors",
            )}
          >
            {title}
          </div>

          {bodyLevel === "public" && (
            <LuMoveRight className="animate-arrow text-tertiary opacity-0 transition-all duration-500 group-hover:opacity-100" />
          )}
        </div>

        {/* CONTENT */}
        <div
          className={cn(
            typography.preview,
            "flex-1 flex-nowrap",
            "line-clamp-2",
          )}
        >
          {previewText}
        </div>

        <div
          className={cn(
            "mt-3 flex flex-wrap items-center gap-x-3 gap-y-1",
            typography.listMeta,
          )}
        >
          {categoryLabel && (
            <span className="truncate">
              {groupLabel && groupLabel + ": "}
              {categoryLabel}
            </span>
          )}
          {formattedDate && <span className="truncate">{formattedDate}</span>}
          {view != null && (
            <span className="flex items-center gap-1">
              <LuEye size={12} />
              {formatViewCount(view, t("viewsUnderTen"))}
            </span>
          )}
        </div>

        {/* TAGS */}
        {tags.length > 0 && (
          <div className={cn(tagWrapperStyle, "mt-3 gap-2")}>
            {tags?.map((tag) => (
              <Tag
                key={tag.id}
                id={tag.id}
                title={tag.title}
                size={size}
                type="button"
                isActivated={false}
              />
            ))}
          </div>
        )}
      </div>

      {/* IMAGE */}
      <div className="relative flex aspect-video w-1/3 min-w-[120px] max-w-[240px] shrink-0 cursor-pointer items-center overflow-hidden [container-type:inline-size]">
        <BlogItemImage
          index={index}
          draftStatus={draftStatus}
          bodyLevel={bodyLevel}
          thumbnailUrl={thumbnailUrl}
          groupSlug={groupSlug}
          hideThumbnail={hideThumbnail}
        />
        {thumbnailBadge}
      </div>
    </Link>
  );
}
