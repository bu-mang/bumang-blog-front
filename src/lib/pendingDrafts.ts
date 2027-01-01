import { draftsApi, type DraftSchema } from "@/services/api/blog/drafts";
import { localDrafts } from "./indexedDB";

// 다른 원고로 이동하거나 탭을 닫아 전송을 못 한 경우에도, 다음 편집 세션에서
// 동기화를 이어 간다. 다른 탭에서 편집 중인 원고는 해당 탭의 타이머에 맡긴다.
export function watchPendingDrafts(schema: DraftSchema, activeId: string) {
  if (!navigator.locks) return () => {};
  const {
    authorId,
    autosave: { serverIntervalMs },
  } = schema;
  const lock = (id: string) => "blog-draft:" + authorId + ":" + id;
  let stopped = false;
  let release: () => void;
  const closed = new Promise<void>((resolve) => {
    release = resolve;
  });
  void navigator.locks
    .request(lock(activeId), { mode: "shared" }, () => closed)
    .catch(() => {});
  let running = false;
  async function tick() {
    if (!navigator.onLine || stopped || running) return;
    running = true;
    try {
      for (const row of await localDrafts.list(authorId)) {
        if (stopped) break;
        const token = row.localToken;
        if (
          row.id === activeId ||
          !token ||
          row.schemaVersion !== schema.schemaVersion
        )
          continue;
        await navigator.locks
          .request(lock(row.id), { ifAvailable: true }, async (held) => {
            if (!held || stopped) return;
            const pending = await localDrafts.pending(authorId, row.id, token);
            if (stopped) return;
            const saved = await draftsApi.sync(
              schema,
              row.id,
              pending.version,
              pending.body,
            );
            await localDrafts.remove(authorId, row.id, token);
            return saved;
          })
          .catch(() => {
            // 이전 버전, 다른 탭의 새 입력, 통신 실패 시 로컬본을 보존한다.
          });
      }
    } catch {
      // 로컬 저장소가 잠긴 경우 다음 주기에 재시도한다.
    } finally {
      running = false;
    }
  }
  const timer = setInterval(() => void tick(), serverIntervalMs);
  return () => {
    stopped = true;
    clearInterval(timer);
    release();
  };
}
