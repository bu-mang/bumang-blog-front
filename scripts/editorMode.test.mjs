import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolveObjectURL } from "node:buffer";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server.js";
import { canWritePost, editorPath } from "../src/utils/editorMode.ts";
import {
  demoData,
  demoImages,
} from "../src/components/pages/blog/demo/demoData.ts";

// next-intl과 페이지 미들웨어의 확장자 없는 경로만 Node에서 해석한다.
const hooks = registerHooks({
  resolve(id, context, next) {
    if (id === "next/server") return next("next/server.js", context);
    if (
      context.parentURL?.endsWith("/src/middleware.ts") &&
      id.startsWith("./")
    ) {
      return next(id + ".ts", context);
    }
    return next(id, context);
  },
});
const { default: middleware } = await import("../src/middleware.ts");
hooks.deregister();

test("호스트만 실제 편집기로 안내하고 그 밖의 방문자는 체험 화면으로 보낸다", () => {
  assert.equal(canWritePost("host"), true);
  assert.equal(editorPath("host"), "/blog/edit");
  for (const role of [
    undefined,
    null,
    "guest",
    "member",
    "public",
    "unknown",
  ]) {
    assert.equal(canWritePost(role), false);
    assert.equal(editorPath(role), "/blog/demo");
  }
});

test("비로그인 편집 주소는 언어만 보존하고 원고 식별자는 전달하지 않는다", async () => {
  for (const [input, target] of [
    ["/blog/edit?draft=example", "/ko/blog/demo"],
    ["/ko/blog/edit?id=74", "/ko/blog/demo"],
    ["/en/blog/edit/?id=32&draft=example", "/en/blog/demo"],
    ["/en/admin", "/en/login"],
  ]) {
    const res = await middleware(
      new NextRequest("https://example.invalid" + input),
    );
    assert.equal(
      res.headers.get("location"),
      "https://example.invalid" + target,
    );
  }
});

test("체험 화면에서는 로그인 세션 갱신을 호출하지 않는다", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw Error("Network request in demo");
  });
  for (const locale of ["ko", "en"]) {
    const res = await middleware(
      new NextRequest("https://example.invalid/" + locale + "/blog/demo", {
        headers: { cookie: "refreshToken=fixture" },
      }),
    );
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-security-policy"), /img-src .*blob:/);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test("체험 이미지 주소는 해당 편집기에만 속하며 닫을 때 모두 해제된다", () => {
  const first = demoImages(),
    second = demoImages();
  const f = new File(["test"], "example.png", { type: "image/png" });
  const url = first.add(f);
  assert.ok(url.startsWith("blob:"));
  assert.equal(first.owns(url), true);
  assert.equal(second.owns(url), false);
  assert.equal(first.owns("https://example.invalid/not-local.png"), false);
  assert.equal(
    first.add(new File(["text"], "test.txt", { type: "text/plain" })),
    undefined,
  );
  assert.equal(
    first.add(new File([], "empty.png", { type: "image/png" })),
    undefined,
  );
  assert.equal(
    first.add(
      new File([new Uint8Array(10 * 1024 * 1024 + 1)], "huge.png", {
        type: "image/png",
      }),
    ),
    undefined,
  );
  assert.ok(resolveObjectURL(url));
  first.clear();
  assert.equal(first.owns(url), false);
  assert.equal(resolveObjectURL(url), undefined);
});

test("한·영 체험에서는 예제 분류와 그룹, 저장되지 않는다는 안내를 제공한다", () => {
  for (const locale of ["ko", "en"]) {
    const { groupLists, tagLists, audience } = demoData(locale === "ko");
    const ids = groupLists.flatMap((g) => g.categories.map((c) => c.id));
    assert.equal(ids.length, new Set(ids).size);
    assert.ok(groupLists.every((g) => g.categories.length > 0));
    assert.ok(tagLists.length && audience.groups.length);
    const { blogEdit, login } = JSON.parse(
      readFileSync(new URL("../messages/" + locale + ".json", import.meta.url)),
    );
    assert.equal(blogEdit.demo.open, login.tooltips.perk.demo);
    if (locale === "ko") assert.equal(blogEdit.demo.open, "데모 글쓰기");
    assert.ok(
      blogEdit.demo.notice && blogEdit.demo.leave && blogEdit.demo.copy,
    );
    assert.equal(blogEdit.publish.visibility.limits, undefined);
  }
});
