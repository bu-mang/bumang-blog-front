import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blogPosting,
  postAlternates,
  publicPostUrls,
  publicMetadataPost,
  siteUrl,
} from "../src/utils/blogSeo.ts";

const visible = {
  listed: true,
  title: true,
  preview: true,
  tags: true,
  thumbnail: true,
  date: true,
  views: true,
  category: true,
};
const post = {
  publicVisibility: visible,
  id: 22,
  title: "</script><script>alert(1)</script>",
  createdAt: "2025-11-04T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  bodyLevel: "public",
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
  assert.equal(blogPosting({ ...post, bodyLevel: "host" }, "ko"), null);
  const contentUpdatedAt = "2026-11-01T00:00:00Z";
  assert.equal(
    JSON.parse(blogPosting({ ...post, contentUpdatedAt }, "ko")).dateModified,
    contentUpdatedAt,
  );
});

test("사이트맵은 모든 페이지에서 공개 글만 가져오고 미상 날짜를 생략한다", async () => {
  const pages = [
    [
      { id: 1, bodyLevel: "host", visibility: visible },
      {
        id: 2,
        bodyLevel: "public",
        visibility: visible,
        contentUpdatedAt: null,
      },
    ],
    [
      {
        id: 3,
        bodyLevel: "public",
        visibility: visible,
        contentUpdatedAt: "2026-12-01",
      },
    ],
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

const restricted = {
  listed: true,
  title: true,
  preview: false,
  tags: false,
  thumbnail: false,
  date: false,
  views: false,
  category: false,
};

test("작성자가 열어도 공유 정보와 구조화 데이터는 익명에게 허용된 값만 담는다", () => {
  const detail = {
    ...post,
    previewText: "private",
    tags: [{ label: "private" }],
    category: { label: "private" },
    group: { label: "private" },
    contentUpdatedAt: "2026-12-01",
    views: 988,
    visibility: {
      ...restricted,
      preview: true,
      date: true,
      tags: true,
      category: true,
      thumbnail: true,
    },
    publicVisibility: restricted,
  };
  assert.equal(
    publicMetadataPost({
      ...detail,
      postAccess: { body: "public" },
      publicVisibility: undefined,
    }),
    null,
  );
  const meta = publicMetadataPost(detail);
  assert.deepEqual(meta.tags, []);
  assert.equal(meta.category, null);
  assert.equal(meta.group, null);
  assert.ok(!JSON.stringify(meta).includes("private"));
  const article = JSON.parse(blogPosting(detail, "ko"));
  for (const field of [
    "description",
    "image",
    "datePublished",
    "dateModified",
  ]) {
    assert.ok(!(field in article));
  }
  for (const field of ["title", "listed"]) {
    const hidden = {
      ...detail,
      publicVisibility: { ...restricted, [field]: false },
    };
    assert.equal(publicMetadataPost(hidden), null);
    assert.equal(blogPosting(hidden, "ko"), null);
  }
});

test("사이트맵에서 제목·접근 제한 글을 빼고 날짜도 별도로 판단한다", async () => {
  const urls = await publicPostUrls(async () => ({
    pageSize: 3,
    totalCount: 3,
    data: [
      restricted,
      { ...restricted, title: false },
      { ...restricted, listed: false },
    ].map((visibility, id) => ({
      visibility,
      id,
      bodyLevel: "public",
      contentUpdatedAt: "2026-12-01",
    })),
  }));
  assert.deepEqual(urls, [
    { url: siteUrl + "/ko/blog/0" },
    { url: siteUrl + "/en/blog/0" },
  ]);
});
