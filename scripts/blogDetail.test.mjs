import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

// 서버 컴포넌트 밖에서 요청 단위 캐시와 HTTP만 대체한다.
const stubs = {
  react: "export const cache = fn => fn",
  "@/services/lib/serverFetch": "export default url => globalThis.fetch(url)",
};
const hooks = registerHooks({
  resolve(name, context, next) {
    if (Object.hasOwn(stubs, name)) {
      return {
        shortCircuit: true,
        url: "data:text/javascript," + encodeURIComponent(stubs[name]),
      };
    }
    if (name.startsWith("@/")) {
      return {
        shortCircuit: true,
        url: new URL("../src/" + name.slice(2) + ".ts", import.meta.url).href,
      };
    }
    return next(name, context);
  },
});
const { getBlogDetail } = await import(
  "../src/services/api/blog/[id].server.ts"
);
hooks.deregister();

test("글 번호가 될 수 없는 경로는 상세 API를 요청하지 않는다", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", () => assert.fail());
  for (const id of ["edit-me", "0", "-1", "1.2", "1e2", "2147483648"]) {
    assert.equal(await getBlogDetail(id), null);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test("없는 글과 완전히 숨긴 글만 null로 돌려주고 다른 실패는 전파한다", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => {
    throw Object.assign(new Error("not found"), { status: 404 });
  });
  assert.equal(await getBlogDetail("200"), null);
  assert.equal(await getBlogDetail("2147483647"), null);
  assert.equal(request.mock.callCount(), 2);
  for (const status of [401, 403, 500, undefined]) {
    const error = Object.assign(new Error("failed"), { status });
    request.mock.mockImplementationOnce(async () => {
      throw error;
    });
    await assert.rejects(getBlogDetail("200"), (err) => err === error);
  }
});
