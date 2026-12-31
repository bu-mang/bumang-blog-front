"use client";

import { Tag } from "@/components/common";
import type { BlogCardProps } from "./index";
import { cn } from "@/utils/cn";
import BlogItemImage from "./blogItemImage";
import { formatViewCount } from "@/utils/formatViewCount";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { Link } from "@/i18n/navigation";
import { LuEye, LuLockKeyhole, LuMoveRight } from "react-icons/lu";

export default function BlogListItem({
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
        <div className="flex items-center gap-1.5 font-medium group-hover:text-gray-500">
          <div
            className={cn(
              "min-w-0 font-medium",
              "text-base transition-colors dark:text-gray-100 dark:group-hover:text-white",
            )}
          >
            {title}
          </div>

          {bodyLevel === "public" && (
            <LuMoveRight className="animate-arrow text-gray-200 opacity-0 transition-all duration-500 group-hover:opacity-100" />
          )}
        </div>

        {/* CONTENT */}
        <div
          className={cn(
            "flex-1 flex-nowrap text-sm font-normal text-foreground/75",
            "line-clamp-2",
          )}
        >
          {previewText}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          {categoryLabel && (
            <span className="truncate text-xs text-muted-foreground">
              {groupLabel && groupLabel + ": "}
              {categoryLabel}
            </span>
          )}
          {formattedDate && (
            <span className="truncate text-xs text-muted-foreground">
              {formattedDate}
            </span>
          )}
          {view != null && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <LuEye size={12} />
              {formatViewCount(view, t("viewsUnderTen"))}
            </span>
          )}

          {bodyLevel !== "public" && (
            <div className="ml-1.5 flex items-center gap-0.5 transition-colors group-hover:text-destructive">
              <LuLockKeyhole
                size={10}
                className="transition-colors group-hover:text-destructive dark:text-gray-100"
              />
              <span className="text-xs font-normal capitalize text-muted-foreground transition-colors group-hover:text-destructive dark:text-gray-100">
                {bodyLevel}
              </span>
            </div>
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
      <div className="relative flex aspect-video w-1/3 max-w-[240px] shrink-0 cursor-pointer items-center overflow-hidden rounded-lg bg-secondary">
        <BlogItemImage
          index={index}
          thumbnailUrl={thumbnailUrl}
          groupSlug={groupSlug}
          hideThumbnail={hideThumbnail}
        />
      </div>
    </Link>
  );
}
