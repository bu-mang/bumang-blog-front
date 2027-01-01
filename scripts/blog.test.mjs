import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { stringify } from "yaml";
import { prepareDraft } from "./blog-draft.mjs";
import { publish } from "./blog-publish.mjs";
import { visibilityPreset } from "../src/utils/postVisibility.ts";

const open = visibilityPreset("public");
const sample = {
  title: "테스트용 글",
  previewText: "목록용 설명",
  type: "dev",
  group: "AI",
  category: "Agents",
  tags: ["sample"],
  postAccess: open,
  editSource: "ai_generated",
  agents: ["hemingway", "perkins"],
};
const manuscript = (overrides = {}, body = "첫 문단\n\n둘째 문단") =>
  "---\n" + stringify({ ...sample, ...overrides }) + "---\n\n" + body + "\n";
const rules = [{ text: "둘째 문단", groups: ["team", "peers"] }];
const existing = { slug: "notes", title: "개발 기록", episode: 2 };
const fixtures = {
  "categories/groups/menu": [
    {
      slug: "ai",
      label: "AI",
      categories: [{ id: 37, label: "Agents", slug: "agents" }],
    },
  ],
  tags: [{ id: 3, title: "sample", slug: "sample" }],
  "user-groups": [
    { id: 27, slug: "team", isActive: true },
    { id: 4, slug: "peers", isActive: true },
  ],
  "posts/series": [
    { seriesSlug: "notes", seriesTitle: "개발 기록", id: 14, episode: 1 },
  ],
  posts: { data: [] },
};
// 브라우저와 같은 방식으로 클로저 없이 발행 함수를 실행한다. 모든 HTTP 호출은 메모리 안에서 처리한다.
function server(changes = {}, savedChanges = {}) {
  const requests = [];
  let sent;
  const fetch = async (url, options) => {
    const path = new URL(url).pathname.slice(1);
    requests.push([path, options.method ?? "GET"]);
    let response = { ...fixtures, ...changes }[path];
    if (path === "posts" && options.method === "POST") {
      sent = JSON.parse(options.body);
      response = { id: 123 };
    }
    if (path === "posts/123")
      response = {
        ...sent,
        category: { id: sent.categoryId },
        tags: sent.tagIds.map((id) => ({ id })),
        episode: sent.seriesOrder?.length,
        ...savedChanges,
      };
    assert(response !== undefined, "unexpected request " + path);
    return { ok: true, json: async () => response };
  };
  const run = Function("fetch", "return (" + publish.toString() + ")")(fetch);
  return { requests, run, sent: () => sent };
}

test("독자별 등급과 마크다운, 분류, 그룹, 시리즈를 같은 생성 요청에 담는다", async () => {
  const access = {
    ...open,
    listed: "guest",
    body: "member",
    views: "host",
    thumbnail: "guest",
  };
  const draft = await prepareDraft(
    manuscript(
      { postAccess: access, blockAudiences: rules, series: existing },
      "첫 문단\n둘째 **문단**\n\n(삽화 자리)\n\n## 표\n|A|B|\n|---|---|\n|1|2|\n\n~~~js\n42\n~~~".replaceAll(
        "~~~",
        "\x60\x60\x60",
      ),
    ),
    { categoryId: 37 },
  );
  assert.equal(draft.summary.effective.title, "guest");
  assert.equal(draft.summary.effective.body, "member");
  assert.deepEqual(draft.review, ["preview", "blockAudiences"]);
  assert.deepEqual(draft.summary.code, ["js"]);
  assert.equal(draft.summary.tables, 1);
  const api = server();
  assert.deepEqual(await api.run(draft), { id: 123, verified: true });
  const payload = api.sent();
  assert.deepEqual(payload.postAccess, access);
  assert.deepEqual(payload.tagIds, [3]);
  assert.equal(payload.categoryId, 37);
  assert.equal(payload.seriesTitle, undefined);
  assert.deepEqual(payload.seriesBaseOrder, [14]);
  assert.deepEqual(payload.seriesOrder, [14, 0]);
  assert.deepEqual(payload.agents, sample.agents);
  assert.equal(payload.editSource, sample.editSource);
  assert.deepEqual(payload.blockAudienceMap, {
    [JSON.parse(payload.content)[1].id]: [27, 4],
  });
  assert(!payload.content.includes("삽화 자리"));
  for (const field of [
    "readPermission",
    "postVisibility",
    "blockAudiences",
    "group",
    "imageIdea",
  ])
    assert(!Object.hasOwn(payload, field));
});

test("전체 공개 구형 원고, 완전 숨김과 listed 하한, 썸네일 노출을 구분한다", async () => {
  const legacy = await prepareDraft(
    manuscript({ postAccess: undefined, readPermission: null }),
  );
  assert.deepEqual(legacy.dto.postAccess, open);
  const hidden = await prepareDraft(
    manuscript({ postAccess: visibilityPreset("hidden") }),
  );
  assert.equal(hidden.summary.preset, "hidden");
  assert.deepEqual(hidden.review, []);
  const floor = await prepareDraft(
    manuscript({ postAccess: { ...open, listed: "host", body: "member" } }),
    { hasImage: true },
  );
  assert.equal(floor.summary.effective.thumbnail, "host");
  assert.deepEqual(floor.review, []);
  const wide = await prepareDraft(
    manuscript({ postAccess: { ...open, body: "member", preview: "member" } }),
    { hasImage: true },
  );
  assert.deepEqual(wide.review, ["thumbnail"]);
});

test("발행 설정이 누락, 혼합, 오기되거나 구형 원고가 제한된 경우 중단한다", async () => {
  for (const bad of [
    { postAccess: undefined },
    { postAccess: { ...open, date: undefined } },
    { postAccess: { ...open, title: "admin" } },
    { readPermission: null },
    { postVisibility: {} },
    { postAccess: undefined, readPermission: "host" },
    {
      postAccess: undefined,
      readPermission: null,
      postAcess: { ...open, body: "host" },
    },
    { blockAudienceMap: { old: [3] } },
    { blockAudience: rules },
    { blockAudiences: null },
    { series: { slug: "a", episode: 1 } },
    { tags: ["sample", "sample"] },
  ])
    await assert.rejects(prepareDraft(manuscript(bad)));
  await assert.rejects(
    prepareDraft(
      manuscript().replace("title: 테스트용 글", "title: A\ntitle: B"),
    ),
    /YAML/,
  );
});

test("제한 문단 누락, 중복, 빈 그룹, 발췌문 유출을 거절한다", async () => {
  for (const bad of [
    { blockAudiences: [{ text: "다른 문단", groups: ["team"] }] },
    { blockAudiences: [{ text: "둘째 문단", groups: [] }] },
    { blockAudiences: [...rules, ...rules] },
    { blockAudiences: rules, previewText: "둘째 문단은 여기" },
    { blockAudiences: rules, series: { ...existing, title: "둘째 문단" } },
    { blockAudiences: rules, tags: ["둘째 문단"] },
  ])
    await assert.rejects(prepareDraft(manuscript(bad)));
  await assert.rejects(
    prepareDraft(manuscript({ blockAudiences: rules }, "둘째 문단\n둘째 문단")),
    /중복/,
  );
});

test("삽화 표시는 본문에서만 지우고 코드 예시와 제목 위 빈 줄 수를 보존한다", async () => {
  const code = "\x60\x60\x60text\n(삽화 자리)\n\x60\x60\x60";
  const raw = await prepareDraft(
    manuscript({}, "첫 줄\n\n(삽화 자리)\n\n\n## 제목\n" + code),
  );
  const blocks = JSON.parse(raw.dto.content);
  assert.deepEqual(
    blocks.map((b) => b.type),
    ["paragraph", "paragraph", "paragraph", "heading", "codeBlock"],
  );
  assert.equal(blocks[4].content[0].text.trim(), "(삽화 자리)");
  await assert.rejects(prepareDraft(manuscript({}, "(삽화 자리)")));
});

test("명시한 카테고리 ID, 그룹 또는 유형이 다르면 분류를 바꿔 발행하지 않는다", async () => {
  for (const [meta, categoryId] of [
    [{}, 16],
    [{ group: "Backend" }, 37],
    [{ type: "life" }, 37],
  ]) {
    const api = server();
    await assert.rejects(
      api.run(await prepareDraft(manuscript(meta), { categoryId })),
    );
    assert.deepEqual(api.requests, [["categories/groups/menu", "GET"]]);
  }
});

test("분류·태그·그룹·회차 검증 실패 시 썸네일도 글도 전송하지 않는다", async () => {
  for (const changes of [
    { "categories/groups/menu": [] },
    { tags: [] },
    { "user-groups": [] },
    {
      "user-groups": fixtures["user-groups"].map((x) => ({
        ...x,
        isActive: false,
      })),
    },
    { "posts/series": [] },
    {
      "posts/series": [
        { ...fixtures["posts/series"][0], seriesTitle: "다른 제목" },
      ],
    },
    { posts: { data: [{ title: sample.title }] } },
  ]) {
    const api = server(changes);
    const draft = await prepareDraft(
      manuscript({ blockAudiences: rules, series: existing }),
    );
    await assert.rejects(api.run({ ...draft, png: "unused" }));
    assert(api.requests.every(([, method]) => method === "GET"));
  }
});

test("새 시리즈 첫 회만 제목을 설정하고 기존 시리즈는 덮어쓰지 않는다", async () => {
  const api = server({ "posts/series": [] });
  await api.run(
    await prepareDraft(manuscript({ series: { ...existing, episode: 1 } })),
  );
  assert.equal(api.sent().seriesTitle, existing.title);
  assert.deepEqual(api.sent().seriesOrder, [0]);
  assert.deepEqual(api.sent().seriesBaseOrder, []);
  assert(!api.requests.some(([path]) => path === "user-groups"));
});

test("저장된 등급이나 문단 제한이 다르면 성공 처리하거나 재발행하지 않는다", async () => {
  for (const saved of [
    { postAccess: { ...open, date: "host" } },
    { blockAudienceMap: {} },
    { tags: [] },
  ]) {
    const api = server({}, saved);
    await assert.rejects(
      api.run(await prepareDraft(manuscript({ blockAudiences: rules }))),
      /재시도/,
    );
    assert.equal(
      api.requests.filter(([, method]) => method === "POST").length,
      1,
    );
  }
});

test("CLI는 기본이 로컬 검사이며 범위가 넓은 발췌문은 발행 전에 막는다", () => {
  const dir = mkdtempSync(join(tmpdir(), "blog-draft-"));
  try {
    const file = join(dir, "draft.md");
    writeFileSync(file, manuscript({ postAccess: visibilityPreset("info") }));
    const run = (...args) =>
      spawnSync(
        process.execPath,
        [
          "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
          fileURLToPath(new URL("./blog.mjs", import.meta.url)),
          file,
          ...args,
        ],
        { env: { ...process.env, BLOG_EGO_SPACE: "" }, encoding: "utf8" },
      );
    const local = run("37");
    assert.equal(local.status, 0, local.stderr);
    assert.deepEqual(JSON.parse(local.stdout).review, ["preview"]);
    assert(!local.stdout.includes(sample.title));
    const refused = run("--publish");
    assert.notEqual(refused.status, 0);
    assert.match(refused.stderr, /--reviewed-excerpts/);
    assert.notEqual(run("--publish", "--dry-run").status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
