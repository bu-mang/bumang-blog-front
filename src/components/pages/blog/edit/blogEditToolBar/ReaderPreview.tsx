"use client";

import { format } from "date-fns";
import { Eye } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useState } from "react";
import ReadPermissionSelector from "@/components/common/readPermissionSelector";
import DraftStatusBadge from "@/components/pages/blog/DraftStatusBadge";
import type { BlogEditorStateContextValue } from "@/contexts/BlogEditorContext";
import type { DraftStatus } from "@/services/api/blog/drafts";
import { cn } from "@/utils/cn";
import { formatViewCount } from "@/utils/formatViewCount";
import { getThumbnailByGroup } from "@/utils/getThumnailByGroup";
import {
  accessRows,
  canReadLevel,
  effectiveLevel,
  type AccessLevel,
  type AccessRow,
} from "@/utils/postVisibility";

interface Props {
  post: Pick<
    BlogEditorStateContextValue,
    | "postAccess"
    | "title"
    | "selectedGroup"
    | "selectedCategory"
    | "selectedTags"
  >;
  original?: { createdAt?: string | null; views?: number | null } | null;
  status?: DraftStatus | null;
  thumbnailUrl?: string | null;
  previewText: string;
  bodySample: string;
  restricted: boolean;
  processing: boolean;
}

export function ReaderPreview({
  post,
  original,
  status,
  thumbnailUrl,
  previewText,
  bodySample,
  restricted,
  processing,
}: Props) {
  const t = useTranslations("blogEdit.publish.visibility");
  const blog = useTranslations("blog");
  const permission = useTranslations("alert.noPermission");
  const [viewer, setViewer] = useState<AccessLevel>("public");
  const { postAccess, title, selectedGroup, selectedCategory, selectedTags } =
    post;
  const can = (field: AccessRow) =>
    canReadLevel(viewer, effectiveLevel(postAccess, field));
  const hidden = accessRows
    .filter((field) => !can(field))
    .map((field) => t(`fields.${field}`));
  const minimum = (field: AccessRow) =>
    t(`levels.${effectiveLevel(postAccess, field)}`);
  const category = can("category") && selectedCategory;
  // API는 제목을 숨기면 소개문 안의 같은 문구도 가린다.
  const excerpt =
    !can("title") && title.trim()
      ? previewText.replaceAll(title.trim(), () => permission("maskedTitle"))
      : previewText;

  return (
    <div className="space-y-4 rounded-2xl border bg-card p-4 text-card-foreground shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold">{t("readerTitle")}</h3>
        <span className="flex items-center gap-1 text-xs font-semibold text-success-foreground">
          <span
            aria-hidden
            className="size-1.5 rounded-full bg-success-border"
          />
          {t("live")}
        </span>
      </div>
      <ReadPermissionSelector
        reader
        label={t("readerRole")}
        value={viewer}
        onChange={setViewer}
      />
      {!can("listed") ? (
        <div className="rounded-xl border px-4 py-12 text-center text-sm leading-relaxed text-tertiary">
          <p className="mb-2 font-semibold text-primary">{t("notListed")}</p>
          {t("noLink")}
        </div>
      ) : processing ? (
        <p className="text-sm text-tertiary">{t("processing")}</p>
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border">
            {can("thumbnail") && (thumbnailUrl || selectedGroup) && (
              <div className="relative aspect-[20/7] bg-muted">
                <Image
                  src={
                    thumbnailUrl ||
                    getThumbnailByGroup(
                      category ? selectedGroup?.slug : null,
                      "blogItem",
                    )
                  }
                  alt=""
                  fill
                  unoptimized
                  className="object-cover object-top"
                />
              </div>
            )}
            <div className="space-y-2.5 break-words p-4 text-xs text-tertiary">
              {category && (
                <p>
                  {[selectedGroup?.label, category.label]
                    .filter(Boolean)
                    .join("　/　")}
                </p>
              )}
              <h4
                className={cn(
                  "line-clamp-3 text-base font-bold leading-snug",
                  can("title") && "text-primary",
                )}
              >
                <DraftStatusBadge
                  status={status}
                  className="mr-1.5 align-middle"
                />
                {can("title")
                  ? title.trim() || t("emptyTitle")
                  : permission("maskedTitle")}
              </h4>
              <p className="text-[13px] leading-relaxed">
                {can("preview")
                  ? excerpt.trim() || t("emptyPreview")
                  : t("lockedPreview", { level: minimum("preview") })}
              </p>
              {can("tags") && selectedTags.length > 0 && (
                <p className="flex flex-wrap gap-x-3 gap-y-1 font-medium text-success-foreground">
                  {selectedTags.map((tag) => (
                    <span key={tag.id}>#{tag.title}</span>
                  ))}
                </p>
              )}
              <div className="flex flex-wrap gap-3 tabular-nums empty:hidden">
                {can("date") &&
                  (original?.createdAt ? (
                    <span>{format(original.createdAt, "yyyy. MM. dd.")}</span>
                  ) : (
                    !original && <span>{t("publishDate")}</span>
                  ))}
                {can("views") && (original?.views != null || !original) && (
                  <span className="inline-flex items-center gap-1">
                    <Eye size={13} aria-hidden />
                    <span className="sr-only">{t("fields.views")}</span>
                    {formatViewCount(
                      original?.views ?? 0,
                      blog("viewsUnderTen"),
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="space-y-1.5 border-t pt-4 text-xs leading-5 text-tertiary">
            <p className="font-semibold">{t("detail")}</p>
            <p className="line-clamp-4 break-words text-[13px] text-primary">
              {can("body")
                ? bodySample || t("readable")
                : t("lockedBody", { level: minimum("body") })}
            </p>
            {can("body") && restricted && <p>{t("restricted")}</p>}
          </div>
        </>
      )}
      <p
        role="status"
        className="rounded-lg bg-success p-3 text-xs font-medium leading-relaxed text-success-foreground"
      >
        {t(`readers.${viewer}`)} ·{" "}
        {!can("listed")
          ? t("hiddenPost")
          : hidden.length
            ? t("hidden", { fields: hidden.join(" · ") })
            : t("visible")}
      </p>
    </div>
  );
}
