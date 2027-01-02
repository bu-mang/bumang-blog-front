"use client";

import { EditorGroups } from "./editorGroups";
import { useLocale } from "next-intl";
import { useContext } from "react";
import { Lock } from "lucide-react";
import { ButtonBase } from "@/components/common";
import { audienceOptions } from "@/utils/audienceOptions";
import { cn } from "@/utils/cn";

interface AudienceGroupPickerProps {
  value: number[];
  onChange: (next: number[]) => void;
  className?: string;
}

/**
 * 블록 한 개의 공개대상 그룹을 토글 선택.
 * 빈 배열 = 그룹 필터 없음 (공개).
 */
export default function AudienceGroupPicker({
  value,
  onChange,
  className,
}: AudienceGroupPickerProps) {
  const { groups, isLoading } = useContext(EditorGroups);
  const ko = useLocale() === "ko";
  const toggle = (id: number) => {
    if (value.includes(id)) {
      onChange(value.filter((v) => v !== id));
    } else {
      onChange([...value, id]);
    }
  };

  if (isLoading) {
    return (
      <div className={cn("text-sm text-tertiary", className)}>
        {ko ? "불러오는 중…" : "Loading…"}
      </div>
    );
  }

  const options = audienceOptions(groups, value);
  if (options.length === 0) {
    return (
      <div className={cn("text-sm text-tertiary", className)}>
        {ko
          ? "선택할 수 있는 그룹이 없어요. /admin/groups에서 관리할 수 있어요."
          : "No groups available. Manage groups at /admin/groups."}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {options.map((g) => {
        const selected = value.includes(g.id);
        return (
          <ButtonBase
            key={g.id}
            type="button"
            disabled={g.unavailable}
            aria-pressed={selected}
            onClick={() => toggle(g.id)}
            className={cn(
              "flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors",
              selected
                ? "border-foreground bg-foreground text-background"
                : "border-input bg-transparent text-primary hover:border-foreground",
            )}
            style={
              selected && g.color
                ? { backgroundColor: g.color, borderColor: g.color }
                : undefined
            }
          >
            {selected && <Lock size={12} />}
            <span>{g.name}</span>
          </ButtonBase>
        );
      })}
    </div>
  );
}
