import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blogPosting,
  postAlternates,
  publicPostUrls,
  siteUrl,
} from "../src/utils/blogSeo.ts";

const post = {
  id: 22,
  title: "</script><script>alert(1)</script>",
  createdAt: "2025-11-04T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  readPermission: null,
  thumbnailUrl: "/cover.png",
  authorNickname: "test",
};

test("언어별 대표 주소와 대체 주소, 구조화 데이터의 URL을 통일한다", () => {
  for (const locale of ["ko", "en"]) {
    const { canonical, languages } = postAlternates(post.id, locale);
    assert.equal(canonical, siteUrl + "/" + locale + "/blog/22");
    assert.equal(languages[locale], canonical);
    assert.equal(languages["x-default"], siteUrl + "/ko/blog/22");
    const json = blogPosting(post, locale);
    assert.ok(!json.includes("<"));
    const article = JSON.parse(json);
    assert.equal(article.headline, post.title);
    assert.equal(article.mainEntityOfPage, canonical);
    assert.equal(article.image, siteUrl + "/cover.png");
    assert.equal(article.datePublished, post.createdAt);
    assert.ok(!("dateModified" in article));
  }
});

test("비공개 글은 제외하고 확인된 콘텐츠 수정일만 사용한다", () => {
  assert.equal(blogPosting({ ...post, readPermission: "host" }, "ko"), null);
  const contentUpdatedAt = "2026-11-01T00:00:00Z";
  assert.equal(
    JSON.parse(blogPosting({ ...post, contentUpdatedAt }, "ko")).dateModified,
    contentUpdatedAt,
  );
});

test("사이트맵은 모든 페이지에서 공개 글만 가져오고 미상 날짜를 생략한다", async () => {
  const pages = [
    [
      { id: 1, readPermisson: "host" },
      { id: 2, readPermisson: null, contentUpdatedAt: null },
    ],
    [{ id: 3, readPermisson: null, contentUpdatedAt: "2026-12-01" }],
  ];
  const urls = await publicPostUrls(async (page) => ({
    totalCount: 3,
    pageSize: 2,
    data: pages[page - 1],
  }));
  assert.deepEqual(urls, [
    { url: siteUrl + "/ko/blog/2" },
    { url: siteUrl + "/en/blog/2" },
    { url: siteUrl + "/ko/blog/3", lastModified: "2026-12-01" },
    { url: siteUrl + "/en/blog/3", lastModified: "2026-12-01" },
  ]);
});
