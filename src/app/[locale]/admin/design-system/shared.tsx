import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/utils/cn";

export type Inventory = typeof import("./inventory.json");
export type Modules = typeof import("./modules.json");
export type Entry = Inventory["colors"][number];
export type Theme = Inventory["theme"];

export function CopyValue({
  value,
  label = value,
}: {
  value: string;
  label?: string;
}) {
  const [notice, setNotice] = useState("");
  return (
    <button
      type="button"
      className="inline-flex max-w-full items-center gap-1.5 break-all rounded text-left font-mono text-xs hover:underline focus-visible:outline-2"
      title={value + " 복사"}
      aria-label={value + " 복사"}
      onBlur={() => setNotice("")}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setNotice("복사됨");
        } catch {
          setNotice("복사 실패");
        }
      }}
    >
      {label}
      {notice === "복사됨" ? (
        <Check aria-hidden size={13} />
      ) : (
        <Copy aria-hidden className="shrink-0 text-tertiary" size={12} />
      )}
      <span role="status" className={notice === "복사 실패" ? "" : "sr-only"}>
        {notice}
      </span>
    </button>
  );
}

export function Files({ files }: { files: string[] }) {
  return files.length > 0 ? (
    <details className="mt-1 text-xs leading-5 text-tertiary">
      <summary className="w-fit cursor-pointer hover:text-primary">
        참조 위치
      </summary>
      {files.map((f) => (
        <code key={f} className="block break-all font-mono">
          {f}
        </code>
      ))}
    </details>
  ) : null;
}

export function Filters({
  options,
  selection,
  setSelection,
  query,
  setQuery,
  count,
  placeholder,
}: {
  options: Record<string, string>;
  selection: string;
  setSelection: (key: string) => void;
  query: string;
  setQuery: (text: string) => void;
  count: number;
  placeholder: string;
}) {
  return (
    <div className="mb-5 space-y-3">
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="분류"
      >
        {Object.entries(options).map(([key, label]) => (
          <button
            type="button"
            key={key}
            aria-pressed={selection === key}
            onClick={() => setSelection(key)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-[13px] focus-visible:outline-2",
              selection === key
                ? "border-foreground bg-foreground text-background"
                : "hover:bg-secondary",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          containerClassName="max-w-sm min-w-0 flex-1"
          aria-label={placeholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
        />
        <span role="status" className="text-xs tabular-nums text-tertiary">
          {count}건
        </span>
        {(query || selection !== "all") && (
          <button
            type="button"
            className="text-xs underline underline-offset-4"
            onClick={() => {
              setQuery("");
              setSelection("all");
            }}
          >
            초기화
          </button>
        )}
      </div>
      {!count && (
        <p className="py-6 text-sm text-tertiary">
          일치하는 항목이 없습니다. 분류와 검색어를 확인하세요.
        </p>
      )}
    </div>
  );
}

export function Section({
  title,
  children,
  description,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {description && (
          <p className="mt-1 text-sm leading-6 text-tertiary">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

export function matches(query: string, ...parts: string[]) {
  const text = parts.join(" ").toLowerCase();
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((s) => text.includes(s));
}
