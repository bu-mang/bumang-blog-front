import { test } from "node:test";
import assert from "node:assert/strict";
import { groupPage } from "../src/components/pages/blog/(list)/series.ts";

const rows = [
  { id: 9, seriesSlug: "c-study", episode: 2 },
  { id: 8, title: "C study", tags: ["c-study"] },
  { id: 7, seriesSlug: "sob", episode: 1 },
  { id: 6, seriesSlug: "c-study", episode: 1 },
  { id: 5, seriesSlug: null, episode: null },
  { id: 4, seriesSlug: "sob", episode: 3 },
];
test("발행순으로 대표 글을 선택하고 펼친 목록만 회차순으로 표시한다", () => {
  const original = structuredClone(rows);
  const groups = groupPage(rows, true);
  assert.deepEqual(
    groups.map((x) => x.cover.id),
    [9, 8, 7, 5],
  );
  assert.deepEqual(
    groups.map((x) => x.episodes.map((e) => e.id)),
    [[6, 9], [8], [7, 4], [5]],
  );
  assert.deepEqual(rows, original);
});
test("페이지 경계를 넘지 않으며 필터에서는 묶지 않는다", () => {
  for (const page of [rows.slice(0, 3), rows.slice(3)]) {
    assert.equal(groupPage(page, true).length, 3);
  }
  assert.deepEqual(
    groupPage(rows, false).map((x) => x.cover),
    rows,
  );
  assert.deepEqual(groupPage([], true), []);
});
test("12편 모두 같은 시리즈면 한 카드 안에 전부 유지한다", () => {
  const posts = Array.from({ length: 12 }, (_, i) => ({
    id: i,
    seriesSlug: "test",
    episode: 12 - i,
  }));
  const groups = groupPage(posts, true);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].episodes, posts.slice().reverse());
});

import {
  matchingSlugs,
  seriesMembers,
  seriesPayload,
} from "../src/components/pages/blog/edit/blogEditToolBar/seriesDraft.ts";

test("한글 이름과 영문 슬러그로 검색하고 동명 시리즈를 구분한다", () => {
  const names = new Map([
    ["redis-study", "캐시 공부"],
    ["cache", "캐시 공부"],
  ]);
  assert.deepEqual(matchingSlugs(names, "캐시"), ["redis-study", "cache"]);
  assert.deepEqual(matchingSlugs(names, "redis"), ["redis-study"]);
});
test("시리즈명 변경, 순서만 변경, 해제를 구별한다", () => {
  const data = {
    seriesSlug: "redis",
    seriesOrder: [2, 1],
    seriesBaseOrder: [1, 2],
  };
  assert.deepEqual(seriesPayload({ ...data, seriesTitle: "  레디스  " }), {
    ...data,
    seriesTitle: "레디스",
  });
  assert.deepEqual(seriesPayload({ ...data, seriesTitle: undefined }), data);
  assert.equal(seriesPayload({ ...data, seriesTitle: "  " }), null);
  assert.equal(seriesPayload({ ...data, seriesTitle: "a".repeat(121) }), null);
  assert.deepEqual(seriesPayload({ seriesSlug: null }), { seriesSlug: null });
  assert.equal(seriesPayload(undefined), undefined);
});

test("빈 시리즈에는 정렬할 회차가 없다", () => {
  const empty = { seriesSlug: "redis", id: null, title: null, episode: null };
  assert.deepEqual(seriesMembers([empty]), []);
  assert.deepEqual(seriesMembers([empty, ...rows]), rows);
});

test("All은 페이지에 한 편만 있어도 전체 편수로 펼치고 필터는 단일 글을 유지한다", () => {
  const page = [{ ...rows[0], seriesId: 1, seriesCount: 9 }];
  assert.equal(groupPage(page, true)[0].count, 9);
  assert.equal(groupPage(page, false)[0].count, 1);
  assert.equal(groupPage([{ ...page[0], seriesCount: 1 }], true)[0].count, 1);
});
