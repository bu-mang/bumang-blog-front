"use client";

import { Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import ReadPermissionSelector from "@/components/common/readPermissionSelector";
import { cn } from "@/utils/cn";
import {
  accessRows,
  canAssignAccess,
  canSetLevel,
  currentPreset,
  effectiveLevel,
  visibilityPreset,
  visibilityPresets,
  type PostAccess,
} from "@/utils/postVisibility";

interface Props {
  value: PostAccess;
  onChange: (value: PostAccess) => void;
  userRole: string | null;
  disabled: boolean;
  showReader: () => void;
}

export function PostVisibilityField({
  value,
  onChange,
  userRole,
  disabled,
  showReader,
}: Props) {
  const t = useTranslations("blogEdit.publish.visibility");
  const [history, setHistory] = useState<PostAccess[]>([]);
  const current = currentPreset(value);
  const limited = accessRows.filter(
    (field) => effectiveLevel(value, field) !== value[field],
  );
  const minimum = t(`levels.${value.listed}`);
  function change(next: PostAccess) {
    setHistory((previous) => [...previous, value]);
    onChange(next);
  }
  function undo() {
    const last = history.at(-1);
    if (last) {
      setHistory(history.slice(0, -1));
      onChange(last);
    }
  }

  return (
    <section className="py-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-base font-bold">{t("presetsLabel")}</h3>
        <span
          role="status"
          className="ml-auto text-xs font-semibold text-emerald-800 dark:text-emerald-300"
        >
          {current === "custom"
            ? t("custom")
            : t("applied", { name: t(`presets.${current}`) })}
        </span>
        <button
          type="button"
          disabled={disabled || !history.length}
          onClick={undo}
          className="flex min-h-9 shrink-0 items-center gap-1 rounded-lg border px-2 text-xs font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Undo2 size={14} aria-hidden />
          {t("undo")}
        </button>
      </div>
      <div
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        role="group"
        aria-label={t("presetsLabel")}
      >
        {visibilityPresets.map((preset) => {
          const access = visibilityPreset(preset);
          const active = preset === current;
          return (
            <button
              type="button"
              key={preset}
              aria-pressed={active}
              disabled={disabled || !canAssignAccess(userRole, access)}
              onClick={() => {
                if (!active) change(access);
              }}
              className={cn(
                "flex min-h-20 min-w-0 flex-col gap-1 rounded-xl border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                active
                  ? "border-emerald-700 bg-emerald-50 ring-1 ring-inset ring-emerald-700 disabled:opacity-100 dark:border-emerald-400 dark:bg-emerald-900/40 dark:ring-emerald-400"
                  : "enabled:hover:bg-muted",
              )}
            >
              <span className="text-sm font-semibold">
                {t(`presets.${preset}`)}
              </span>
              <span className="text-xs leading-relaxed text-muted-foreground">
                {t(`summary.${preset}`)}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-5 flex items-center justify-between gap-2 border-t pt-5">
        <h3 className="text-base font-bold">{t("label")}</h3>
        <button
          type="button"
          onClick={showReader}
          className="min-h-9 rounded-md text-xs font-semibold text-emerald-800 focus-visible:ring-2 focus-visible:ring-ring dark:text-emerald-300 lg:hidden"
        >
          {t("jump")} ↓
        </button>
      </div>
      <p className="mt-1.5 text-[13px] leading-5 text-muted-foreground">
        {t("help")}
      </p>
      {(userRole === "guest" || userRole === "member") && (
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          {t(`limits.${userRole}`)}
        </p>
      )}
      <fieldset
        disabled={disabled}
        className="mt-3 min-w-0 space-y-3 sm:space-y-2"
      >
        <legend className="sr-only">{t("label")}</legend>
        {accessRows.map((field) => (
          <ReadPermissionSelector
            key={field}
            label={t(`fields.${field}`)}
            hint={
              limited.includes(field)
                ? t("actual", { level: minimum })
                : undefined
            }
            value={value[field]}
            canSelect={(level) => canSetLevel(userRole, field, level)}
            onChange={(level) => change({ ...value, [field]: level })}
          />
        ))}
      </fieldset>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        {t("listedHelp")}
      </p>
      {limited.length > 0 && (
        <p
          role="status"
          className="mt-2 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
        >
          {t("limited", { level: minimum, count: limited.length })}
        </p>
      )}
    </section>
  );
}
