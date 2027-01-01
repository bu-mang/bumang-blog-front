import type {
  DraftDocument,
  DraftSchema,
  DraftSummary,
  SavedDraft,
} from "@/services/api/blog/drafts";
import type { LocalDraft, Snapshot, localDrafts } from "@/lib/indexedDB";

export type SaveStatus =
  | "idle"
  | "dirty"
  | "saving"
  | "saved"
  | "local"
  | "offline"
  | "localError"
  | "conflict"
  | "error";
type Options = {
  policy: DraftSchema["autosave"];
  initial?: SavedDraft;
  read: () => Snapshot;
  storage: ReturnType<typeof localDrafts.bind>;
  send: (version: number, body: Blob) => Promise<DraftSummary>;
  online: () => boolean;
  onChange: (
    state: SaveStatus,
    row?: DraftSummary,
    local?: DraftSummary,
  ) => void;
};

function hasConflict(error: unknown) {
  const code = (error as { response?: { status?: number } })?.response?.status;
  return (
    (error instanceof Error && error.message === "DraftConflict") ||
    code === 403 ||
    code === 409 ||
    code === 404
  );
}

// 로컬 쓰기와 서버 요청을 각각 직렬화한다. 느린 서버가 다음 편집분의
// IndexedDB 커밋을 기다리게 하거나 응답이 새 입력을 지우지 않도록 한다.
export function draftWriter({
  policy,
  initial,
  read,
  storage,
  send,
  online,
  onChange,
}: Options) {
  let row: DraftSummary | undefined = initial?.pendingSync
    ? initial.version > 0
      ? { ...initial, updatedAt: initial.serverUpdatedAt ?? initial.updatedAt }
      : undefined
    : initial;
  let local: DraftSummary | undefined = initial?.pendingSync
    ? initial
    : undefined;
  let generation = 0,
    persisted = 0;
  let writes = Promise.resolve();
  let transfer: Promise<boolean> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let interval: ReturnType<typeof setInterval> | undefined;
  let stopped = true;
  let blocked = false;
  let localError = false;
  let networkError = false;
  let saving = false;
  let lastState: SaveStatus | undefined;

  function status(): SaveStatus {
    if (blocked) return "conflict";
    if (localError) return "localError";
    if (generation !== persisted) return "dirty";
    if (saving) return "saving";
    if (local && !online()) return "offline";
    if (networkError) return "error";
    return local ? "local" : row ? "saved" : "idle";
  }
  function notify(changed = false) {
    const state = status();
    if (!stopped && (changed || lastState !== state))
      onChange(state, row, local);
    lastState = state;
  }
  function enqueue<T>(job: () => Promise<T>) {
    const result = writes.then(job);
    writes = result.then(
      () => {},
      () => {},
    );
    return result;
  }
  function cancel() {
    clearTimeout(timer);
    timer = undefined;
  }
  function schedule() {
    if (stopped) return;
    generation++;
    cancel();
    timer = setTimeout(() => void saveLocal(), policy.localDebounceMs);
    notify();
  }
  function saveLocal(
    override?: Partial<DraftDocument>,
    force = false,
  ): Promise<LocalDraft | null | false> {
    cancel();
    if (stopped) return Promise.resolve(false);
    const point = generation;
    const needed =
      point !== persisted || !!override || (force && !row && !local);
    // 캡처만 에디터에서 한다. 직렬화와 본문 비교, DB 쓰기는 워커가 맡는다.
    let snapshot: Snapshot | undefined;
    try {
      if (needed) snapshot = { ...read(), override };
    } catch {
      localError = true;
      notify();
      return Promise.resolve(false);
    }
    return enqueue(async () => {
      try {
        if (snapshot) {
          const result = await storage.persist(
            snapshot,
            row?.version ?? 0,
            local?.localToken,
            force && !row && !local,
            row?.updatedAt,
          );
          local = result ?? undefined;
          persisted = point;
          localError = false;
          notify(true);
          return result;
        }
        return local?.localToken
          ? await storage.recover(local.localToken)
          : null;
      } catch (error) {
        blocked ||= hasConflict(error);
        localError = true;
        notify();
        return false as const;
      }
    });
  }
  function flush(
    override?: Partial<DraftDocument>,
    force = false,
    afterSync?: (row: DraftSummary) => Promise<void>,
  ): Promise<boolean> {
    if (stopped || blocked) return Promise.resolve(false);
    // 명시적 저장과 체크포인트는 클릭할 때의 입력을 먼저 확보한다.
    const captured = saveLocal(override, force);
    const previous = transfer;
    async function sync() {
      if (previous) await previous.catch(() => false);
      const copy = await captured;
      if (copy === false || blocked || stopped) return false;
      if (copy && copy.localToken !== lastSent) {
        if (!online()) {
          notify();
          return false;
        }
        saving = true;
        notify();
        try {
          const saved = await send(row?.version ?? 0, copy.body);
          await enqueue(async () => {
            await storage.ack(copy.localToken, saved);
            row = saved;
            lastSent = copy.localToken;
            if (local?.localToken === copy.localToken) local = undefined;
            else if (local)
              local = {
                ...local,
                serverUpdatedAt: saved.updatedAt,
                version: saved.version,
                localOnly: false,
              };
            networkError = false;
          });
        } catch (error) {
          blocked ||= hasConflict(error);
          networkError = true;
          return false;
        } finally {
          saving = false;
          notify(true);
        }
      }
      if (afterSync) {
        if (!row) return false;
        await afterSync(row);
      }
      return true;
    }
    const task = sync().finally(() => {
      if (transfer === task) transfer = undefined;
    });
    transfer = task;
    return task;
  }
  let lastSent: string | undefined;
  function tick() {
    if (
      !stopped &&
      !transfer &&
      !blocked &&
      (local || generation !== persisted)
    )
      void flush();
  }
  return {
    start() {
      stopped = false;
      void storage.start(read()).catch(() => {
        localError = true;
        notify();
      });
      clearInterval(interval);
      interval = setInterval(tick, policy.serverIntervalMs);
      notify();
    },
    stop() {
      stopped = true;
      cancel();
      clearInterval(interval);
      void storage.stop();
    },
    schedule,
    flush,
    saveLocal: () =>
      generation !== persisted ? saveLocal() : Promise.resolve(null),
    connectionChanged: () => notify(),
    get current() {
      return row;
    },
    get local() {
      return local;
    },
    get hasUnsaved() {
      return generation !== persisted || !!local || blocked || localError;
    },
    get needsWarning() {
      return generation !== persisted || blocked || localError;
    },
    get pending() {
      return transfer;
    },
    get idle() {
      return writes;
    },
  };
}
