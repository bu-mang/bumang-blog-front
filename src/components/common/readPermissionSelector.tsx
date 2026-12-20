"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import type { RoleType } from "@/types";
import { cn } from "@/utils/cn";

interface ReadPermissionSelectorProps {
  value: RoleType;
  onChange: (permission: RoleType) => void;
  userRole: string | null;
  className?: string;
}

const permissions = [null, "guest", "member", "host"] as const;

export default function ReadPermissionSelector({
  value,
  onChange,
  userRole,
  className,
}: ReadPermissionSelectorProps) {
  const t = useTranslations("blogEdit.publish.readPermission");
  const name = useId();
  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className="mb-3 text-sm font-medium">{t("label")}</legend>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 sm:grid-cols-4">
        {permissions.map((permission) => {
          const disabled =
            (userRole === "guest" && permission !== "guest") ||
            (userRole === "member" && permission === "host");
          return (
            <label key={permission ?? "anon"} className="min-w-0">
              <input
                type="radio"
                className="peer sr-only"
                name={name}
                value={permission ?? "anon"}
                checked={value === permission}
                disabled={disabled}
                onChange={() => onChange(permission)}
              />
              <span className="flex min-h-10 cursor-pointer items-center justify-center rounded-lg px-1 text-center text-sm text-muted-foreground transition-colors hover:text-foreground peer-checked:bg-background peer-checked:font-medium peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-disabled:cursor-not-allowed peer-disabled:opacity-40">
                {t(`types.${permission ?? "anon"}`)}
              </span>
            </label>
          );
        })}
      </div>
      {userRole === "guest" && (
        <p className="mt-2 text-xs text-muted-foreground">{t("userOnly")}</p>
      )}
    </fieldset>
  );
}
