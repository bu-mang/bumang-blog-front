"use client";

import { ButtonBase, Tag } from "@/components/common";
import { RoleType } from "@/types";
import { TagCompactType } from "@/types/tag";
import { cn } from "@/utils/cn";
import { getThumbnailByGroup } from "@/utils/getThumnailByGroup";
import { formatViewCount } from "@/utils/formatViewCount";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { MouseEventHandler } from "react";
import { LuEye, LuLockKeyhole, LuMoveRight } from "react-icons/lu";

interface BlogListItemProps {
  index: number;
  id: number;
  title: React.ReactNode;
  previewText: React.ReactNode;
  categoryLabel: string;
  groupLabel: string;
  groupSlug: string | null;
  tags: TagCompactType[];
  date: string;
  thumbnailUrl: string | null;
  size?: "lg" | "sm";
  readPermisson: null | RoleType;
  handleNavigate: MouseEventHandler<HTMLAnchorElement>;

  author: string;
  authorRole: null | RoleType;
  view?: number;

  isLastItem?: boolean;
}

export default function BlogListItem({
  index,
  title,
  previewText,
  categoryLabel,
  groupLabel,
  groupSlug,
  tags,
  date,
  id,
  thumbnailUrl,
  size = "sm",
  readPermisson,
  handleNavigate,
  isLastItem,

  author,
  authorRole,
  view,
}: BlogListItemProps) {
  const t = useTranslations("blog");
  const tagWrapperStyle = "flex flex-wrap gap-1 mt-1.5";
  const formattedDate = format(date, "yyyy. MM. dd.");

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

          {!readPermisson && (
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

        <div className="mt-3 flex flex-wrap items-center gap-y-1">
          <div className="flex max-w-full flex-wrap gap-1 text-xs font-normal text-[#757579] dark:text-[#92929c]">
            <ButtonBase>
              <span className="truncate text-ellipsis">{groupLabel}:</span>
            </ButtonBase>

            <ButtonBase onClick={() => {}}>
              <span className="truncate text-ellipsis">{categoryLabel}</span>
            </ButtonBase>
          </div>

          <div className="mx-2.5 h-2.5 w-[1px] bg-gray-300" />

          <span className="truncate text-xs font-normal text-[#757579] dark:text-[#92929c]">
            {formattedDate}
          </span>

          <div className="mx-2.5 h-2.5 w-[1px] bg-gray-300" />

          <span className="flex items-center gap-1 text-xs font-normal text-[#757579] dark:text-[#92929c]">
            <LuEye size={12} />
            {formatViewCount(view, t("viewsUnderTen"))}
          </span>

          {readPermisson && (
            <div className="ml-1.5 flex items-center gap-0.5 transition-colors group-hover:text-destructive">
              <LuLockKeyhole
                size={10}
                className="transition-colors group-hover:text-destructive dark:text-gray-100"
              />
              <span className="text-xs font-normal capitalize text-muted-foreground transition-colors group-hover:text-destructive dark:text-gray-100">
                {readPermisson}
              </span>
            </div>
          )}
        </div>

        {/* TAGS */}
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
      </div>

      {/* IMAGE */}
      <div className="relative flex aspect-video w-1/3 max-w-[240px] shrink-0 cursor-pointer items-center overflow-hidden rounded-lg bg-secondary">
        <Image
          src={thumbnailUrl || getThumbnailByGroup(groupSlug, "blogItem")}
          alt="postImage"
          className="object-cover"
          sizes="(max-width: 768px) 300px, 400px"
          priority={index <= 6}
          fill
        />
      </div>
    </Link>
  );
}
