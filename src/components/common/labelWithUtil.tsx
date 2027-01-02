"use client";

import { LuLayoutGrid, LuLayoutList, LuPlus, LuUndo2 } from "react-icons/lu";
import { Link } from "@/i18n/navigation";
import { getButtonColorStyle } from "@/utils/styles/filButtonManager";
import { cn } from "@/utils/cn";
import { useTranslations } from "next-intl";
import { canWritePost, editorPath } from "@/utils/editorMode";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryParams } from "@/hooks/useQueryParams";
import { useEditStore } from "@/store/edit";

interface LabelWithUtilProps {
  title: string;
  itemViewType: "list" | "thumbnail";
  amount?: number;
  isTag: boolean;
  isDraggable?: boolean;
  className?: string;
}

const LabelWithUtil = ({
  title = "All",
  itemViewType,
  amount,
  isTag,
  isDraggable = false,
  className,
}: LabelWithUtilProps) => {
  const { textStyle, fillStyle, flexBoxClass } = getButtonColorStyle("dark");
  const titleClass = cn(
    "col-span-3 mb-5 flex min-h-10 w-full flex-wrap items-center justify-between gap-2 font-semibold",
    isDraggable && "pointer-events-none",
    className,
  );
  const { user } = useAuth();
  const host = canWritePost(user?.role);
  const t = useTranslations("blogEdit");
  const { updateQuery } = useQueryParams();
  const upperCaseCapital = title.charAt(0).toUpperCase() + title.slice(1);

  // 새 글 쓰기 페이지로 이동 전에 초기화.
  const setEntryPoint = useEditStore((state) => state.setEntryPoint);
  const handleSetAllEditState = () => {
    setEntryPoint("new");
  };

  return (
    <div className={titleClass}>
      {/* PAGE Label */}
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate text-xl">
          {isTag && "Tag:"} {upperCaseCapital}
        </span>
        <span className="text-sm text-tertiary">{amount}</span>

        {/* 필터가 걸려 있을 때만: 전체(All)로 리셋 (현재 뷰 유지, 필터 해제) */}
        {title !== "All" && (
          <Link
            href={`/blog?view=${itemViewType}`}
            aria-label="전체 보기"
            title="전체 보기"
            className="ml-1 flex h-8 w-8 items-center justify-center rounded-md text-tertiary transition-all duration-300 hover:bg-accent hover:text-accent-foreground"
          >
            <LuUndo2 size={18} />
          </Link>
        )}
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
        <Link href={updateQuery({ view: "thumbnail" })}>
          <div
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-md transition-all duration-300 hover:bg-accent",
              itemViewType !== "list" && "bg-muted",
            )}
          >
            <LuLayoutGrid size={20} />
          </div>
        </Link>

        <Link href={updateQuery({ view: "list" })}>
          <div
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-md transition-all duration-300 hover:bg-accent",
              itemViewType === "list" && "bg-muted",
            )}
          >
            <LuLayoutList size={20} />
          </div>
        </Link>

        <Link
          onClick={host ? handleSetAllEditState : undefined}
          href={editorPath(user?.role)}
          prefetch={false}
          className={cn(flexBoxClass, fillStyle, "max-sm:gap-1.5 max-sm:px-3")}
        >
          <LuPlus className={textStyle} aria-hidden />
          <span className={cn(textStyle, "max-sm:text-sm")}>
            {host ? t("write") : t("demo.open")}
          </span>
        </Link>
      </div>
    </div>
  );
};

export default LabelWithUtil;
