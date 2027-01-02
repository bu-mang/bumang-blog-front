import assert from "node:assert/strict";
import test from "node:test";
import {
  deleteItem,
  groupDeletion,
  indexTaxonomy,
  reorder,
  unassignedDrafts,
  usage,
} from "../src/app/[locale]/admin/taxonomy/model.ts";

function fixture() {
  return indexTaxonomy({
    version: "v1",
    groups: [
      { id: 2, label: "일상", slug: "life", order: 2 },
      { id: 1, label: "개발", slug: "dev", order: 1 },
    ],
    categories: [
      { id: 1, label: "데이터", slug: "data", groupId: 1, order: 2 },
      { id: 2, label: "디자인", slug: "design", groupId: 1, order: 1 },
      { id: 3, label: "기록", slug: "notes", groupId: 2, order: 1 },
    ],
    tags: [
      { id: 1, title: "설계", slug: "schema", groupId: 1 },
      { id: 2, title: "검색", slug: "search", groupId: 1 },
      { id: 3, title: "메모", slug: "memo", groupId: 2 },
    ],
    posts: [
      { id: 7, title: "색인", categoryId: 1, tagIds: [1, 2] },
      { id: 8, title: "일기", categoryId: 3, tagIds: [1, 3] },
    ],
    drafts: [
      { id: "a", title: "초안", groupId: 1, categoryId: 2, tagIds: [1] },
      { id: "b", title: "", groupId: 1, categoryId: null, tagIds: [] },
    ],
    references: [{ kind: "tag", id: 1, revisions: 3, checkpoints: 4 }],
  });
}

test("분류가 같은 글과 원고를 중복 집계하지 않고 수정 이력·체크포인트를 별도로 보존", () => {
  const { group, category, tag } = fixture();
  assert.equal(usage(group[0]), "글 2개 · 원고 2개");
  assert.equal(usage(tag[0]), "글 2개 · 원고 1개");
  assert.equal(usage(category.find((c) => c.id === 1)), "글 1개 · 원고 0개");
  assert.deepEqual(
    unassignedDrafts(group[0]).map((d) => d.id),
    ["b"],
  );
  assert.equal(group[0].revisions, 0);
  assert.equal(tag[0].revisions, 3);
  assert.equal(tag[0].checkpoints, 4);
});

test("그룹과 같은 그룹 안의 카테고리만 전체 순서를 전송한다", () => {
  const { group, category, tag } = fixture();
  assert.deepEqual(reorder(group, 0, 1), {
    action: "reorder",
    kind: "group",
    orderedIds: [2, 1],
  });
  assert.deepEqual(
    group.map((g) => g.id),
    [1, 2],
  );
  assert.deepEqual(
    reorder(
      category.filter((c) => c.groupId === 1),
      1,
      0,
    ),
    { action: "reorder", kind: "category", groupId: 1, orderedIds: [1, 2] },
  );
  assert.equal(reorder(group, 0, 0), null);
  assert.equal(reorder(group, 0, 2), null);
  assert.equal(reorder(category, 0, 1), null);
  assert.equal(reorder(tag, 0, 1), null);
});

test("게시글 또는 원고 하나라도 있으면 다른 카테고리로 옮겨야 삭제 가능", () => {
  const data = fixture();
  for (const c of data.category.filter((c) => c.groupId === 1)) {
    for (const to of ["", "remove", "tag3", "category" + c.id]) {
      assert.equal(deleteItem(data, c, to), null);
    }
    assert.deepEqual(deleteItem(data, c, "category3"), {
      action: "delete",
      kind: "category",
      id: c.id,
      targetId: 3,
    });
  }
  const empty = { ...data.category[0], posts: [], drafts: [], revisions: 2 };
  assert.deepEqual(deleteItem(data, empty, "remove"), {
    action: "delete",
    kind: "category",
    id: empty.id,
  });
});

test("태그는 대상을 명시해 병합하거나 명시적으로 제거한다", () => {
  const data = fixture(),
    tag = data.tag[0];
  assert.equal(deleteItem(data, tag, ""), null);
  assert.equal(deleteItem(data, tag, "tag1"), null);
  assert.deepEqual(deleteItem(data, tag, "remove"), {
    action: "delete",
    kind: "tag",
    id: 1,
    targetId: null,
  });
  assert.deepEqual(deleteItem(data, tag, "tag2"), {
    action: "delete",
    kind: "tag",
    id: 1,
    targetId: 2,
  });
});

test("그룹만 지정한 원고와 모든 하위 분류의 이동 계획이 유효해야 그룹 삭제 가능", () => {
  const data = fixture(),
    group = data.group[0];
  const plan = {
    category1: "category3",
    category2: "group2",
    tag1: "remove",
    tag2: "tag3",
    drafts: "group2",
  };
  for (const key of Object.keys(plan)) {
    assert.equal(groupDeletion(data, group, { ...plan, [key]: "" }), null);
    assert.equal(
      groupDeletion(data, group, { ...plan, [key]: "group1" }),
      null,
    );
  }
  for (const invalid of ["tag3", "category2", "remove"]) {
    assert.equal(
      groupDeletion(data, group, { ...plan, category1: invalid }),
      null,
    );
  }
  assert.deepEqual(groupDeletion(data, group, plan), {
    action: "delete",
    kind: "group",
    id: 1,
    groupId: 2,
    moves: [
      { kind: "category", id: 2, groupId: 2 },
      { kind: "category", id: 1, targetId: 3 },
      { kind: "tag", id: 1, targetId: null },
      { kind: "tag", id: 2, targetId: 3 },
    ],
  });
});

test("그룹 삭제 시 소속이 없는 태그로는 병합할 수 있고 소속 없는 카테고리로는 이동할 수 없다", () => {
  const data = fixture();
  data.tag[2].groupId = null;
  const plan = {
    category1: "category3",
    category2: "group2",
    tag1: "remove",
    tag2: "tag3",
    drafts: "group2",
  };
  assert.deepEqual(groupDeletion(data, data.group[0], plan).moves.at(-1), {
    kind: "tag",
    id: 2,
    targetId: 3,
  });
  data.category.find((c) => c.id === 3).groupId = null;
  assert.equal(groupDeletion(data, data.group[0], plan), null);
  assert.equal(deleteItem(data, data.category[0], "category3"), null);
});
