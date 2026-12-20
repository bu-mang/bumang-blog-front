"use client";

import { useCallback, useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { ArrowUp, ArrowDown, ChevronDown, GripVertical } from "lucide-react";
import { getPostSeries } from "@/services/api/blog/edit";
import { cn } from "@/utils/cn";

import { matchingSlugs, seriesMembers, type SeriesChange } from "./seriesDraft";

export const seriesKey = ["posts", "series", "editor"] as const;

type Props = {
  postId: number;
  title: string;
  value: SeriesChange | undefined;
  onChange: (selection: SeriesChange | undefined) => void;
};

export function SeriesField({ postId, title, value, onChange }: Props) {
  const ko = useLocale() === "ko";
  const panelId = useId();
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState<"order" | "search" | "name">("order");
  const revealCurrent = useCallback((row: HTMLLIElement | null) => {
    const list = row?.parentElement;
    if (row && list)
      list.scrollTop =
        row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
  }, []);
  const [search, setSearch] = useState("");
  const [drag, setDrag] = useState<number>();
  const [over, setOver] = useState<number>();
  const query = useQuery({
    queryKey: seriesKey,
    queryFn: getPostSeries,
    retry: false,
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
  if (query.isError)
    return (
      <div role="alert" className="text-sm">
        {ko
          ? "시리즈 조회 실패. 기존 선택은 유지됩니다."
          : "Could not load series. Your selection is preserved."}
        <button
          type="button"
          className="ml-2 underline"
          onClick={() => void query.refetch()}
        >
          {ko ? "다시 시도" : "Retry"}
        </button>
      </div>
    );
  if (!query.data)
    return (
      <p role="status">{ko ? "시리즈 불러오는 중…" : "Loading series…"}</p>
    );

  const entries = seriesMembers(query.data);
  const original = entries.find((row) => row.id === postId);
  const slug = value === undefined ? original?.seriesSlug : value.seriesSlug;
  const ids = (s: string) =>
    entries.filter((row) => row.seriesSlug === s).map((row) => row.id);
  const base = slug ? ids(slug) : [];
  const order = value?.seriesSlug ? value.seriesOrder : base;
  const stale =
    value?.seriesSlug &&
    (value.seriesBaseOrder.length !== base.length ||
      value.seriesBaseOrder.some((id, i) => id !== base[i]));
  const term = search.trim().toLowerCase();
  const names = new Map(
    query.data.map((row) => [
      row.seriesSlug,
      row.seriesTitle || row.seriesSlug,
    ]),
  );

  const storedName = slug ? names.get(slug) : undefined;
  const draftName = value?.seriesSlug ? value.seriesTitle : undefined;
  const name = draftName ?? storedName ?? "";
  const matches = matchingSlugs(names, term);
  const valid = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(term) && term.length <= 80;
  const select = (s: string) => {
    const current = ids(s);
    onChange({
      seriesSlug: s,
      seriesTitle: names.has(s) ? undefined : "",
      seriesBaseOrder: current,
      seriesOrder: current.includes(postId) ? current : [...current, postId],
    });
    setSearch("");
    setExpanded(true);
    setMode(names.has(s) ? "order" : "name");
  };
  const move = (from: number, to: number) => {
    if (
      !slug ||
      stale ||
      from === to ||
      from < 0 ||
      to < 0 ||
      to >= order.length
    )
      return;
    const next = [...order];
    const [id] = next.splice(from, 1);
    next.splice(to, 0, id);
    onChange({
      seriesSlug: slug,
      seriesTitle: draftName,
      seriesBaseOrder: base,
      seriesOrder: next,
    });
  };
  const current = ko ? "현재 글" : "Current post";
  const titles = new Map(entries.map((row) => [row.id, row.title]));
  const invalid = !!slug && (!name.trim() || name.trim().length > 120);
  const forced = !!stale || invalid;
  const open = expanded || forced;
  const searching = !slug || (mode === "search" && !forced);
  const editing = invalid || mode === "name";
  const action =
    "min-h-10 rounded-md px-2 font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring";
  const reset = (next: SeriesChange | undefined) => {
    onChange(next);
    setSearch("");
    setMode("order");
    setExpanded(false);
  };
  return (
    <div className="min-w-0 text-sm text-foreground" data-vaul-no-drag="">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md text-left focus-visible:ring-2 focus-visible:ring-ring"
          aria-expanded={open}
          aria-controls={panelId}
          aria-disabled={forced}
          onClick={() => {
            if (forced) return;
            setExpanded(!open);
            setMode("order");
            setSearch("");
          }}
        >
          <strong className="shrink-0">{ko ? "시리즈" : "Series"}</strong>
          <span
            className="min-w-0 truncate text-muted-foreground"
            title={name || slug || undefined}
          >
            {name.trim() || slug || (ko ? "선택 안 함" : "None")}
          </span>
          {slug && (
            <span
              aria-live="polite"
              className="shrink-0 tabular-nums text-muted-foreground"
            >
              {order.indexOf(postId) + 1}/{order.length}
              {ko && "편"}
            </span>
          )}
          <span className="ml-auto flex shrink-0 items-center gap-1 font-medium">
            {forced
              ? ko
                ? "확인 필요"
                : "Check"
              : open
                ? ko
                  ? "접기"
                  : "Close"
                : slug
                  ? ko
                    ? "편집"
                    : "Edit"
                  : ko
                    ? "선택"
                    : "Select"}
            <ChevronDown
              aria-hidden
              size={16}
              className={cn(
                "transition-transform motion-reduce:transition-none",
                open && "rotate-180",
              )}
            />
          </span>
        </button>
        {value && (!slug || open) && (
          <button
            type="button"
            className={action}
            onClick={() => reset(undefined)}
          >
            {ko ? "변경 취소" : "Reset"}
          </button>
        )}
      </div>
      <div id={panelId} hidden={!open}>
        {open && searching && (
          <>
            {slug && (
              <button
                type="button"
                className={action}
                onClick={() => {
                  setMode("order");
                  setSearch("");
                }}
              >
                {ko ? "기존 선택 유지" : "Keep selection"}
              </button>
            )}
            {!names.size && !term && (
              <p role="status" className="pt-2 text-muted-foreground">
                {ko
                  ? "등록된 시리즈가 없습니다. 새 슬러그를 입력하세요."
                  : "No series yet. Enter a new slug to get started."}
              </p>
            )}
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="mt-3 w-full rounded-md border bg-background px-3 py-2"
              aria-label={
                ko
                  ? "시리즈명 또는 슬러그 검색"
                  : "Search series by title or slug"
              }
              placeholder={
                ko
                  ? "이름·슬러그 검색 또는 새 슬러그 입력"
                  : "Search by title or slug, or enter a new slug"
              }
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (!term) return;
                  if (names.has(term) && term !== slug) select(term);
                  else if (matches.length === 1 && matches[0] !== slug)
                    select(matches[0]);
                  else if (!matches.length && valid && term !== slug)
                    select(term);
                }
              }}
            />
            {term && valid && !matches.length && term !== slug && (
              <p className="mt-1 text-xs text-muted-foreground">
                {ko
                  ? "아래에서 선택하거나 Enter로 확정하세요."
                  : "Select below or press Enter to confirm."}
              </p>
            )}
            <div
              className="mt-2 flex max-h-40 flex-wrap gap-2 overflow-y-auto overscroll-contain"
              data-lenis-prevent=""
            >
              {matches.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={s === slug}
                  className="break-all rounded-md bg-muted px-3 py-2 disabled:opacity-50"
                  onClick={() => select(s)}
                >
                  {names.get(s)}
                  {names.get(s) !== s && ` · ${s}`}
                </button>
              ))}
              {valid && !names.has(term) && term !== slug && (
                <button
                  type="button"
                  className="break-all rounded-md bg-primary px-3 py-2 text-primary-foreground"
                  onClick={() => select(term)}
                >
                  + {term} {ko ? "만들기" : "Create"}
                </button>
              )}
              {term && !matches.length && !valid && (
                <span role="status">
                  {ko
                    ? "검색 결과가 없습니다. 새 슬러그는 영문 소문자와 숫자를 하이픈으로 연결해 80자 이내로 입력하세요."
                    : "No results. For a new slug, use lowercase letters and digits separated by hyphens, up to 80 characters."}
                </span>
              )}
            </div>
          </>
        )}
        {open &&
          !searching &&
          (stale ? (
            <p role="alert" className="mt-2 text-red-700 dark:text-red-300">
              {ko
                ? "다른 곳에서 회차가 바뀌었습니다. 변경 취소 후 다시 정렬하세요."
                : "The order changed elsewhere. Reset and reorder."}
            </p>
          ) : (
            slug && (
              <>
                <div className="flex flex-wrap items-center gap-1">
                  <span
                    className="mr-auto max-w-full truncate text-xs text-muted-foreground"
                    title={slug}
                  >
                    {slug}
                  </span>
                  {!invalid && (
                    <button
                      type="button"
                      className={action}
                      onClick={() => setMode("search")}
                    >
                      {ko ? "변경" : "Change"}
                    </button>
                  )}
                  {storedName && !invalid && (
                    <button
                      type="button"
                      className={action}
                      aria-expanded={editing}
                      onClick={() => setMode(editing ? "order" : "name")}
                    >
                      {editing
                        ? ko
                          ? "완료"
                          : "Done"
                        : ko
                          ? "이름 수정"
                          : "Rename"}
                    </button>
                  )}
                  <button
                    type="button"
                    className={action}
                    onClick={() => reset({ seriesSlug: null })}
                  >
                    {ko ? "해제" : "Remove"}
                  </button>
                </div>
                {editing && (
                  <label className="mt-3 block">
                    {ko ? "시리즈명" : "Series title"}
                    <input
                      className="mt-1 w-full rounded-md border bg-background px-3 py-2"
                      value={name}
                      maxLength={120}
                      required
                      aria-invalid={invalid}
                      aria-describedby={
                        invalid ? panelId + "-error" : undefined
                      }
                      placeholder={
                        ko ? "예) C언어 공부기록" : "e.g. Learning C"
                      }
                      onChange={(event) => {
                        setExpanded(true);
                        setMode("name");
                        const next = event.target.value;
                        onChange({
                          seriesSlug: slug,
                          seriesTitle: next === storedName ? undefined : next,
                          seriesBaseOrder: base,
                          seriesOrder: order,
                        });
                      }}
                    />
                  </label>
                )}
                {invalid ? (
                  <p
                    role="alert"
                    id={panelId + "-error"}
                    className="mt-1 text-xs text-red-700 dark:text-red-300"
                  >
                    {ko
                      ? "시리즈명을 1~120자로 입력하세요."
                      : "Enter a series title (1–120 characters)."}
                  </p>
                ) : (
                  storedName &&
                  name.trim() !== storedName && (
                    <p role="status" className="mt-1 text-xs">
                      {ko
                        ? "저장하면 이 시리즈의 모든 글에 새 이름이 적용됩니다."
                        : "Saving will rename the series for all its posts."}
                    </p>
                  )
                )}
                {order.length > 1 && (
                  <p className="my-2 text-xs text-muted-foreground">
                    {ko
                      ? "드래그하거나 화살표를 눌러 순서를 변경하세요."
                      : "Drag or use the arrows to reorder."}
                  </p>
                )}
                <ol
                  className="relative max-h-56 overflow-y-auto overscroll-contain"
                  data-lenis-prevent=""
                >
                  {order.map((id, i) => {
                    const text =
                      id === postId ? title || current : titles.get(id);
                    return (
                      <li
                        key={id}
                        ref={id === postId ? revealCurrent : undefined}
                        aria-current={id === postId ? "true" : undefined}
                        className={cn(
                          "flex items-center gap-2 border-t py-1",
                          id === postId && "bg-muted font-semibold",
                          over === i && "border-primary bg-accent",
                        )}
                        draggable={order.length > 1}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", String(id));
                          e.dataTransfer.effectAllowed = "move";
                          setDrag(i);
                        }}
                        onDragOver={(e) => {
                          if (drag !== undefined) {
                            e.preventDefault();
                            setOver(i);
                          }
                        }}
                        onDragEnd={() => {
                          setDrag(undefined);
                          setOver(undefined);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (drag !== undefined) move(drag, i);
                          setDrag(undefined);
                          setOver(undefined);
                        }}
                      >
                        <GripVertical
                          aria-hidden
                          className="w-4 shrink-0 cursor-grab text-muted-foreground"
                        />
                        <span>{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate" title={text}>
                          {id === postId && `[${current}] `}
                          {text}
                        </span>
                        <button
                          type="button"
                          className="p-3 disabled:opacity-25"
                          disabled={i === 0}
                          onClick={() => move(i, i - 1)}
                          aria-label={`${text} ${ko ? "위로" : "Move up"}`}
                        >
                          <ArrowUp size={17} />
                        </button>
                        <button
                          type="button"
                          className="p-3 disabled:opacity-25"
                          disabled={i === order.length - 1}
                          onClick={() => move(i, i + 1)}
                          aria-label={`${text} ${ko ? "아래로" : "Move down"}`}
                        >
                          <ArrowDown size={17} />
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </>
            )
          ))}
      </div>
    </div>
  );
}
