import { readerDraftBadge } from "@/utils/postVisibility";
import { useLocale, useTranslations } from "next-intl";
import { LuLockKeyhole } from "react-icons/lu";
import type { BlogCardProps } from "./index";
import styles from "./CardBadge.module.css";

type Props = Pick<BlogCardProps, "bodyLevel" | "draftStatus">;

export default function CardBadge({ bodyLevel, draftStatus }: Props) {
  const t = useTranslations("blogEdit.publish.visibility");
  const status = readerDraftBadge(draftStatus, useLocale() === "ko");
  const restricted = bodyLevel !== "public";
  if (!restricted && !status) return null;

  return (
    <span className="pointer-events-none absolute inset-0 flex items-start justify-end [container-type:inline-size]">
      <span className={styles.badge}>
        {restricted && (
          <span className={styles.access}>
            <LuLockKeyhole aria-hidden className="size-[1em] shrink-0" />
            <span aria-hidden className="capitalize">
              {bodyLevel}
            </span>
            <span className="sr-only">
              {t("lockedBody", { level: t(`levels.${bodyLevel}`) })}
            </span>
          </span>
        )}
        {restricted && status && (
          <span aria-hidden className={styles.divider} />
        )}
        {status && <span data-status={draftStatus}>{status}</span>}
      </span>
    </span>
  );
}
