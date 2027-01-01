import type { DraftJob, LocalDraft, Snapshot } from "./indexedDB";
import type {
  DraftSchema,
  DraftDocument,
  DraftSummary,
} from "@/services/api/blog/drafts";
import { documentFor } from "@/utils/editorDraft";

// 구형 BumangBlogDB.drafts와 별도다. 계정과 원고마다 미전송 최신본만 보관한다.
type Entry = {
  authorId: number;
  id: string;
  session: string;
  editVersion: number | null;
  summary: DraftSummary & { localToken: string };
  json: string;
};
type Editor = { schema: DraftSchema; original?: DraftDocument; last: string };
const editors = new Map<string, Editor>();
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection)
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("BumangDraftSync", 1);
      open.onupgradeneeded = () => {
        const store = open.result.createObjectStore("pending", {
          keyPath: ["authorId", "id"],
        });
        store.createIndex("author", "authorId");
      };
      open.onsuccess = () => {
        const db = open.result;
        db.onversionchange = () => {
          db.close();
          connection = undefined;
        };
        db.onclose = () => {
          connection = undefined;
        };
        resolve(db);
      };
      open.onerror = () => {
        connection = undefined;
        reject(open.error);
      };
    });
  return connection;
}

function serialize(editor: Editor, snapshot: Snapshot) {
  const doc = documentFor(editor.schema, editor.original, snapshot.fields);
  if (snapshot.override) Object.assign(doc, snapshot.override);
  return { doc, json: JSON.stringify(doc) };
}
function packet(entry: Entry): LocalDraft {
  return {
    ...entry.summary,
    body: new Blob([entry.json], { type: "application/json" }),
  };
}
function full(entry: Entry | undefined) {
  return entry ? { ...entry.summary, document: JSON.parse(entry.json) } : null;
}
async function run(job: DraftJob): Promise<unknown> {
  if (job.type === "start") {
    const editor = { schema: job.schema, original: job.original, last: "" };
    editor.last = serialize(editor, job.snapshot).json;
    editors.set(job.session, editor);
    return;
  }
  if (job.type === "stop") {
    editors.delete(job.session);
    return;
  }
  const db = await database();
  if (job.type === "list" || job.type === "latest") {
    const query = db
      .transaction("pending")
      .objectStore("pending")
      .index("author")
      .getAll(job.authorId);
    const items = await new Promise<Entry[]>((resolve, reject) => {
      query.onsuccess = () => resolve(query.result);
      query.onerror = () => reject(query.error);
    });
    items.sort((a, b) =>
      b.summary.updatedAt.localeCompare(a.summary.updatedAt),
    );
    if (job.type === "list") return items.map((e) => e.summary);
    return full(
      items.find(
        (e) =>
          e.summary.postId === job.postId && e.editVersion === job.editVersion,
      ),
    );
  }
  const editor = job.type === "save" ? editors.get(job.session) : undefined;
  if (job.type === "save" && !editor) throw Error("Missing editor session");
  const prepared =
    job.type === "save" ? serialize(editor!, job.snapshot) : undefined;
  const authorId = job.type === "save" ? editor!.schema.authorId : job.authorId;
  const key = [authorId, job.id];
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      "pending",
      job.type === "read" || job.type === "pending" ? "readonly" : "readwrite",
    );
    const store = tx.objectStore("pending");
    const get = store.get(key);
    let result: unknown;
    let failure = "Storage transaction failed";
    const conflict = () => {
      failure = "DraftConflict";
      tx.abort();
    };
    tx.onabort = () => reject(new Error(failure));
    tx.oncomplete = () => {
      if (prepared) editor!.last = prepared.json;
      resolve(result);
    };
    get.onsuccess = () => {
      const entry: Entry | undefined = get.result;
      if (job.type === "read") {
        result = full(entry);
        return;
      }
      if (job.type === "ack") {
        // 늦은 응답은 전송한 본문만 지운다. 그 사이의 새 입력은 버전만 전진시킨다.
        if (!entry) return;
        if (entry.summary.localToken === job.token) store.delete(key);
        else if (entry.session === job.session) {
          entry.summary.version = job.saved.version;
          entry.summary.serverUpdatedAt = job.saved.updatedAt;
          entry.summary.localOnly = false;
          store.put(entry);
        }
        return;
      }
      if (entry?.summary.localToken !== job.token) return conflict();
      if (job.type === "pending") {
        result = packet(entry!);
        return;
      }
      if (job.type === "remove") {
        store.delete(key);
        return;
      }
      const { doc, json } = prepared!;
      if (
        entry?.json === json ||
        (!entry && !job.force && editor!.last === json)
      ) {
        result = entry ? packet(entry) : null;
        return;
      }
      const next: Entry = {
        authorId,
        id: job.id,
        session: job.session,
        json,
        editVersion: doc.editVersion,
        summary: {
          id: job.id,
          title: doc.title,
          postId: doc.postId,
          draftStatus: doc.draftStatus,
          schemaVersion: editor!.schema.schemaVersion,
          version: job.version,
          updatedAt: new Date().toISOString(),
          serverUpdatedAt: job.serverUpdatedAt,
          localOnly: job.version === 0,
          pendingSync: true,
          localToken: crypto.randomUUID(),
          publishedPostId: null,
        },
      };
      store.put(next);
      result = packet(next);
    };
  });
}
let queue = Promise.resolve();
self.onmessage = ({
  data: { key, job },
}: MessageEvent<{ key: number; job: DraftJob }>) => {
  queue = queue.then(async () => {
    try {
      self.postMessage({ key, value: await run(job) });
    } catch (error) {
      self.postMessage({
        key,
        error: error instanceof Error ? error.message : "Storage unavailable",
      });
    }
  });
};
