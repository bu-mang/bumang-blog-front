"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import { useMutation, useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { History, Download, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useBlogEditorContext } from "@/contexts/BlogEditorContext";
import { useEditStore } from "@/store/edit";
import { saveDraft } from "@/lib/indexedDB";
import {
  getRevision,
  getRevisions,
  setRevisionVisibility,
} from "@/services/api/blog/revisions";
import {
  changedParagraphs,
  hasRestrictions,
  paragraphs,
  readBlocks,
  visibilityRequest,
  type Revision,
  type RevisionSummary,
} from "@/utils/postRevisions";
import { currentPreset } from "@/utils/postVisibility";
import { cn } from "@/utils/cn";
import RevisionStyleReport from "@/components/pages/blog/RevisionStyleReport";
import { sourceLabel } from "./RevisionFields";

function download(item: Revision) {
  const link = document.createElement("a");
  link.download = "post-" + item.postId + "-r" + item.revisionNo + ".json";
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(item, null, 2)], { type: "application/json" }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function label(item: RevisionSummary, ko: boolean) {
  return (
    (ko ? item.editionNo + "판" : "Edition " + item.editionNo) +
    " · r" +
    item.revisionNo
  );
}

function HistoryText({ item, other }: { item: Revision; other?: Revision }) {
  const ko = useLocale() === "ko";
  const blocks = readBlocks(item.content);
  const lines = paragraphs(blocks ?? []);
  const compared = changedParagraphs(
    lines,
    other ? paragraphs(readBlocks(other.content) ?? []) : lines,
  );
  return (
    <section
      aria-label={label(item, ko)}
      className="min-w-0 rounded-xl border px-4 py-5 sm:p-6"
    >
      <p className="text-xs text-muted-foreground">{label(item, ko)}</p>
      <h3 className="mb-5 mt-2 break-words text-xl font-semibold">
        {item.title}
      </h3>
      <details className="mb-5 break-all text-sm text-muted-foreground">
        <summary className="cursor-pointer">
          {ko ? "미리보기와 썸네일" : "Preview and thumbnail"}
        </summary>
        <p className="mt-2">{item.previewText || "—"}</p>
        <p className="mt-2">{item.thumbnailUrl || "—"}</p>
      </details>
      {!blocks && (
        <p role="alert">
          {ko
            ? "본문 형식을 읽을 수 없어요. JSON을 보관해 주세요."
            : "Unrecognized format. Download the JSON copy."}
        </p>
      )}
      <div
        tabIndex={0}
        data-lenis-prevent=""
        className="max-h-[50dvh] overflow-y-auto overscroll-contain pr-2 text-sm leading-7 [overflow-wrap:anywhere]"
      >
        {compared.map(({ text, changed }, i) => (
          <p
            key={i}
            className={cn(
              "whitespace-pre-wrap",
              changed && "bg-amber-100 dark:bg-amber-900/60",
            )}
          >
            {text || "\u00a0"}
          </p>
        ))}
      </div>
    </section>
  );
}

const privateQuery = {
  gcTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
} as const;
function useRevision(id: number, n: number | undefined) {
  return useQuery({
    ...privateQuery,
    queryKey: ["posts", id, "revisions", n],
    queryFn: ({ signal }) => getRevision(id, n!, signal),
    enabled: !!n,
  });
}

function HistoryPanel({
  postId,
  close,
  busy,
}: {
  postId: number;
  close: () => void;
  busy: (value: boolean) => void;
}) {
  const ko = useLocale() === "ko";
  const {
    revision,
    setRevision,
    getDraftData,
    loadDraftToEditor,
    setBlockAudienceMap,
    setPostAccess,
  } = useBlogEditorContext();
  const original = useEditStore((s) => s.editDraft);
  const [selected, setSelected] = useState<number>();
  const [compare, setCompare] = useState<number>();
  const [message, setMessage] = useState("");
  const [restoring, setRestoring] = useState(false);
  const list = useQuery({
    ...privateQuery,
    queryKey: ["posts", postId, "revisions"],
    queryFn: ({ signal }) => getRevisions(postId, signal),
  });
  const history = list.data;
  const rows = history?.items ?? [];
  const number = selected ?? history?.currentRevision;
  const left = useRevision(postId, number);
  const right = useRevision(postId, compare);
  const visibility = useMutation({
    mutationFn: setPublic,
    onMutate: () => {
      busy(true);
      setMessage("");
    },
    onSuccess: () =>
      setMessage(
        ko ? "판본 공개 설정을 저장했어요." : "Edition visibility saved.",
      ),
    onError: (err) =>
      setMessage(
        isAxiosError(err) && err.response?.status === 409
          ? ko
            ? "다른 편집이 반영됐어요. 최신 이력을 다시 확인해 주세요."
            : "A newer edit exists. Review the latest history."
          : ko
            ? "공개 설정을 변경하지 못했어요. 현재 글과 판본의 읽기 권한을 확인해 주세요."
            : "Unable to change visibility. Check access to both versions.",
      ),
    onSettled: async () => {
      await list.refetch();
      busy(false);
    },
  });
  async function setPublic(body: Parameters<typeof setRevisionVisibility>[2]) {
    return setRevisionVisibility(postId, number!, body);
  }
  const row = rows.find((r) => r.revisionNo === number);
  const item = left.data;
  if (list.isError || left.isError || right.isError)
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3">
        {ko ? "이력을 불러오지 못했어요." : "History unavailable."}
        <Button
          variant="outline"
          onClick={() => {
            void list.refetch();
            if (number) void left.refetch();
            if (compare) void right.refetch();
          }}
        >
          {ko ? "다시 시도" : "Retry"}
        </Button>
        {compare && (
          <Button variant="ghost" onClick={() => setCompare(undefined)}>
            {ko ? "비교 닫기" : "Close comparison"}
          </Button>
        )}
      </div>
    );
  if (!history)
    return <p role="status">{ko ? "이력 불러오는 중…" : "Loading history…"}</p>;
  const stale = history.editVersion !== revision.editVersion;
  const blocks = item && readBlocks(item.content);
  const restricted =
    !original ||
    !original.postAccess ||
    currentPreset(original.postAccess) !== "public" ||
    hasRestrictions(original.content, original.blockAudienceMap ?? {}) ||
    !blocks ||
    !item ||
    currentPreset(item.postAccess) !== "public" ||
    hasRestrictions(blocks, item.blockAudienceMap);
  const [before, after] =
    item && right.data && item.revisionNo > right.data.revisionNo
      ? [right.data, item]
      : [item, right.data];
  const previous = rows.find(
    (r) => r.editionNo === row?.editionNo && r.isPublic,
  );
  const pending = visibility.isPending || restoring;
  const toggle = () => {
    if (!row || pending || stale) return;
    const prompt = row.isPublic
      ? ko
        ? "이 판본의 공개를 중지할까요?"
        : "Unpublish this edition?"
      : (previous
          ? ko
            ? "기존 공개본 r" + previous.revisionNo + "을 교체합니다. "
            : "This will replace r" + previous.revisionNo + ". "
          : "") +
        (ko
          ? "r" +
            row.revisionNo +
            "의 제목과 본문을 누구나 볼 수 있게 공개할까요?"
          : "Allow anyone to read the title and body of r" +
            row.revisionNo +
            "?");
    if (window.confirm(prompt))
      visibility.mutate(visibilityRequest(history, row));
  };
  async function restore() {
    if (
      !original?.postAccess ||
      !item ||
      !blocks ||
      stale ||
      pending ||
      item.postId !== postId
    )
      return;
    if (
      !window.confirm(
        ko
          ? "지금 작성 중인 내용을 이 브라우저에 임시저장하고 선택한 원고를 불러올까요? 발행할 때까지 게시물은 그대로예요."
          : "Save your current draft in this browser and load this revision? The published post will stay unchanged.",
      )
    )
      return;
    busy(true);
    setRestoring(true);
    setMessage("");
    try {
      const current = getDraftData();
      await saveDraft(current);
      loadDraftToEditor(
        item.title,
        blocks,
        current.selectedGroup,
        current.selectedCategory,
        current.selectedTags,
        Date.now(),
      );
      setBlockAudienceMap(item.blockAudienceMap);
      setPostAccess(original.postAccess);
      setRevision({
        postId,
        editVersion: revision.editVersion,
        restoredFromId: item.id,
        restoredFromNo: item.revisionNo,
        thumbnailUrl: item.thumbnailUrl,
        previewText: item.previewText ?? "",
        changeNote: ko
          ? "r" + item.revisionNo + "에서 복원"
          : "Restored from r" + item.revisionNo,
      });
      close();
    } catch {
      setMessage(
        ko
          ? "복원하지 못했어요. 브라우저 저장 공간이나 본문 형식을 확인해 주세요."
          : "Unable to restore. Check browser storage and content format.",
      );
    } finally {
      setRestoring(false);
      busy(false);
    }
  }
  return (
    <div
      data-lenis-prevent=""
      className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-6 sm:px-6"
    >
      {stale && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {ko
            ? "편집을 시작한 후 글이 변경됐어요. 초안을 보관하고 최신 글에서 다시 시작해 주세요."
            : "The post changed. Save your draft and reopen the latest version."}
        </p>
      )}
      <div className="grid min-w-0 gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav
          aria-label={ko ? "수정 이력" : "Revision history"}
          data-lenis-prevent=""
          className="max-h-40 space-y-1 overflow-y-auto overscroll-contain rounded-lg border p-1 lg:max-h-[65dvh]"
        >
          {rows.map((r) => (
            <button
              type="button"
              key={r.id}
              aria-current={number === r.revisionNo}
              disabled={pending}
              className={cn(
                "block w-full break-words rounded-md border border-transparent p-3 text-left text-xs hover:bg-muted",
                number === r.revisionNo && "border-border bg-muted",
              )}
              onClick={() => {
                setSelected(r.revisionNo);
                setMessage("");
                if (r.revisionNo === compare) setCompare(undefined);
              }}
            >
              <span className="flex flex-wrap items-center gap-2 font-semibold">
                {label(r, ko)}
                {r.revisionNo === history.currentRevision && (
                  <span>{ko ? "현재" : "Current"}</span>
                )}
                {r.isPublic && (
                  <span className="text-emerald-700 dark:text-emerald-400">
                    {ko ? "공개" : "Public"}
                  </span>
                )}
              </span>
              <span className="mt-1 block text-muted-foreground">
                {r.isBaseline && (ko ? "최초 보관 · " : "Baseline · ")}
                {new Date(r.createdAt).toLocaleDateString(
                  ko ? "ko-KR" : "en-US",
                )}
              </span>
              <span className="mt-1 line-clamp-2 leading-5">
                {r.changeNote || r.title}
              </span>
            </button>
          ))}
        </nav>
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex max-w-full items-center gap-2 text-sm">
              {ko ? "비교" : "Compare"}
              <select
                className="max-w-[58vw] rounded-md border bg-background px-2 py-1.5 text-sm"
                value={compare ?? ""}
                disabled={pending}
                onChange={(e) =>
                  setCompare(Number(e.target.value) || undefined)
                }
              >
                <option value="">
                  {ko ? "선택한 이력만 읽기" : "Read selected revision"}
                </option>
                {rows.map(
                  (r) =>
                    r.revisionNo !== number && (
                      <option key={r.id} value={r.revisionNo}>
                        {label(r, ko)}
                      </option>
                    ),
                )}
              </select>
            </label>
            {item && (
              <Button size="sm" variant="ghost" onClick={() => download(item)}>
                <Download size={14} />
                {ko ? "JSON 저장" : "Save JSON"}
              </Button>
            )}
          </div>
          {message && (
            <p role="status" className="text-sm">
              {message}
            </p>
          )}
          {row && item ? (
            <>
              <div className="space-y-1 break-words text-sm">
                <p className="text-muted-foreground">
                  {sourceLabel(item.editSource, ko)}
                  {item.agents.length ? " · " + item.agents.join(", ") : ""}
                  {item.restoredFromId
                    ? " · " +
                      (ko ? "복원" : "Restore") +
                      " r" +
                      (rows.find((r) => r.id === item.restoredFromId)
                        ?.revisionNo ?? "?")
                    : ""}
                </p>
                {item.changeNote && (
                  <p className="whitespace-pre-wrap">{item.changeNote}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {item.revisionNo !== history.currentRevision && (
                  <Button
                    size="sm"
                    disabled={pending || stale || !blocks}
                    onClick={restore}
                  >
                    <RotateCcw size={14} />
                    {ko ? "이 원고로 편집" : "Edit this revision"}
                  </Button>
                )}
                {item.editionNo < history.currentEdition && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pending || stale || (restricted && !row.isPublic)}
                    onClick={toggle}
                  >
                    {row.isPublic
                      ? ko
                        ? "공개 중지"
                        : "Unpublish"
                      : ko
                        ? "이 판본 공개"
                        : "Publish this edition"}
                  </Button>
                )}
              </div>
              {restricted && (
                <p className="text-xs text-muted-foreground">
                  {ko
                    ? "현재 글이나 과거 원고에 열람 제한이 있으면 판본을 공개할 수 없어요."
                    : "Both versions must be unrestricted for public access."}
                </p>
              )}
              {compare && !right.data ? (
                <p role="status">
                  {ko ? "비교할 원고 불러오는 중…" : "Loading comparison…"}
                </p>
              ) : (
                <>
                  {before && after && (
                    <>
                      <RevisionStyleReport
                        before={before.content}
                        after={after.content}
                        beforeAudience={before.blockAudienceMap}
                        afterAudience={after.blockAudienceMap}
                      />
                      <p className="text-xs text-muted-foreground">
                        {ko
                          ? "상대 원고에 없는 문단에 색을 입혔어요. 서식과 문단 순서는 비교에서 제외해요."
                          : "Highlighted text appears only on one side. Formatting and order are ignored."}
                      </p>
                    </>
                  )}
                  <div
                    className={cn(
                      "grid min-w-0 gap-3",
                      right.data && "md:grid-cols-2",
                    )}
                  >
                    {before && (
                      <HistoryText
                        key={before.id}
                        item={before}
                        other={after}
                      />
                    )}
                    {after && (
                      <HistoryText key={after.id} item={after} other={before} />
                    )}
                  </div>
                </>
              )}
            </>
          ) : (
            <p role="status">
              {ko ? "원고 불러오는 중…" : "Loading revision…"}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function RevisionHistory() {
  const ko = useLocale() === "ko";
  const { revision } = useBlogEditorContext();
  const original = useEditStore((s) => s.editDraft);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!revision.postId || !original) return null;
  return (
    <div className="mb-1 flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-muted-foreground">
      <span>
        {ko
          ? original.currentEdition + "판"
          : "Edition " + original.currentEdition}{" "}
        · r{original.currentRevision}
        {revision.restoredFromNo &&
          (ko
            ? " · r" + revision.restoredFromNo + "에서 복원 중"
            : " · Restoring r" + revision.restoredFromNo)}
      </span>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!busy) setOpen(value);
        }}
      >
        <DialogTrigger asChild>
          <Button type="button" variant="outline" size="sm">
            <History size={14} />
            {ko ? "수정 이력" : "Revision history"}
          </Button>
        </DialogTrigger>
        <DialogContent className="flex max-h-[92dvh] w-[96vw] max-w-6xl flex-col overflow-hidden p-0">
          <DialogHeader className="border-b px-4 py-5 text-left sm:px-6">
            <DialogTitle>{ko ? "수정 이력" : "Revision history"}</DialogTitle>
            <DialogDescription>
              {ko
                ? "보관한 원고는 작성자만 볼 수 있어요. 이전 판은 한 판에 하나씩 공개할 수 있어요."
                : "History is private. You can share one revision of each previous edition."}
            </DialogDescription>
          </DialogHeader>
          {open && (
            <HistoryPanel
              postId={revision.postId}
              close={() => setOpen(false)}
              busy={setBusy}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
