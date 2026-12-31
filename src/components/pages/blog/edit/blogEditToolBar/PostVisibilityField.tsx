"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import {
  type PostVisibility,
  toggleVisibilityField,
  visibilityFields,
  visibilityPreset,
  visibilityPresets,
} from "@/utils/postVisibility";

interface Props {
  value: PostVisibility;
  onChange: (value: PostVisibility) => void;
  isPublic: boolean;
  saving: boolean;
}

export function PostVisibilityField({
  value,
  onChange,
  isPublic,
  saving,
}: Props) {
  const t = useTranslations("blogEdit.publish.visibility");
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const summary = isPublic ? "public" : value.listed ? value.preset : "hidden";

  return (
    <section className="py-5">
      <fieldset className="min-w-0" disabled={saving || isPublic}>
        <legend className="mb-3 flex w-full items-center justify-between gap-2 text-sm font-medium">
          {t("label")}
          {value.preset === "custom" && (
            <span className="shrink-0 rounded-md bg-secondary px-2 py-1 text-xs text-secondary-foreground">
              {t("presets.custom")}
            </span>
          )}
        </legend>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
          {visibilityPresets.map((preset) => (
            <label key={preset} className="min-w-0">
              <input
                className="peer sr-only"
                type="radio"
                name={id}
                value={preset}
                checked={value.preset === preset}
                aria-describedby={id + "-summary"}
                onChange={() => onChange(visibilityPreset(preset))}
              />
              <span className="flex min-h-10 cursor-pointer items-center justify-center rounded-lg px-1 text-center text-sm text-muted-foreground transition-colors peer-checked:bg-background peer-checked:font-medium peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-disabled:cursor-not-allowed peer-disabled:opacity-60">
                {t(`presets.${preset}`)}
              </span>
            </label>
          ))}
        </div>
        <p
          id={id + "-summary"}
          role="status"
          className="mt-2 text-xs leading-relaxed text-muted-foreground"
        >
          {t(`summary.${summary}`)}
        </p>
        <button
          type="button"
          className="mt-2 flex min-h-10 w-full items-center justify-between rounded-md text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          aria-expanded={expanded}
          aria-controls={id + "-fields"}
          onClick={() => setExpanded(!expanded)}
        >
          {t("advanced")}
          <ChevronDown
            size={16}
            aria-hidden
            className={expanded ? "rotate-180" : undefined}
          />
        </button>
        <div hidden={!expanded} id={id + "-fields"}>
          <div className="grid gap-x-6 rounded-xl border px-4 py-2 sm:grid-cols-2">
            {visibilityFields.map((field) => (
              <label
                key={field}
                className="flex min-h-11 items-center justify-between gap-3 text-sm"
              >
                <input
                  className="peer sr-only"
                  type="checkbox"
                  role="switch"
                  checked={value[field]}
                  disabled={field !== "listed" && !value.listed}
                  onChange={() => onChange(toggleVisibilityField(value, field))}
                />
                <span className="peer-disabled:text-muted-foreground">
                  {t(`fields.${field}`)}
                </span>
                <span
                  aria-hidden
                  className="h-5 w-9 shrink-0 cursor-pointer rounded-full bg-muted-foreground/50 p-0.5 transition-colors after:block after:size-4 after:rounded-full after:bg-background after:transition-transform peer-checked:bg-foreground peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-disabled:cursor-not-allowed peer-disabled:opacity-50"
                />
              </label>
            ))}
          </div>
        </div>
      </fieldset>
    </section>
  );
}
