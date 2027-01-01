"use client";

import { PATHNAME } from "@/constants/routes/pathnameRoutes";
import type { PostListItemType } from "@/types";
import { useCheckPermission } from "@/utils/canReadArticle";
import { Link, useRouter } from "@/i18n/navigation";
import { MouseEventHandler } from "react";
import { toast } from "react-toastify";
import { useTranslations } from "next-intl";
import CustomNotification from "@/components/common/customNotification";
import { Skeleton } from "@/components/ui/skeleton";
import MaskedPostTitle from "@/components/pages/blog/MaskedPostTitle";
import DraftStatusBadge from "@/components/pages/blog/DraftStatusBadge";
import BlogListItem from "./blogListItem";
import BlogThumbnailItem from "./blogThumbnailItem";

interface BlogItemProps extends PostListItemType {
  compact?: boolean;
  index: number;
  itemViewType: "thumbnail" | "list";
  size?: "lg" | "sm";
  isLastItem?: boolean;
}

export interface BlogCardProps
  extends Omit<
    BlogItemProps,
    | "title"
    | "previewText"
    | "itemViewType"
    | "visibility"
    | "compact"
    | "categoryId"
    | "groupId"
  > {
  title: React.ReactNode;
  previewText: React.ReactNode;
  hideThumbnail: boolean;
  handleNavigate: MouseEventHandler<HTMLAnchorElement>;
}

const BlogItem = ({
  compact,
  episode,
  draftStatus,
  index,
  title,
  previewText,
  categoryLabel,
  categorySlug,
  groupLabel,
  groupSlug,
  author,
  authorRole,
  tags,
  createdAt,
  id,
  thumbnailUrl,
  itemViewType,
  size = "sm",
  bodyLevel,
  visibility,
  view,
  isLastItem,
}: BlogItemProps) => {
  const t = useTranslations("alert");

  // 권한 체크 및 네비게이팅 막기
  const canRead = useCheckPermission(bodyLevel);
  const showTitle = visibility?.title ?? canRead;
  const showPreview = visibility?.preview ?? canRead;
  const displayTitle = showTitle ? title : <MaskedPostTitle />;
  const router = useRouter();

  if (visibility?.listed === false) return null;

  const handleNavigate: MouseEventHandler<HTMLAnchorElement> = (e) => {
    if (!canRead) {
      e.preventDefault();

      toast(CustomNotification, {
        data: {
          title: t("noPermission.title"),
          content: t("noPermission.desc") + ` ${bodyLevel}`,
          onClick: () => router.push(PATHNAME.LOGIN),
          buttonText: t("noPermission.buttonText"),
        },
        ariaLabel: t("noPermission.ariaLabel"),
        autoClose: 5000,
      });
      return;
    }
  };

  if (compact) {
    return (
      <Link
        href={"/blog/" + id}
        prefetch={false}
        onClick={handleNavigate}
        className="group/episode flex h-full items-center gap-1 rounded-md pl-1 pr-2 text-sm font-normal transition-colors duration-150 hover:bg-foreground/10 focus-visible:bg-foreground/10 active:bg-foreground/15 motion-reduce:transition-none md:gap-2"
      >
        <span className="w-4 shrink-0 text-right text-xs font-normal tabular-nums text-[#757579] dark:text-[#92929c]">
          {episode}
        </span>
        <span
          className="min-w-0 flex-1 truncate text-foreground/75 transition-colors duration-150 group-hover/episode:text-foreground group-focus-visible/episode:text-foreground motion-reduce:transition-none"
          title={showTitle ? title : undefined}
        >
          {displayTitle}
          {bodyLevel !== "public" && " · " + bodyLevel}
        </span>
        <DraftStatusBadge status={draftStatus} />
      </Link>
    );
  }

  const commonProps = {
    index,
    id,
    title: (
      <>
        <DraftStatusBadge
          status={draftStatus}
          className="mr-1.5 align-middle"
        />
        {displayTitle}
      </>
    ),
    previewText: showPreview ? (
      previewText
    ) : (
      <span className="audience-blocked inline-block" aria-hidden="true">
        {t("noPermission.maskedPreview")}
      </span>
    ),
    categoryLabel: visibility?.category === false ? null : categoryLabel,
    categorySlug: visibility?.category === false ? null : categorySlug,
    groupLabel: visibility?.category === false ? null : groupLabel,
    groupSlug: visibility?.category === false ? null : groupSlug,
    tags: visibility?.tags === false ? [] : tags,
    createdAt: visibility?.date === false ? null : createdAt,
    hideThumbnail: visibility?.thumbnail === false,
    thumbnailUrl: visibility?.thumbnail === false ? null : thumbnailUrl,
    size,
    bodyLevel,
    handleNavigate,
    author,
    authorRole,
    view: visibility?.views === false ? null : view,
  };

  switch (itemViewType) {
    case "list":
      return <BlogListItem {...commonProps} isLastItem={isLastItem} />;

    case "thumbnail":
    default:
      return <BlogThumbnailItem {...commonProps} />;
  }
};

export default BlogItem;

interface BlogItemFallbackProps {
  itemViewType: "thumbnail" | "list";
}

export function BlogItemFallback({ itemViewType }: BlogItemFallbackProps) {
  switch (itemViewType) {
    case "thumbnail":
      return (
        <div className="group">
          {/* IMAGE */}
          <div className="relative aspect-video w-full cursor-pointer overflow-hidden rounded-lg">
            <Skeleton className="h-full w-full" />
          </div>

          {/* TITLE */}
          <div className="mb-1 mt-2.5 flex items-center gap-1 group-hover:text-gray-500">
            <Skeleton className="h-6 w-full" />

            <Skeleton className="h-6 w-6" />
          </div>

          {/* CONTENT */}
          <Skeleton className="mb-3 h-6 w-full" />

          {/* TAGS */}
          <div className="flex gap-1">
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-6 w-16" />
          </div>
        </div>
      );

    case "list":
    default:
      return (
        <div className="flex items-center justify-between gap-6 py-8 lg:gap-28">
          <div className="flex flex-1 flex-col">
            {/* TITLE */}
            <div className="mb-2 mt-2.5 flex items-center">
              <Skeleton className="h-8 w-full max-w-96" />
            </div>

            {/* CONTENT */}
            <div className="flex flex-col gap-2">
              <Skeleton className="h-5 w-full max-w-2xl" />
              <Skeleton className="h-5 w-full max-w-xl" />
            </div>

            <div className="mt-4 flex items-center gap-5">
              <div className="flex gap-1">
                <Skeleton className="h-6 w-12" />
                <Skeleton className="h-6 w-12" />
              </div>
              <Skeleton className="h-6 w-20" />
            </div>
          </div>

          {/* IMAGE */}
          <div className="relative h-[135px] w-full max-w-[240px] shrink-0 cursor-pointer overflow-hidden rounded-lg">
            <Skeleton className="h-full w-full" />
          </div>
        </div>
      );
  }
}
