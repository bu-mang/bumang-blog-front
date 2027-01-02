import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { draftWriter } from "../src/utils/draftWriter.ts";
import * as visibility from "../src/utils/postVisibility.ts";

// Node 테스트에서 편집기의 Next 모듈 별칭만 연결한다.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (
      ["@/utils/postRevisions", "@/utils/postVisibility"].includes(specifier)
    ) {
      return {
        shortCircuit: true,
        url: new URL("../src/" + specifier.slice(2) + ".ts", import.meta.url)
          .href,
      };
    }
    return next(specifier, context);
  },
});
const { documentFor, revisionOf, readDraft, seriesOf } = await import(
  "../src/utils/editorDraft.ts"
);
hooks.deregister();

const policy = { localDebounceMs: 3000, serverIntervalMs: 300000 };
const initial = {
  version: 4,
  id: "demo",
  draftStatus: "READY",
  publishedPostId: null,
  schemaVersion: 1,
  postId: null,
};

function fixture(t, { send, failLocal, offline = false } = {}) {
  t.mock.timers.enable({ apis: ["Date", "setTimeout", "setInterval"], now: 1 });
  let doc = { title: "", draftStatus: null },
    pending,
    saved,
    token = 0;
  const events = [],
    local = [],
    server = [];
  const storage = {
    async start() {},
    async stop() {},
    async persist({ fields, override }, version, expected, force) {
      if (failLocal) throw new Error("quota");
      assert.equal(pending?.localToken, expected);
      const data = { ...fields, ...override };
      if (
        JSON.stringify(data) ===
          JSON.stringify(saved || { title: "", draftStatus: null }) &&
        !force
      )
        return pending ?? null;
      local.push({ data, at: Date.now() });
      pending = {
        ...initial,
        version,
        localToken: String(++token),
        body: data,
      };
      saved = data;
      return pending;
    },
    async ack(value) {
      if (pending?.localToken === value) pending = undefined;
    },
    async recover(value) {
      assert.equal(value, pending?.localToken);
      return pending;
    },
  };
  const writer = draftWriter({
    policy,
    read: () => ({ fields: doc }),
    storage,
    send: async (version, body) => {
      server.push({ version, body, at: Date.now() });
      if (send) await send();
      return { ...initial, version: version + 1 };
    },
    onChange: (status) => events.push(status),
    online: () => !offline,
  });
  writer.start();
  t.after(() => writer.stop());
  return {
    writer,
    local,
    server,
    events,
    online: () => {
      offline = false;
      writer.connectionChanged();
    },
    edit: (title) => {
      doc = { ...doc, title };
      writer.schedule();
    },
    tick: async (n) => {
      t.mock.timers.tick(n);
      await writer.idle;
      await writer.pending;
    },
    pending: () => pending,
  };
}

test("빈 편집기와 변경 취소는 저장하지 않고, 3초 뒤 기기 한 건만 갱신한 뒤 5분에 전송한다", async (t) => {
  const { local, server, events, edit, tick, pending } = fixture(t);
  edit("취소");
  edit("");
  await tick(3000);
  assert.equal(local.length, 0);
  edit("가");
  await tick(2999);
  edit("가나");
  await tick(2999);
  assert.equal(local.length, 0);
  await tick(1);
  assert.equal(local.length, 1);
  assert.equal(events.at(-1), "local");
  edit("최종");
  await tick(3000);
  assert.equal(local.length, 2);
  assert.equal(pending().body.title, "최종");
  await tick(300000 - 11999 - 1);
  assert.equal(server.length, 0);
  await tick(1);
  assert.equal(server.length, 1);
  assert.equal(server[0].body.title, "최종");
  assert.equal(server[0].at, 300001);
  assert.equal(pending(), undefined);
  assert.equal(events.at(-1), "saved");
  await tick(600000);
  assert.equal(server.length, 1);
});
test("입력이 계속될 때도 5분 경계에서는 최신 입력을 먼저 기기에 기록한다", async (t) => {
  const { edit, local, server, tick } = fixture(t);
  for (let n = 0; n < 150; n++) {
    edit(String(n));
    await tick(2000);
  }
  assert.equal(local.length, 1);
  assert.equal(server.length, 1);
  assert.equal(server[0].body.title, "149");
});
test("느린 전송 중에도 다음 로컬 저장은 완료되고 이전 응답이 최신 입력을 지우지 않는다", async (t) => {
  let release;
  const slow = new Promise((resolve) => {
    release = resolve;
  });
  const { writer, edit, server, local, pending } = fixture(t, {
    send: () => slow,
  });
  edit("초고");
  const mark = [];
  const first = writer.flush(undefined, true, async (row) =>
    mark.push(row.version),
  );
  await writer.idle;
  await Promise.resolve();
  edit("계속 작성");
  t.mock.timers.tick(3000);
  await writer.idle;
  assert.equal(local.length, 2);
  assert.equal(server.length, 1);
  assert.equal(pending().body.title, "계속 작성");
  release();
  await first;
  assert.equal(pending().body.title, "계속 작성");
  assert.deepEqual(mark, [1]);
  assert.equal(server[0].body.title, "초고");
  await writer.flush();
  assert.equal(server[1].version, 1);
  assert.equal(pending(), undefined);
});
test("오프라인 로컬 저장을 보존하고 접속 후 다음 5분 주기에만 재전송한다", async (t) => {
  const { writer, online, edit, events, tick, server, pending } = fixture(t, {
    offline: true,
  });
  edit("네트워크 단절");
  await tick(3000);
  await tick(297000);
  assert.ok(pending());
  assert.equal(events.at(-1), "offline");
  assert.equal(writer.needsWarning, false);
  online();
  await tick(299999);
  assert.equal(server.length, 0);
  await tick(1);
  assert.equal(server.length, 1);
});
test("로컬 커밋 실패 시 서버 전송·체크포인트를 보류하고 입력을 보호한다", async (t) => {
  const { writer, edit, server, events } = fixture(t, { failLocal: true });
  edit("남겨야 할 입력");
  assert.equal(
    await writer.flush(undefined, true, async () => assert.fail()),
    false,
  );
  assert.equal(writer.needsWarning, true);
  assert.equal(server.length, 0);
  assert.equal(events.at(-1), "localError");
});
test("서버 통신 실패는 같은 버전으로 재시도하고, 409 뒤에는 로컬을 보존하고 전송만 중지한다", async (t) => {
  let status = 500;
  const { writer, edit, server, events, tick, pending } = fixture(t, {
    send: async () => {
      throw { response: { status } };
    },
  });
  edit("수정");
  await writer.flush();
  assert.equal(events.at(-1), "error");
  status = 409;
  await writer.flush();
  assert.equal(events.at(-1), "conflict");
  edit("계속 작성");
  await tick(300000);
  assert.equal(pending().body.title, "계속 작성");
  assert.deepEqual(
    server.map((x) => x.version),
    [0, 0],
  );
  assert.equal(await writer.flush(), false);
});
test("체크포인트와 주기 저장이 겹쳐도 같은 본문은 한 번만 전송한다", async (t) => {
  const { writer, server, edit, tick } = fixture(t);
  edit("원고");
  await tick(3000);
  const mark = [];
  const a = writer.flush();
  const b = writer.flush(undefined, true, async (row) =>
    mark.push(row.version),
  );
  await Promise.all([a, b]);
  assert.equal(server.length, 1);
  assert.deepEqual(mark, [1]);
  await writer.flush(undefined, true, async (row) => mark.push(row.version));
  assert.deepEqual(mark, [1, 1]);
  assert.equal(server.length, 1);
});
const defaults = {
  title: "",
  draftStatus: null,
  content: "[]",
  previewText: "",
  tagIds: [],
  postId: null,
  editVersion: null,
  categoryId: null,
  groupId: null,
  blockAudienceMap: {},
  postAccess: visibility.visibilityPreset("public"),
  nextField: "server default",
};
const schema = {
  schemaVersion: 1,
  defaults,
  fields: [
    ...Object.keys(defaults),
    "customPreview",
    "agentNames",
    "agents",
    "changeNote",
    "thumbnailUrl",
    "seriesSlug",
    "seriesOrder",
    "seriesBaseOrder",
  ],
};
const source = {
  title: "제목",
  content: [
    {
      id: "a",
      type: "paragraph",
      content: [{ type: "text", text: "본문", styles: {} }],
    },
  ],
  selectedGroup: null,
  selectedCategory: null,
  selectedTags: [],
  draftStatus: "DRAFT",
  postAccess: visibility.visibilityPreset("masked"),
  blockAudienceMap: { a: [2] },
  revision: { customPreview: "소개", agentNames: "A, B", changeNote: "설명" },
  thumbnailUrl: null,
  series: { seriesSlug: "test", seriesOrder: [0], seriesBaseOrder: [] },
};
test("서버에서 추가한 필드와 권한, 표시, 시리즈, 미리보기, 대표 이미지 설정을 보존한다", () => {
  const doc = documentFor(schema, undefined, source);
  assert.equal(doc.nextField, "server default");
  const restored = documentFor(
    schema,
    { ...doc, nextField: "saved" },
    {
      ...source,
      title: "고침",
      revision: revisionOf(doc),
      series: seriesOf(doc),
    },
  );
  assert.deepEqual(restored, { ...doc, nextField: "saved", title: "고침" });
  assert.deepEqual(doc.agents, ["A", "B"]);
  for (const draftStatus of [null, "DRAFT", "READY", "PUBLISHED"]) {
    const document = JSON.parse(JSON.stringify({ ...doc, draftStatus }));
    const row = { ...initial, document, draftStatus };
    assert.ok(readDraft(row, schema, null, [], []));
    assert.equal(
      readDraft({ ...row, publishedPostId: 7 }, schema, null, [], []),
      undefined,
    );
    assert.equal(
      readDraft({ ...row, schemaVersion: 2 }, schema, null, [], []),
      undefined,
    );
  }
  assert.throws(() =>
    documentFor({ ...schema, fields: ["title"] }, undefined, source),
  );
});

test("과거 원고는 이동한 카테고리의 새 그룹을 찾고 사라진 분류만 해제한다", () => {
  const doc = {
    ...documentFor(schema, undefined, source),
    groupId: 1,
    categoryId: 5,
    tagIds: [3, 4],
  };
  const before = structuredClone(doc);
  const groups = [{ id: 2, categories: [{ id: 5 }] }];
  const row = { ...initial, document: JSON.parse(JSON.stringify(doc)) };
  const moved = readDraft(row, schema, null, groups, [{ id: 4 }]);
  assert.equal(moved.group.id, 2);
  assert.equal(moved.category.id, 5);
  assert.deepEqual(moved.selectedTags, [{ id: 4 }]);
  assert.equal(moved.changedTaxonomy, true);
  const removed = readDraft(row, schema, null, [], []);
  assert.equal(removed.category, null);
  assert.equal(removed.group, null);
  assert.deepEqual(removed.selectedTags, []);
  assert.deepEqual(removed.content, moved.content);
  assert.deepEqual(doc, before);
});
