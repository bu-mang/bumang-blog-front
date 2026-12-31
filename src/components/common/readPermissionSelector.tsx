"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { accessLevels, type AccessLevel } from "@/utils/postVisibility";
import { cn } from "@/utils/cn";

interface Props {
  label: string;
  hint?: string;
  value: AccessLevel;
  onChange: (level: AccessLevel) => void;
  canSelect?: (level: AccessLevel) => boolean;
  reader?: boolean;
}

export default function ReadPermissionSelector({
  label,
  hint,
  value,
  onChange,
  canSelect,
  reader,
}: Props) {
  const t = useTranslations("blogEdit.publish.visibility");
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">
        {label}
        {hint && " · " + hint}
      </legend>
      <div
        className={cn(
          !reader &&
            "grid gap-1.5 sm:grid-cols-[5.8rem_minmax(0,1fr)] sm:items-center sm:gap-3",
        )}
      >
        {!reader && (
          <div
            aria-hidden
            className="flex flex-wrap items-center gap-x-2 text-sm font-semibold"
          >
            {label}
            {hint && (
              <span className="text-xs font-medium text-amber-800 dark:text-amber-300">
                {hint}
              </span>
            )}
          </div>
        )}
        <div className="grid grid-cols-4 items-stretch gap-0.5 rounded-xl bg-muted p-1">
          {accessLevels.map((level) => (
            <label key={level} className="relative min-w-0">
              <input
                type="radio"
                className="peer sr-only"
                name={name}
                value={level}
                checked={value === level}
                disabled={canSelect && !canSelect(level)}
                onChange={() => onChange(level)}
              />
              <span
                className={cn(
                  "flex h-full min-h-9 cursor-pointer items-center justify-center rounded-lg px-0.5 text-center text-xs font-medium leading-tight text-muted-foreground transition-colors hover:text-foreground peer-checked:bg-background peer-checked:font-semibold peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-disabled:cursor-not-allowed peer-disabled:opacity-50 peer-disabled:peer-checked:opacity-100",
                  !reader && "sm:text-[13px]",
                )}
              >
                {reader ? t(`readers.${level}`) : t(`levels.${level}`)}
              </span>
            </label>
          ))}
        </div>
      </div>
    </fieldset>
  );
}
