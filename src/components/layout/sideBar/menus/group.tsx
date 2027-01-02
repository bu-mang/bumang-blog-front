"use client";

import { useQueryParams } from "@/hooks/useQueryParams";
import { cn } from "@/utils/cn";
import { Link } from "@/i18n/navigation";
import { HTMLAttributes } from "react";

interface GroupProps {
  title: string;
  amount: number;
  groupSlug: string;
  currentGroupSlug?: string;
  type: "Life" | "Dev";
}

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  value: string | number;
}

const Badge = ({ value }: BadgeProps) => {
  return (
    <span className="rounded-md bg-muted px-1 text-[10px] font-semibold text-on-muted">
      {value}
    </span>
  );
};

const Group = ({
  title,
  amount,
  groupSlug,
  currentGroupSlug,
  type,
}: GroupProps) => {
  const { updateQuery } = useQueryParams();

  return (
    <Link
      href={updateQuery(
        { group: groupSlug },
        {
          type: type === "Life" ? "dev" : "life",
          category: null,
          pageIndex: null,
          tag: null,
        },
      )}
      prefetch={false}
      className={
        "flex items-center gap-0.5 rounded-lg px-2 py-1 text-xs font-medium"
      }
    >
      <span
        className={cn(
          "truncate text-tertiary transition-all duration-200 hover:underline",
          groupSlug === currentGroupSlug && "font-bold text-primary underline",
        )}
      >
        {title}
      </span>
      <Badge value={amount} />
    </Link>
  );
};

export default Group;
