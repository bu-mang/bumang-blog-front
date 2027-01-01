import type {
  DraftDocument,
  DraftSchema,
  DraftSummary,
  SavedDraft,
} from "@/services/api/blog/drafts";
import type { Fields } from "@/utils/editorDraft";

export type Snapshot = { fields: Fields; override?: Partial<DraftDocument> };
export type LocalDraft = DraftSummary & { localToken: string; body: Blob };
export type DraftJob =
  | { type: "list"; authorId: number }
  | { type: "read"; authorId: number; id: string }
  | { type: "latest"; authorId: number; postId: number; editVersion: number }
  | {
      type: "start";
      session: string;
      schema: DraftSchema;
      original?: DraftDocument;
      snapshot: Snapshot;
    }
  | { type: "stop"; session: string }
  | {
      type: "save";
      session: string;
      id: string;
      version: number;
      serverUpdatedAt?: string;
      token?: string;
      snapshot: Snapshot;
      force: boolean;
    }
  | {
      type: "ack";
      authorId: number;
      id: string;
      token: string;
      session: string;
      saved: DraftSummary;
    }
  | { type: "remove"; authorId: number; id: string; token: string }
  | { type: "pending"; authorId: number; id: string; token: string };

let worker: Worker | undefined;
let sequence = 0;
const pending = new Map<
  number,
  { resolve: (value: unknown) => void; reject: (error: Error) => void }
>();

// 탭마다 워커 하나를 공유한다. 저장, 확인 응답, 삭제는 워커가 접수 순서대로 실행한다.
function background() {
  if (worker) return worker;
  const port = new Worker(new URL("./draft.worker.ts", import.meta.url));
  port.onmessage = ({ data: { key, value, error } }) => {
    const task = pending.get(key);
    pending.delete(key);
    if (error) task?.reject(new Error(error));
    else task?.resolve(value);
  };
  port.onerror = port.onmessageerror = () => {
    for (const task of pending.values())
      task.reject(new Error("Draft storage unavailable"));
    pending.clear();
    port.terminate();
    worker = undefined;
  };
  worker = port;
  return port;
}

function request<T>(job: DraftJob) {
  return new Promise<T>((resolve, reject) => {
    const key = ++sequence;
    pending.set(key, { resolve: (value) => resolve(value as T), reject });
    try {
      background().postMessage({ key, job });
    } catch (error) {
      pending.delete(key);
      reject(error);
    }
  });
}
export const localDrafts = {
  read: (authorId: number, id: string) =>
    request<SavedDraft | null>({ type: "read", authorId, id }),
  latest: (authorId: number, postId: number, editVersion: number) =>
    request<SavedDraft | null>({
      type: "latest",
      authorId,
      postId,
      editVersion,
    }),
  list: (authorId: number) =>
    request<DraftSummary[]>({ type: "list", authorId }),
  remove: (authorId: number, id: string, token: string) =>
    request<void>({ type: "remove", authorId, id, token }),
  pending: (authorId: number, id: string, token: string) =>
    request<LocalDraft>({ type: "pending", authorId, id, token }),
  bind(schema: DraftSchema, id: string, original?: DraftDocument) {
    const session = crypto.randomUUID();
    const authorId = schema.authorId;
    return {
      start: (snapshot: Snapshot) =>
        request<void>({ type: "start", session, schema, original, snapshot }),
      stop: () => request<void>({ type: "stop", session }).catch(() => {}),
      persist: (
        snapshot: Snapshot,
        version: number,
        token: string | undefined,
        force: boolean,
        serverUpdatedAt?: string,
      ) =>
        request<LocalDraft | null>({
          type: "save",
          session,
          id,
          snapshot,
          version,
          token,
          force,
          serverUpdatedAt,
        }),
      ack: (token: string, saved: DraftSummary) =>
        request<void>({ type: "ack", authorId, id, session, token, saved }),
      recover: (token: string) => localDrafts.pending(authorId, id, token),
    };
  },
};
