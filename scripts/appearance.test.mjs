import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import {
  badgePositions,
  defaultCardAppearance,
} from "../src/constants/appearance.ts";

// 로컬 Node 테스트에만 Next.js 요청 컨텍스트와 태그 무효화를 대체한다.
process.env.NEXT_PUBLIC_API_BASE_URL = "https://api.example.test";
process.env.API_INTERNAL_URL = "http://api.internal.test";
const context = {
  role: "host",
  reads: 0,
  tags: [],
  calls: [],
  card: defaultCardAppearance,
};
globalThis.testAppearance = context;
const stubs = {
  "next/headers": `
    export function headers() {
      testAppearance.reads++;
      return new Headers({"cf-ray": "request-id", "user-agent": "reader", "cf-connecting-ip":"192.0.2.1"});
    }
    export function cookies() {
      testAppearance.reads++;
      return { get: name => name === 'accessToken' ? {name, value: 'test-only'} : undefined };
    }`,
  "next/cache":
    "export const revalidateTag = tag => testAppearance.tags.push(tag)",
  "@/services/api/auth/server":
    "export const getCurrentUser = async () => ({role:testAppearance.role})",
};
const hooks = registerHooks({
  resolve(name, ctx, next) {
    if (Object.hasOwn(stubs, name)) {
      return {
        shortCircuit: true,
        url: "data:text/javascript," + encodeURIComponent(stubs[name]),
      };
    }
    if (name.startsWith("@/")) {
      const file =
        name === "@/services/lib/serverFetch" ? name + "/index" : name;
      return {
        shortCircuit: true,
        url: new URL("../src/" + file.slice(2) + ".ts", import.meta.url).href,
      };
    }
    return next(name, ctx);
  },
});
const { default: serverFetch } = await import(
  "../src/services/lib/serverFetch/index.ts"
);
const { getCardAppearance } = await import(
  "../src/services/api/appearance.server.ts"
);
const { saveCardAppearance } = await import(
  "../src/app/[locale]/admin/appearance/actions.ts"
);
hooks.deregister();

const url = "https://api.example.test/appearance";
test.beforeEach((t) => {
  Object.assign(context, {
    role: "host",
    reads: 0,
    tags: [],
    calls: [],
    card: defaultCardAppearance,
  });
  t.mock.method(globalThis, "fetch", async (url, init) => {
    context.calls.push({ url, init });
    if (init.method === "PATCH")
      context.card = JSON.parse(init.body).blog.postCard;
    return Response.json({ blog: { postCard: context.card } });
  });
});

test("외관은 내부 주소로 읽고 방문자 컨텍스트 없이 태그를 공유한다", async () => {
  assert.deepEqual(await getCardAppearance(), defaultCardAppearance);
  const { url, init } = context.calls[0];
  assert.equal(url, "http://api.internal.test/appearance");
  assert.equal(context.reads, 0);
  assert.equal(init.credentials, "omit");
  assert.equal(init.headers, undefined);
  assert.deepEqual(init.next, { tags: ["appearance"], revalidate: 3600 });
});

test("shared에서는 호출자가 실수로 넘긴 헤더도 사용하지 않는다", async () => {
  await serverFetch(url, {
    scope: "shared",
    headers: { cookie: "not-shared", authorization: "not-shared" },
  });
  assert.equal(context.calls[0].init.headers, undefined);
  assert.equal(context.reads, 0);
});

test("기존 visitor와 skipAuth는 방문자 헤더를 유지한다", async () => {
  for (const skipAuth of [false, true]) {
    await serverFetch(url, { skipAuth, cache: "no-store" });
    const { init } = context.calls.at(-1);
    assert.equal(
      init.headers.get("cookie"),
      skipAuth ? null : "accessToken=test-only",
    );
    assert.equal(init.headers.get("cf-ray"), "request-id");
    assert.equal(init.cache, "no-store");
  }
  await serverFetch("https://external.example.test", { skipAuth: true });
  const { headers } = context.calls.at(-1).init;
  assert.equal(headers.has("cf-ray"), false);
  assert.equal(headers.has("cf-connecting-ip"), false);
});

test("기존 배지를 보존하고 펼침 방식이 없는 응답은 전체 너비로 읽는다", async () => {
  const legacy = { badgeStyle: "COMBINED", badgePosition: "BOTTOM_LEFT" };
  context.card = legacy;
  assert.deepEqual(await getCardAppearance(), {
    ...legacy,
    seriesLayout: "inline",
  });
  context.card = { ...legacy, seriesLayout: "accordion" };
  assert.deepEqual(await getCardAppearance(), context.card);
});

test("호스트가 두 펼침 방식과 모든 배지 배치를 저장할 때마다 캐시를 무효화한다", async () => {
  assert.equal(new Set(badgePositions).size, 6);
  for (const badge of [
    { badgeStyle: "COMBINED", badgePosition: "TOP_RIGHT" },
    ...badgePositions.map((badgePosition) => ({
      badgeStyle: "NOTCH",
      badgePosition,
    })),
  ]) {
    for (const seriesLayout of ["inline", "accordion"]) {
      const card = { ...badge, seriesLayout };
      assert.deepEqual(await saveCardAppearance(card), card);
      const { init } = context.calls.at(-1);
      assert.equal(init.method, "PATCH");
      assert.equal(init.headers.get("cookie"), "accessToken=test-only");
      assert.deepEqual(JSON.parse(init.body), { blog: { postCard: card } });
      assert.deepEqual(context.tags.splice(0), ["appearance"]);
    }
  }
});

test("권한 부족, 세로 방향, 저장 실패에는 설정 캐시를 유지한다", async (t) => {
  context.role = "member";
  assert.equal(await saveCardAppearance(defaultCardAppearance), null);
  context.role = "host";
  for (const seriesLayout of ["grid", null, undefined]) {
    assert.equal(
      await saveCardAppearance({ ...defaultCardAppearance, seriesLayout }),
      null,
    );
  }
  assert.equal(
    await saveCardAppearance({
      ...defaultCardAppearance,
      badgePosition: "MIDDLE_LEFT",
    }),
    null,
  );
  assert.equal(context.calls.length, 0);
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  assert.equal(await saveCardAppearance(defaultCardAppearance), null);
  assert.deepEqual(context.tags, []);
});

test("읽기 실패와 알 수 없는 응답은 기본 배치로 돌릴 수 있게 null로 구분한다", async (t) => {
  t.mock.method(console, "warn", () => {});
  context.card = { badgeStyle: "unknown" };
  assert.equal(await getCardAppearance(), null);
  context.card = { ...defaultCardAppearance, seriesLayout: "unknown" };
  assert.equal(await getCardAppearance(), null);
  t.mock.method(globalThis, "fetch", async () => {
    throw new Error("timeout");
  });
  assert.equal(await getCardAppearance(), null);
});
