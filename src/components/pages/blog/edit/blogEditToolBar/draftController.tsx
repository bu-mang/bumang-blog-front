"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale } from "next-intl";
import {
  BookmarkPlus,
  Check,
  Cloud,
  History,
  Monitor,
  Copy,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { useBlogEditorContext } from "@/contexts/BlogEditorContext";
import DraftStatusBadge from "@/components/pages/blog/DraftStatusBadge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ServerDrafts } from "@/hooks/useServerDrafts";
import type { DraftSummary, Checkpoint } from "@/services/api/blog/drafts";
import { cn } from "@/utils/cn";

type Filter = "ALL" | "NEW" | "REVISION";

export function savedLabel(status: ServerDrafts["saveStatus"], ko: boolean) {
  return {
    idle: ko ? "저장 전" : "Not saved",
    dirty: ko ? "변경 사항 있음" : "Unsaved changes",
    local: ko ? "기기에 저장됨" : "Saved locally",
    localError: ko ? "기기 저장 실패" : "Local save failed",
    offline: ko ? "오프라인" : "Offline",
    saving: ko ? "동기화 중" : "Syncing",
    saved: ko ? "동기화됨" : "Synced",
    error: ko ? "동기화 실패" : "Sync failed",
    conflict: ko ? "저장 충돌" : "Save conflict",
  }[status];
}

function formatTime(value: string | Date, ko: boolean) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(ko ? "ko-KR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function draftTitle({ title }: DraftSummary | Checkpoint, ko: boolean) {
  return (
    (typeof title === "string" && title.trim()) ||
    (ko ? "제목 없음" : "Untitled")
  );
}

function matchesFilter(row: DraftSummary, filter: Filter) {
  return (
    filter === "ALL" ||
    (filter === "NEW" ? row.postId === null : row.postId !== null)
  );
}

function Confirm({
  children,
  title,
  description,
  action,
  destructive,
  onConfirm,
}: {
  children: ReactNode;
  title: string;
  description: string;
  action: string;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  const ko = useLocale() === "ko";
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="w-[94vw] max-w-sm rounded-xl">
        <DialogTitle className="pr-6 leading-snug">{title}</DialogTitle>
        <DialogDescription className="max-h-[45dvh] overflow-y-auto whitespace-pre-line break-words leading-relaxed">
          {description}
        </DialogDescription>
        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {ko ? "취소" : "Cancel"}
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              type="button"
              variant={destructive ? "destructive" : "default"}
              onClick={onConfirm}
            >
              {action}
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DraftRow({
  title,
  postId,
  draftStatus,
  pendingSync,
  updatedAt,
  current,
  children,
}: {
  title: string;
  postId: number | null;
  draftStatus?: DraftSummary["draftStatus"];
  pendingSync?: boolean;
  updatedAt: string;
  current?: boolean;
  children: ReactNode;
}) {
  const ko = useLocale() === "ko";
  return (
    <li
      aria-current={current || undefined}
      className={cn(
        "flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6",
        current && "bg-muted/60",
      )}
    >
      <div className="min-w-0 flex-[1_1_14rem]">
        <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {current && (
            <span className="inline-flex items-center gap-1 font-semibold">
              <Check className="size-3" aria-hidden />
              {ko ? "현재 원고" : "Current"}
            </span>
          )}
          {pendingSync && (
            <span className="font-medium text-amber-800 dark:text-amber-300">
              {ko ? "동기화 대기" : "Sync pending"}
            </span>
          )}
          <span className="text-muted-foreground">
            {postId === null
              ? ko
                ? "새 글"
                : "New post"
              : ko
                ? "글 #" + postId + " 개정"
                : "Editing post #" + postId}
          </span>
        </div>
        <h3 className="line-clamp-2 break-words text-sm font-semibold">
          <DraftStatusBadge
            status={draftStatus}
            className="mr-1.5 align-middle"
          />
          {title}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {ko ? "수정 " : "Edited "}
          {formatTime(updatedAt, ko)}
        </p>
      </div>
      <div className="ml-auto flex items-center gap-1">{children}</div>
    </li>
  );
}

type Result<T> = T[] | "loading" | "error";

// 목록 함수의 참조가 바뀌어도 같은 화면을 계속 조회하지 않는다.
function useRows<T>(load: () => Promise<T[]>, revision: string | number) {
  const latest = useRef(load);
  useEffect(() => {
    latest.current = load;
  }, [load]);
  const [result, setResult] = useState<Result<T>>("loading");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    // 자동저장과 동시에 열린 확인창이나 검색 결과를 중간에 없애지 않는다.
    setResult((rows) => (Array.isArray(rows) ? rows : "loading"));
    // StrictMode가 즉시 정리한 첫 effect는 요청을 보내지 않는다.
    queueMicrotask(async () => {
      if (!active) return;
      try {
        const rows = await latest.current();
        if (active) setResult(rows);
      } catch {
        if (active) setResult("error");
      }
    });
    return () => {
      active = false;
    };
  }, [revision, reload]);
  return { result, refresh: () => setReload((n) => n + 1) };
}

function ListMessage({
  result,
  retry,
  empty,
  checkpoints = false,
}: {
  checkpoints?: boolean;
  result: "error" | "loading" | "empty";
  retry: () => void;
  empty: string;
}) {
  const ko = useLocale() === "ko";
  return (
    <div
      role="status"
      className="flex flex-col items-center gap-3 px-4 py-10 text-center text-sm text-muted-foreground"
    >
      {result === "loading" ? (
        <>
          <Loader2 aria-hidden className="motion-safe:animate-spin size-5" />
          {ko ? "불러오는 중…" : "Loading…"}
        </>
      ) : result === "error" ? (
        <>
          {checkpoints
            ? ko
              ? "체크포인트를 불러오지 못했어요."
              : "Could not load checkpoints."
            : ko
              ? "원고 목록을 불러오지 못했어요."
              : "Could not load your drafts."}
          <Button type="button" size="sm" variant="outline" onClick={retry}>
            <RefreshCw aria-hidden />
            {ko ? "다시 시도" : "Try again"}
          </Button>
        </>
      ) : (
        empty
      )}
    </div>
  );
}

interface PanelProps {
  drafts: ServerDrafts;
  query: string;
  disabled: boolean;
  run: (task: () => Promise<boolean>) => void;
}

function ServerList({ drafts, query, disabled, run }: PanelProps) {
  const ko = useLocale() === "ko";
  const [filter, setFilter] = useState<Filter>("ALL");
  const { result, refresh } = useRows(
    drafts.list,
    [drafts.lastSavedAt?.getTime(), drafts.lastLocalAt?.getTime()].join("/"),
  );
  const filters = {
    ALL: ko ? "전체" : "All",
    NEW: ko ? "새 글" : "New posts",
    REVISION: ko ? "기존 글 개정" : "Revisions",
  };
  const rows = Array.isArray(result)
    ? result.filter((row) => row.publishedPostId == null)
    : [];
  const visible = rows
    .filter(
      (row) =>
        matchesFilter(row, filter) &&
        draftTitle(row, ko).toLowerCase().includes(query),
    )
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  const open = ko ? "불러오기" : "Open";
  const remove = ko ? "삭제" : "Delete";
  return (
    <>
      <div
        role="group"
        aria-label={ko ? "원고 종류" : "Draft type"}
        className="flex flex-wrap items-center gap-1 border-b px-3 pb-2 sm:px-5"
      >
        {(Object.keys(filters) as Filter[]).map((key) => (
          <Button
            key={key}
            type="button"
            size="sm"
            variant={filter === key ? "secondary" : "ghost"}
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className="px-2"
          >
            {filters[key]}
            {Array.isArray(result) && (
              <span className="tabular-nums text-muted-foreground">
                {rows.filter((row) => matchesFilter(row, key)).length}
              </span>
            )}
          </Button>
        ))}
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="ml-auto"
          onClick={refresh}
          disabled={disabled || result === "loading"}
          aria-label={ko ? "목록 새로고침" : "Refresh drafts"}
        >
          <RefreshCw aria-hidden />
        </Button>
      </div>
      {!visible.length ? (
        <ListMessage
          result={Array.isArray(result) ? "empty" : result}
          retry={refresh}
          empty={
            rows.length || query
              ? ko
                ? "조건에 맞는 원고가 없어요."
                : "No matching drafts."
              : ko
                ? "아직 저장한 원고가 없어요."
                : "No saved drafts yet."
          }
        />
      ) : (
        <ul className="divide-y">
          {visible.map((row) => {
            const current = drafts.id === row.id;
            const title = draftTitle(row, ko);
            return (
              <DraftRow
                key={row.id}
                current={current}
                title={title}
                postId={row.postId}
                draftStatus={row.draftStatus}
                pendingSync={row.pendingSync || row.localOnly}
                updatedAt={row.updatedAt}
              >
                {!current && (
                  <Confirm
                    title={ko ? "이 원고를 불러올까요?" : "Open this draft?"}
                    description={
                      title +
                      "\n\n" +
                      (ko
                        ? "현재 변경 사항을 저장한 뒤 원고를 엽니다."
                        : "Your changes will be saved before switching.")
                    }
                    action={open}
                    onConfirm={() => run(() => drafts.open(row))}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9"
                      disabled={disabled}
                      aria-label={open + " · " + title}
                    >
                      {open}
                    </Button>
                  </Confirm>
                )}
                <Confirm
                  destructive
                  title={ko ? "원고를 삭제할까요?" : "Delete draft?"}
                  description={
                    title +
                    "\n\n" +
                    (current
                      ? ko
                        ? "현재 편집 중인 내용도 사라집니다. "
                        : "This will discard your current edits. "
                      : "") +
                    (ko
                      ? "이 원고와 연결된 체크포인트가 모두 삭제되어 복구할 수 없어요. 발행한 글은 그대로 남습니다."
                      : "This will permanently delete the draft and all its checkpoints. Published posts will stay unchanged.")
                  }
                  action={remove}
                  onConfirm={() =>
                    run(async () => {
                      const ok = await drafts.remove(row);
                      if (ok && !current) refresh();
                      return ok;
                    })
                  }
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={
                      disabled || (current && drafts.saveStatus === "conflict")
                    }
                    className="text-muted-foreground hover:text-red-700 dark:hover:text-red-400"
                    aria-label={remove + " · " + title}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </Confirm>
              </DraftRow>
            );
          })}
        </ul>
      )}
    </>
  );
}

function SyncStatus({ drafts, run, disabled }: Omit<PanelProps, "query">) {
  const ko = useLocale() === "ko";
  const { saveStatus: status, lastLocalAt, lastSavedAt } = drafts;
  const conflict = status === "conflict";
  const canExport =
    conflict || ["error", "localError", "offline"].includes(status);
  const local =
    status === "localError"
      ? savedLabel(status, ko)
      : status === "dirty"
        ? ko
          ? "저장 대기"
          : "Pending"
        : lastLocalAt
          ? formatTime(lastLocalAt, ko)
          : ko
            ? "기록 없음"
            : "No local save";
  const serverTime = lastSavedAt && formatTime(lastSavedAt, ko);
  const serverState =
    status === "local"
      ? ko
        ? "동기화 대기"
        : "Pending"
      : ["dirty", "localError", "idle", "saved"].includes(status)
        ? null
        : savedLabel(status, ko);
  const server =
    [serverState, serverTime].filter(Boolean).join(" · ") ||
    (ko ? "아직 동기화 안 됨" : "Not synced yet");
  return (
    <section className="mx-4 my-5 rounded-xl border bg-muted/30 p-4 sm:mx-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">
          {ko ? "현재 원고 자동저장" : "Autosave for this draft"}
        </h3>
        {!conflict && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9"
            disabled={disabled || status === "saving"}
            onClick={() => run(drafts.save)}
          >
            <RefreshCw
              aria-hidden
              className={cn(status === "saving" && "motion-safe:animate-spin")}
            />
            {ko ? "지금 동기화" : "Sync now"}
          </Button>
        )}
      </div>
      <dl
        className="mt-4 grid gap-4 border-t pt-4 text-sm sm:grid-cols-2"
        aria-live="polite"
      >
        <div>
          <dt className="flex items-center gap-2 font-medium">
            <Monitor className="size-4" aria-hidden />
            {ko ? "이 기기" : "This device"}
            <span className="text-xs font-normal text-muted-foreground">
              {ko ? "입력을 멈춘 뒤 3초" : "After 3 seconds idle"}
            </span>
          </dt>
          <dd className="ml-6 mt-1 text-xs text-muted-foreground">{local}</dd>
        </div>
        <div>
          <dt className="flex items-center gap-2 font-medium">
            <Cloud className="size-4" aria-hidden />
            {ko ? "서버" : "Server"}
            <span className="text-xs font-normal text-muted-foreground">
              {ko ? "5분마다" : "Every 5 minutes"}
            </span>
          </dt>
          <dd className="ml-6 mt-1 text-xs text-muted-foreground">{server}</dd>
        </div>
      </dl>
      {drafts.error && (
        <p
          role="alert"
          className="mt-3 break-words text-sm text-red-700 dark:text-red-400"
        >
          {drafts.error}
        </p>
      )}
      {canExport && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={drafts.exportCurrent}
          >
            <Download aria-hidden />
            {ko ? "JSON 저장" : "Export JSON"}
          </Button>
          {(conflict || status === "error") && (
            <Button
              type="button"
              size="sm"
              disabled={disabled}
              onClick={() => run(drafts.copy)}
            >
              <Copy aria-hidden />
              {ko ? "사본으로 저장" : "Save a copy"}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

export default function DraftController() {
  const ko = useLocale() === "ko";
  const { serverDrafts: drafts } = useBlogEditorContext();
  const [query, setQuery] = useState("");
  const search = ko ? "제목으로 검색" : "Search by title";
  const [failed, setFailed] = useState(false);
  const run = async (task: () => Promise<boolean>) => {
    setFailed(false);
    try {
      setFailed(!(await task()));
    } catch {
      setFailed(true);
    }
  };
  const actions = { drafts, run, disabled: drafts.busy };
  return (
    <>
      <SyncStatus {...actions} />
      {failed && !drafts.error && (
        <p
          role="alert"
          className="mx-4 mb-3 text-sm text-red-700 dark:text-red-400 sm:mx-6"
        >
          {ko
            ? "작업을 완료하지 못했어요. 원고를 확인하고 다시 시도해 주세요."
            : "Could not complete the action. Check your draft and try again."}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-1 sm:px-6">
        <h3 className="text-base font-semibold">
          {ko ? "미발행 원고" : "Unpublished drafts"}
        </h3>
        <Button
          type="button"
          size="sm"
          className="h-9"
          disabled={drafts.busy}
          onClick={() => run(drafts.create)}
        >
          <Plus aria-hidden />
          {ko ? "새 글" : "New post"}
        </Button>
        <div className="relative w-full">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="pl-9"
            placeholder={search}
            aria-label={search}
          />
        </div>
      </div>
      <ServerList {...actions} query={query.trim().toLowerCase()} />
    </>
  );
}

export function Checkpoints() {
  const ko = useLocale() === "ko";
  const { serverDrafts: drafts } = useBlogEditorContext();
  const [label, setLabel] = useState("");
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const { result, refresh } = useRows<Checkpoint>(drafts.checkpoints, 0);
  const restore = ko ? "불러오기" : "Restore";
  async function submit(item?: Checkpoint) {
    if (drafts.busy) return;
    setMessage("");
    try {
      const ok = item
        ? await drafts.restoreCheckpoint(item)
        : await drafts.checkpoint(label.trim());
      if (!ok) throw new Error();
      setFailed(false);
      if (!item) {
        setLabel("");
        refresh();
      }
      setMessage(
        item
          ? ko
            ? "원고를 불러왔어요."
            : "Checkpoint restored."
          : ko
            ? "체크포인트를 만들었어요."
            : "Checkpoint saved.",
      );
    } catch {
      setFailed(true);
      setMessage(
        item
          ? ko
            ? "체크포인트를 불러오지 못했어요. 현재 원고를 확인해 주세요."
            : "Could not restore the checkpoint. Check your draft."
          : ko
            ? "체크포인트를 만들지 못했어요. 연결을 확인한 뒤 다시 시도해 주세요."
            : "Could not save this checkpoint. Check your connection and retry.",
      );
    }
  }
  return (
    <>
      <form
        className="mx-4 my-5 space-y-3 rounded-xl border bg-muted/30 p-4 sm:mx-6"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div>
          <h3 className="text-base font-semibold">
            {ko ? "지금 상태 남기기" : "Save this version"}
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {ko
              ? "큰 수정을 시작하기 전에 현재 원고를 보관하세요. 이후 자동저장이 이 체크포인트를 덮어쓰지 않아요."
              : "Save a snapshot before making changes. Autosave keeps these checkpoints intact."}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="min-w-0 flex-1 text-sm font-medium">
            {ko ? "체크포인트 이름 (선택)" : "Checkpoint name (optional)"}
            <Input
              containerClassName="mt-1.5"
              className="h-10"
              value={label}
              disabled={drafts.busy}
              maxLength={100}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={
                ko
                  ? "예) 도입부 고치기 전"
                  : "e.g. Before rewriting the introduction"
              }
            />
          </label>
          <Button type="submit" className="h-10" disabled={drafts.busy}>
            <BookmarkPlus aria-hidden />
            {ko ? "체크포인트 만들기" : "Save checkpoint"}
          </Button>
        </div>
        {message && (
          <p
            role={failed ? "alert" : "status"}
            className={cn(
              "text-sm",
              failed
                ? "text-red-700 dark:text-red-400"
                : "text-emerald-700 dark:text-emerald-400",
            )}
          >
            {message}
          </p>
        )}
      </form>
      <div className="flex items-center justify-between border-b px-4 pb-2 sm:px-6">
        <h3 className="font-semibold">
          {ko ? "이 원고의 체크포인트" : "Checkpoints for this draft"}
        </h3>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={refresh}
          disabled={drafts.busy || result === "loading"}
          aria-label={ko ? "체크포인트 새로고침" : "Refresh checkpoints"}
        >
          <RefreshCw aria-hidden />
        </Button>
      </div>
      {!Array.isArray(result) || !result.length ? (
        <ListMessage
          checkpoints
          result={Array.isArray(result) ? "empty" : result}
          retry={refresh}
          empty={ko ? "아직 만든 체크포인트가 없어요." : "No checkpoints yet."}
        />
      ) : (
        <ul className="divide-y">
          {[...result]
            .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
            .map((item) => {
              const time = formatTime(item.createdAt, ko);
              const name = item.label || draftTitle(item, ko);
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-6"
                >
                  <div className="min-w-0 flex-[1_1_12rem]">
                    <p className="break-words text-sm font-semibold">{name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{time}</p>
                  </div>
                  <Confirm
                    title={
                      ko
                        ? "이 시점으로 돌아갈까요?"
                        : "Restore this checkpoint?"
                    }
                    description={
                      name +
                      " · " +
                      time +
                      "\n\n" +
                      (ko
                        ? "현재 원고를 이 시점의 내용으로 바꿉니다. 지금 상태도 남기려면 먼저 체크포인트를 만드세요."
                        : "This replaces your current draft. To keep your edits, save a checkpoint first.")
                    }
                    action={restore}
                    onConfirm={() => void submit(item)}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9"
                      aria-label={restore + " · " + name + " · " + time}
                      disabled={drafts.busy}
                    >
                      <History aria-hidden />
                      {restore}
                    </Button>
                  </Confirm>
                </li>
              );
            })}
        </ul>
      )}
    </>
  );
}
