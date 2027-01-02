import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useLocale } from "next-intl";
import { toast } from "react-toastify";
import { isAxiosError } from "axios";
import { localDrafts, type Snapshot } from "@/lib/indexedDB";
import {
  draftsApi,
  type Checkpoint,
  type DraftDocument,
  type DraftSchema,
  type DraftSummary,
  type SavedDraft,
  type DraftStatus,
} from "@/services/api/blog/drafts";
import type { RevisionDraft, Revision } from "@/utils/postRevisions";
import type { PostAccess } from "@/utils/postVisibility";
import { draftWriter, type SaveStatus } from "@/utils/draftWriter";
import type { GroupType, TagType } from "@/types";
import { documentFor, resolveDraftTaxonomy } from "@/utils/editorDraft";
import { watchPendingDrafts } from "@/lib/pendingDrafts";
import {
  leaveSavedEditor,
  usePageLeavePrevent,
} from "@/hooks/usePageLeavePrevent";

interface Options {
  groups: GroupType[];
  tags: TagType[];
  changedTaxonomy?: boolean;
  schema: DraftSchema;
  initial?: SavedDraft;
  read: () => Snapshot;
  status: DraftStatus | null;
  revision: RevisionDraft;
  originalAccess?: PostAccess;
}

export function downloadDraft(value: unknown, id: string) {
  const link = document.createElement("a");
  link.download = "draft-" + id + ".json";
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function useServerDrafts({
  groups,
  tags,
  changedTaxonomy,
  schema,
  initial,
  read,
  revision,
  originalAccess,
  status,
}: Options) {
  const ko = useLocale() === "ko";
  const { authorId } = schema;
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  useEffect(() => {
    if (changedTaxonomy)
      toast.warn(
        ko
          ? "분류가 바뀌었어요. 저장하기 전에 그룹과 카테고리, 태그를 확인해 주세요."
          : "Some labels changed. Review the group, category and tags before saving.",
        { toastId: "draft-taxonomy-" + id, autoClose: false },
      );
  }, [changedTaxonomy, ko, id]);
  const currentRead = useRef(read);
  const [row, setRow] = useState<DraftSummary | undefined>(initial);
  const [lastLocalAt, setLocalAt] = useState<Date | null>(() =>
    initial?.pendingSync ? new Date(initial.updatedAt) : null,
  );
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(
    initial?.pendingSync ? "local" : initial ? "saved" : "idle",
  );
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const checkpointAttempt = useRef<{
    id: string;
    version: number;
    label: string;
  }>();
  const [writer] = useState(() =>
    draftWriter({
      initial,
      policy: schema.autosave,
      read: () => currentRead.current(),
      storage: localDrafts.bind(schema, id, initial?.document),
      send: (version, body) => draftsApi.sync(schema, id, version, body),
      online: () => navigator.onLine,
      onChange(state, summary, pending) {
        setSaveStatus(state);
        setRow(summary);
        if (pending) setLocalAt(new Date(pending.updatedAt));
      },
    }),
  );
  const shouldWarn = useCallback(
    () => writer.needsWarning || locked.current,
    [writer],
  );
  const { disablePrevent } = usePageLeavePrevent({ enabled: true, shouldWarn });
  const error =
    saveStatus === "conflict"
      ? ko
        ? "다른 탭이나 기기에서 원고가 바뀌었어요. 지금 쓴 내용은 사본이나 JSON으로 보관해 주세요."
        : "This draft changed elsewhere. Save a copy or export JSON."
      : saveStatus === "localError"
        ? ko
          ? "이 기기에 저장하지 못했어요. 탭을 닫기 전에 JSON으로 보관해 주세요."
          : "Local save failed. Export JSON before closing this tab."
        : saveStatus === "error"
          ? ko
            ? "서버에 동기화하지 못했어요. 이 기기에 원고가 남아 있어요."
            : "Sync failed. Your pending draft is on this device."
          : null;
  const savedHere = !!lastLocalAt || !!row;
  useEffect(() => {
    if (initial || revision.postId || !savedHere) return;
    const url = new URL(window.location.href);
    if (url.searchParams.has("draft") || url.searchParams.has("id")) return;
    url.searchParams.set("draft", id);
    window.history.replaceState(window.history.state, "", url.href);
  }, [initial, revision.postId, id, savedHere]);
  useLayoutEffect(() => {
    writer.start();
    return () => writer.stop();
  }, [writer]);
  useLayoutEffect(() => {
    if (currentRead.current !== read) {
      currentRead.current = read;
      writer.schedule();
    }
  }, [read, writer]);
  useEffect(() => {
    const stopWatching = watchPendingDrafts(schema, id);
    function hide() {
      if (document.visibilityState === "hidden") void writer.saveLocal();
    }
    window.addEventListener("online", writer.connectionChanged);
    window.addEventListener("offline", writer.connectionChanged);
    document.addEventListener("visibilitychange", hide);
    return () => {
      stopWatching();
      window.removeEventListener("online", writer.connectionChanged);
      window.removeEventListener("offline", writer.connectionChanged);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [writer, schema, id]);

  function currentDocument() {
    return documentFor(schema, initial?.document, currentRead.current().fields);
  }
  async function run(action: () => Promise<boolean>) {
    if (locked.current) return false;
    locked.current = true;
    setBusy(true);
    try {
      return await action();
    } catch (err) {
      const conflict = isAxiosError(err) && err.response?.status === 409;
      toast.error(
        conflict
          ? ko
            ? "다른 곳에서 수정했어요. 내 원고 목록을 다시 열어 주세요."
            : "This draft changed elsewhere. Reload your drafts."
          : ko
            ? "원고 작업을 완료하지 못했어요. 현재 내용은 그대로예요."
            : "Could not complete the action. Your edits are still here.",
      );
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  function move(next?: DraftSummary) {
    const url = new URL(window.location.href);
    url.search = "";
    if (next?.postId) url.searchParams.set("id", String(next.postId));
    if (next) url.searchParams.set("draft", next.id);
    writer.stop();
    disablePrevent();
    leaveSavedEditor(() => window.location.replace(url.href));
    return true;
  }
  async function preserve() {
    // 원고 전환 시 네트워크를 기다리지 않는다. 미전송 원고는 다음 주기에 이어 보낸다.
    await writer.saveLocal();
    if (writer.needsWarning) {
      toast.error(
        ko
          ? "지금 편집 중인 내용을 먼저 저장해 주세요."
          : "Save your current changes first.",
      );
      return false;
    }
    return true;
  }
  async function newCopy(doc: DraftDocument) {
    const next = await draftsApi.save(schema, crypto.randomUUID(), 0, doc, {
      asCopy: true,
    });
    return move(next);
  }
  async function list() {
    const [remote, pending] = await Promise.allSettled([
      draftsApi.list(),
      localDrafts.list(authorId),
    ]);
    if (pending.status === "rejected") throw pending.reason;
    if (remote.status === "rejected" && !pending.value.length)
      throw remote.reason;
    const all = new Map<string, DraftSummary>();
    if (remote.status === "fulfilled")
      for (const item of remote.value) all.set(item.id, item);
    for (const item of pending.value) all.set(item.id, item);
    return [...all.values()];
  }
  function save() {
    return run(async () => {
      const ok = await writer.flush(undefined, true);
      if (ok) toast.success(ko ? "서버에 동기화했어요." : "Draft synced.");
      return ok;
    });
  }
  function checkpoint(label: string) {
    return run(async () =>
      writer.flush(undefined, true, async (saved) => {
        const attempt = checkpointAttempt.current;
        if (
          !attempt ||
          attempt.version !== saved.version ||
          attempt.label !== label
        )
          checkpointAttempt.current = {
            id: crypto.randomUUID(),
            version: saved.version,
            label,
          };
        await draftsApi.checkpoint(
          id,
          saved.version,
          checkpointAttempt.current!.id,
          label,
        );
        checkpointAttempt.current = undefined;
      }),
    );
  }
  function restoreCheckpoint(item: Checkpoint) {
    return run(async () => {
      const point = await draftsApi.readCheckpoint(id, item.id);
      if (
        point.schemaVersion !== schema.schemaVersion ||
        point.document.postId !== (revision.postId ?? null)
      )
        throw Error("Checkpoint origin mismatch");
      // 같은 원고의 기존 체크포인트만 읽는다. 분류 이동으로 갱신된 편집 버전은
      // 유지하고 저장 시 원고 버전과 발행본의 최신 편집 버전을 다시 검사한다.
      const resolved = resolveDraftTaxonomy(point.document, groups, tags);
      if (
        (resolved.changedTaxonomy ||
          point.document.editVersion !== (revision.editVersion ?? null)) &&
        !window.confirm(
          ko
            ? "체크포인트 이후 분류가 바뀌었어요. 삭제된 항목은 비우고 현재 그룹에 맞춰 복원할까요?"
            : "The taxonomy has changed. Restore with current groups and clear missing items?",
        )
      )
        return false;
      if (!(await writer.flush()) || writer.hasUnsaved || !writer.current)
        return false;
      const restored = await draftsApi.save(
        schema,
        id,
        writer.current.version,
        { ...resolved.document, editVersion: revision.editVersion ?? null },
      );
      return move(restored);
    });
  }
  return {
    id,
    disablePrevent,
    postId: revision.postId ?? null,
    status,
    saveStatus,
    lastLocalAt,
    lastSavedAt: row?.version
      ? new Date(row.serverUpdatedAt ?? row.updatedAt)
      : null,
    error,
    busy,
    list,
    save,
    checkpoint,
    restoreCheckpoint,
    checkpoints: () =>
      writer.current
        ? draftsApi.checkpoints(id)
        : Promise.resolve([] as Checkpoint[]),
    triggerSave: writer.schedule,
    emergencySave: async () => {
      if ((await writer.saveLocal()) === false) throw new Error("Save failed");
    },
    open: (next: DraftSummary) =>
      run(async () => (await preserve()) && move(next)),
    create: () => run(async () => (await preserve()) && move()),
    remove: (next: DraftSummary) =>
      run(async () => {
        if (next.id === id && (writer.needsWarning || writer.pending)) {
          toast.warn(
            ko
              ? "현재 편집분을 저장한 뒤 삭제해 주세요."
              : "Finish saving your edits before deleting.",
          );
          return false;
        }
        if (!next.localOnly) await draftsApi.remove(next);
        if (next.localToken)
          await localDrafts.remove(authorId, next.id, next.localToken);
        return next.id !== id || move();
      }),
    copy: () =>
      run(async () => {
        if (writer.pending) await writer.pending;
        return newCopy(currentDocument());
      }),
    exportCurrent: () => downloadDraft(currentDocument(), id),
    restore: (item: Revision) =>
      run(async () => {
        if (
          item.postId !== revision.postId ||
          !originalAccess ||
          !(await preserve())
        )
          return false;
        const current = currentDocument();
        return newCopy({
          ...schema.defaults,
          postId: item.postId,
          editVersion: current.editVersion,
          groupId: current.groupId,
          categoryId: current.categoryId,
          tagIds: current.tagIds,
          draftStatus: current.draftStatus,
          title: item.title,
          content: item.content,
          previewText: item.previewText ?? "",
          thumbnailUrl: item.thumbnailUrl,
          blockAudienceMap: item.blockAudienceMap,
          postAccess: originalAccess,
          restoredFromId: item.id,
          restoredFromNo: item.revisionNo,
          changeNote: ko
            ? "r" + item.revisionNo + "에서 복원"
            : "Restored from r" + item.revisionNo,
        });
      }),
    async publish(override: Partial<DraftDocument>, restoreReviewed: boolean) {
      if (locked.current) throw new Error("Busy");
      locked.current = true;
      setBusy(true);
      try {
        if (
          !(await writer.flush(override, true)) ||
          !writer.current ||
          writer.hasUnsaved
        )
          throw new Error("Save failed");
        const result = await draftsApi.publish(
          id,
          writer.current.version,
          restoreReviewed,
        );
        writer.stop();
        setRow({ ...writer.current, publishedPostId: result.postId });
        return result;
      } finally {
        locked.current = false;
        setBusy(false);
      }
    },
  };
}
export type ServerDrafts = ReturnType<typeof useServerDrafts>;
