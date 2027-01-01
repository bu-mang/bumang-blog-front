import { END_POINTS } from "@/constants/api/endpoints";
import ClientInstance from "@/services/lib/axios";
import type { CreatePostDto } from "@/types/dto/blog/edit";
import { isPostAccess } from "@/utils/postVisibility";

export type DraftStatus = "DRAFT" | "READY" | "PUBLISHED";

// 발행 요청에 없는 편집 중 입력과 개정 기준만 더한다. 공개 확인은 발행할 때 다시 받는다.
export type DraftDocument = Omit<
  CreatePostDto,
  | "categoryId"
  | "blockAudienceMap"
  | "clientRequestId"
  | "restoreReviewed"
  | "editVersion"
> & {
  draftStatus: DraftStatus | null;
  categoryId: number | null;
  groupId: number | null;
  postId: number | null;
  editVersion: number | null;
  blockAudienceMap: Record<string, number[]>;
  customPreview?: boolean;
  agentNames?: string;
  restoredFromNo?: number;
};
export interface DraftSchema {
  schemaVersion: number;
  authorId: number;
  defaults: DraftDocument;
  fields: string[];
  autosave: { localDebounceMs: number; serverIntervalMs: number };
}
export interface DraftSummary {
  localOnly?: boolean;
  pendingSync?: boolean;
  localToken?: string;
  serverUpdatedAt?: string;
  id: string;
  draftStatus: DraftStatus | null;
  publishedPostId: number | null;
  title: string;
  postId: number | null;
  updatedAt: string;
  version: number;
  schemaVersion: number;
}
export type SavedDraft = DraftSummary & { document: DraftDocument };
export type Checkpoint = {
  id: string;
  label: string | null;
  title: string;
  createdAt: string;
  version: number;
  schemaVersion: number;
};
const options = { timeout: 30000 };
export const draftsApi = {
  async schema(signal?: AbortSignal) {
    const { data } = await ClientInstance.get<DraftSchema>(
      END_POINTS.POST_DRAFT_SCHEMA,
      { signal },
    );
    if (
      data.schemaVersion !== 1 ||
      !Array.isArray(data.fields) ||
      !isPostAccess(data.defaults?.postAccess) ||
      !data.fields.includes("draftStatus") ||
      data.defaults.draftStatus !== null ||
      !data.fields.includes("blockAudienceMap") ||
      !data.fields.includes("postAccess") ||
      ![data.autosave?.localDebounceMs, data.autosave?.serverIntervalMs].every(
        (n) => Number.isInteger(n) && n > 0,
      )
    )
      throw new Error("Incompatible draft schema");
    return data;
  },
  async list() {
    return (await ClientInstance.get<DraftSummary[]>(END_POINTS.POST_DRAFTS))
      .data;
  },
  async read(id: string, signal?: AbortSignal) {
    return (
      await ClientInstance.get<SavedDraft>(END_POINTS.POST_DRAFT(id), {
        ...options,
        signal,
      })
    ).data;
  },
  async current(postId: number, editVersion: number, signal?: AbortSignal) {
    const { data } = await ClientInstance.get<{ draft: SavedDraft | null }>(
      END_POINTS.CURRENT_POST_DRAFT(postId),
      { ...options, params: { editVersion }, signal },
    );
    if (
      data.draft !== null &&
      (data.draft?.postId !== postId ||
        data.draft.document?.editVersion !== editVersion)
    )
      throw new Error("Unexpected draft origin");
    return data.draft;
  },
  async save(
    schema: DraftSchema,
    id: string,
    version: number,
    document: DraftDocument,
    { asCopy = false }: { asCopy?: boolean } = {},
  ) {
    return (
      await ClientInstance.put<DraftSummary>(
        END_POINTS.POST_DRAFT(id),
        {
          schemaVersion: schema.schemaVersion,
          authorId: schema.authorId,
          version,
          ...(asCopy ? { asCopy: true } : {}),
          document,
        },
        options,
      )
    ).data;
  },
  async sync(schema: DraftSchema, id: string, version: number, body: Blob) {
    const header = JSON.stringify({
      authorId: schema.authorId,
      schemaVersion: schema.schemaVersion,
      version,
    });
    // 본문 직렬화는 워커에서 마친다. axios가 입력 스레드에서 다시 파싱하지 않게 한다.
    const payload = new Blob([header.slice(0, -1), ',"document":', body, "}"], {
      type: "application/json",
    });
    return (
      await ClientInstance.put<DraftSummary>(
        END_POINTS.POST_DRAFT(id),
        payload,
        options,
      )
    ).data;
  },
  async checkpoints(id: string) {
    return (
      await ClientInstance.get<Checkpoint[]>(
        END_POINTS.DRAFT_CHECKPOINTS(id),
        options,
      )
    ).data;
  },
  async checkpoint(
    id: string,
    version: number,
    checkpointId: string,
    label: string,
  ) {
    return (
      await ClientInstance.post<Checkpoint>(
        END_POINTS.DRAFT_CHECKPOINTS(id),
        { version, checkpointId, label },
        options,
      )
    ).data;
  },
  async readCheckpoint(id: string, checkpointId: string) {
    return (
      await ClientInstance.get<Checkpoint & { document: DraftDocument }>(
        END_POINTS.DRAFT_CHECKPOINTS(id) +
          "/" +
          encodeURIComponent(checkpointId),
        options,
      )
    ).data;
  },
  async remove(row: DraftSummary) {
    await ClientInstance.delete(END_POINTS.POST_DRAFT(row.id), {
      params: { version: row.version },
    });
  },
  async publish(id: string, version: number, restoreReviewed: boolean) {
    return (
      await ClientInstance.post<{ postId: number }>(
        END_POINTS.PUBLISH_DRAFT(id),
        { version, restoreReviewed },
        options,
      )
    ).data;
  },
};
