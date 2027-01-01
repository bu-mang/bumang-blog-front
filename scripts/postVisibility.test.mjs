import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  accessLevels,
  accessRows,
  canAssignAccess,
  canReadLevel,
  canSetLevel,
  currentPreset,
  detailPost,
  draftPostAccess,
  listPost,
  isPostAccess,
  publicDraftAccess,
  readerDraftBadge,
  revisionPost,
  effectiveLevel,
  needsExcerptReview,
  restorePostAccess,
  visibilityFields,
  visibilityPreset,
  visibilityPresets,
  widerThanBody,
} from "../src/utils/postVisibility.ts";

const levels = (value) => accessRows.map((key) => value[key]);
const withAccessLevel = (value, key, level) => ({ ...value, [key]: level });
const visible = Object.fromEntries(visibilityFields.map((key) => [key, true]));
const everyone = Array(9).fill("public");
const publicPost = visibilityPreset("public");
const hidden = visibilityPreset("hidden");

test("독자에게는 작성 중·발행 대기만 표시하고, 발행 완료와 미지정은 일반 글로 보인다", () => {
  const states = [undefined, null, "DRAFT", "READY", "PUBLISHED"];
  assert.deepEqual(
    states.map((s) => readerDraftBadge(s, true)),
    [null, null, "작성 중", "발행 대기", null],
  );
  assert.deepEqual(
    states.map((s) => readerDraftBadge(s, false)),
    [null, null, "Draft", "Ready", null],
  );
});

test("4개 프리셋이 본문 포함 9개 행을 모두 채우며 프리셋 이름은 저장하지 않는다", () => {
  assert.deepEqual(accessRows, [
    "body",
    "preview",
    "title",
    "thumbnail",
    "tags",
    "category",
    "date",
    "views",
    "listed",
  ]);
  assert.deepEqual(accessLevels, ["public", "guest", "member", "host"]);
  assert.deepEqual(visibilityPresets.map(visibilityPreset).map(levels), [
    everyone,
    ["guest", ...everyone.slice(1)],
    ["member", "member", "member", ...everyone.slice(3)],
    Array(9).fill("host"),
  ]);
  for (const preset of visibilityPresets) {
    const access = visibilityPreset(preset);
    assert.equal(currentPreset(access), preset);
    assert.equal(isPostAccess(access), true);
    assert.deepEqual(Object.keys(access).sort(), [...accessRows].sort());
  }
});

test("각 행은 다른 행을 초기화하지 않으며 원래 값으로 돌리면 프리셋이 다시 인식된다", () => {
  for (const row of accessRows) {
    const before = visibilityPreset("masked");
    const custom = withAccessLevel(before, row, "host");
    assert.equal(currentPreset(custom), "custom");
    for (const key of accessRows) {
      assert.equal(custom[key], key === row ? "host" : before[key]);
    }
    const reverted = withAccessLevel(custom, row, before[row]);
    assert.deepEqual(reverted, before);
    assert.equal(currentPreset(reverted), "masked");
  }
  assert.equal(
    currentPreset(withAccessLevel(publicPost, "body", "guest")),
    "info",
  );
});

test("글 접근이 본문과 메타데이터의 하한이다. 해제하면 모든 개별 등급을 그대로 적용한다", () => {
  for (const [i, minimum] of accessLevels.entries()) {
    for (const row of accessRows.filter((key) => key !== "listed")) {
      for (const [j, level] of accessLevels.entries()) {
        const original = withAccessLevel(publicPost, row, level);
        const post = withAccessLevel(original, "listed", minimum);
        assert.equal(post[row], level);
        for (const [k, viewer] of accessLevels.entries()) {
          assert.equal(
            canReadLevel(viewer, effectiveLevel(post, row)),
            k >= Math.max(i, j),
          );
          assert.equal(
            canReadLevel(viewer, effectiveLevel(post, "listed")),
            k >= i,
          );
        }
        assert.deepEqual(withAccessLevel(post, "listed", "public"), original);
      }
    }
  }
});

test("v1의 모든 불리언 조합을 당시 실제 읽을 수 있었던 등급과 일치시킨다", () => {
  for (const [i, readPermission] of [
    null,
    "guest",
    "member",
    "host",
  ].entries()) {
    for (let mask = 0; mask < 256; mask++) {
      const flags = Object.fromEntries(
        visibilityFields.map((key, bit) => [key, !!(mask & (1 << bit))]),
      );
      const post = restorePostAccess({
        readPermission,
        postVisibility: { preset: "custom", ...flags },
      });
      assert.equal(isPostAccess(post), true);
      for (const field of visibilityFields) {
        assert.equal(
          post[field],
          flags.listed && flags[field] ? "public" : accessLevels[i],
        );
      }
    }
  }
});

test("구형 기본값과 권한 없는 임시저장은 현재 설정을 임의로 공개하지 않는다", () => {
  const info = {
    preset: "info",
    ...Object.fromEntries(visibilityFields.map((key) => [key, true])),
  };
  const masked = { ...info, preset: "masked", title: false, preview: false };
  const legacyHidden = {
    preset: "hidden",
    ...Object.fromEntries(visibilityFields.map((key) => [key, false])),
  };
  assert.deepEqual(
    restorePostAccess({ readPermission: null, postVisibility: legacyHidden }),
    publicPost,
  );
  assert.deepEqual(
    restorePostAccess({ readPermission: "host", postVisibility: legacyHidden }),
    hidden,
  );
  assert.deepEqual(
    restorePostAccess({ readPermission: "guest", postVisibility: info }),
    visibilityPreset("info"),
  );
  for (const readPermission of ["guest", "member", "host"]) {
    const old = restorePostAccess({ readPermission });
    assert.deepEqual(
      old,
      restorePostAccess({ readPermission, postVisibility: masked }),
    );
    assert.deepEqual(levels(old), [
      readPermission,
      readPermission,
      readPermission,
      ...everyone.slice(3),
    ]);
    assert.deepEqual(restorePostAccess({}, old), old);
  }
});

test("본문만 전체 공개인 v2 임시저장과 편집 원본을 다시 열어도 비공개 항목이 유지된다", () => {
  const access = withAccessLevel(
    withAccessLevel(publicPost, "preview", "guest"),
    "title",
    "host",
  );
  const draft = structuredClone({
    title: "원고",
    blockAudienceMap: { a: [5] },
    postAccess: access,
  });
  const { body, ...settings } = access;
  const old = {
    readPermission: null,
    postVisibility: { version: 2, ...settings },
  };
  assert.equal(body, "public");
  assert.deepEqual(restorePostAccess(old), access);
  assert.deepEqual(restorePostAccess(draft), access);
  assert.equal(currentPreset(restorePostAccess(draft)), "custom");
});

test("잘못된 버전·등급·누락 필드가 있는 권한을 전체 공개로 해석하지 않는다", () => {
  const { body, ...settings } = publicPost;
  for (const postVisibility of [
    "invalid",
    { version: 2 },
    { ...settings, version: 2, listed: "unknown" },
    { ...settings, version: 3 },
    { ...settings, preset: "custom" },
  ])
    assert.equal(
      restorePostAccess({ readPermission: null, postVisibility }),
      undefined,
    );
  assert.equal(restorePostAccess({ readPermission: body }), undefined);
  assert.equal(restorePostAccess({ postVisibility: settings }), undefined);
  for (const postAccess of [
    null,
    settings,
    { ...publicPost, version: 2 },
    { ...publicPost, body: null },
  ]) {
    assert.equal(restorePostAccess({ postAccess }, publicPost), undefined);
  }
});

test("전환 중인 API는 같은 최종 본문 등급의 별칭만 허용하고 내부에서 제거한다", () => {
  const postAccess = { ...publicPost, listed: "member" };
  const original = {
    visibility: visible,
    publicVisibility: { ...visible, listed: false },
    postAccess,
    bodyLevel: "member",
    editVersion: 3,
    blockAudienceMap: { a: [42] },
  };
  assert.deepEqual(
    detailPost({ ...original, readPermission: "member" }),
    original,
  );
  assert.deepEqual(detailPost(original), original);
  assert.throws(() => detailPost({ ...original, readPermission: null }));
  assert.throws(() => detailPost({ ...original, bodyLevel: "public" }));
  const item = { bodyLevel: "member", visibility: visible };
  assert.deepEqual(listPost({ ...item, readPermisson: "member" }), item);
  assert.deepEqual(
    listPost({ ...item, bodyLevel: "public", readPermisson: null }),
    { ...item, bodyLevel: "public" },
  );
  assert.throws(() => listPost({ ...item, readPermisson: null }));
  assert.throws(() => listPost({ ...item, postAccess }));
  assert.throws(() => listPost({ bodyLevel: "public" }));
  assert.throws(() => detailPost({ ...original, visibility: {} }));
  assert.equal(
    detailPost({
      ...original,
      editVersion: undefined,
      blockAudienceMap: undefined,
    }).postAccess,
    undefined,
  );
});

test("글 표시를 선택해도 목록과 상세의 열람 권한은 유지한다", () => {
  const item = {
    bodyLevel: "member",
    visibility: { ...visible, title: false, preview: false },
  };
  for (const read of [listPost, detailPost]) {
    const original = read(item);
    assert.equal("draftStatus" in original, false);
    for (const draftStatus of [null, "DRAFT", "READY", "PUBLISHED"]) {
      assert.deepEqual(read({ ...item, draftStatus }), {
        ...original,
        draftStatus,
      });
    }
    assert.deepEqual(read({ ...item, draftStatus: "unknown" }), {
      ...original,
      draftStatus: null,
    });
    assert.throws(() =>
      read({ ...item, draftStatus: "PUBLISHED", bodyLevel: "bad" }),
    );
  }
});

test("구형 목록·상세·판본 응답도 같은 내부 권한으로 변환하고 편집용 원본을 분리한다", () => {
  assert.deepEqual(listPost({ readPermisson: null }), {
    bodyLevel: "public",
    visibility: visible,
  });
  assert.equal(listPost({ readPermission: "member" }).bodyLevel, "member");
  assert.deepEqual(
    detailPost({ readPermission: null }).publicVisibility,
    visible,
  );
  const old = {
    readPermission: "member",
    blockAudienceMap: { abc: [7] },
    editVersion: 8,
  };
  const detail = detailPost(old);
  assert.equal(detail.bodyLevel, "member");
  assert.deepEqual(detail.postAccess, visibilityPreset("masked"));
  assert.equal("readPermission" in detail, false);
  assert.deepEqual(revisionPost(old), {
    postAccess: detail.postAccess,
    blockAudienceMap: { abc: [7] },
    editVersion: 8,
  });
  assert.throws(() => revisionPost({ ...old, postAccess: publicPost }));
  assert.throws(() => revisionPost({ postAccess: hidden }));
});

test("publicDraftAccess는 v1·v2 또는 새 형식에서 명시적으로 완전 공개된 원고만 허용한다", () => {
  assert.deepEqual(publicDraftAccess({ readPermission: null }), publicPost);
  assert.deepEqual(publicDraftAccess({ postAccess: publicPost }), publicPost);
  const all = Object.fromEntries(
    visibilityFields.map((field) => [field, "public"]),
  );
  assert.deepEqual(
    publicDraftAccess({
      readPermission: null,
      postVisibility: { version: 2, ...all },
    }),
    publicPost,
  );
  assert.deepEqual(
    publicDraftAccess({
      readPermission: null,
      postVisibility: { preset: "info", ...visible },
    }),
    publicPost,
  );
  for (const source of [
    {},
    { readPermission: "host" },
    { readPermisson: null },
    { postAccess: publicPost, readPermission: null },
    { postAccess: publicPost, blockAudienceMap: { a: [1] } },
    { postAccess: publicPost, bodyLevel: "public" },
    {
      readPermission: null,
      postVisibility: { version: 2, ...all, views: "host" },
    },
    {
      readPermission: null,
      postVisibility: { preset: "custom", ...visible, date: false },
    },
    ...accessRows.map((key) => ({
      postAccess: { ...publicPost, [key]: "guest" },
    })),
  ])
    assert.equal(publicDraftAccess(source), undefined);
});

test("발행 파일은 편집기의 프리셋과 아홉 항목의 개별 등급을 그대로 보존한다", () => {
  for (const preset of visibilityPresets) {
    const postAccess = visibilityPreset(preset);
    const parsed = draftPostAccess({ postAccess, blockAudienceMap: {} });
    assert.deepEqual(parsed, postAccess);
    assert.equal(currentPreset(parsed), preset);
  }
  for (const key of accessRows) {
    for (const level of accessLevels) {
      const postAccess = withAccessLevel(publicPost, key, level);
      assert.deepEqual(draftPostAccess({ postAccess }), postAccess);
    }
  }
});

test("발행 파일의 글 접근 하한을 반영해 미리보기와 썸네일의 실제 노출 범위를 비교한다", () => {
  const postAccess = {
    ...publicPost,
    body: "member",
    preview: "guest",
    thumbnail: "host",
    listed: "member",
  };
  const parsed = draftPostAccess({ title: "원고", postAccess });
  assert.deepEqual(parsed, postAccess);
  assert.equal(currentPreset(parsed), "custom");
  assert.equal(effectiveLevel(parsed, "title"), "member");
  assert.equal(widerThanBody(parsed, "preview"), false);
  assert.equal(widerThanBody(parsed, "thumbnail"), false);
  const listed = draftPostAccess({
    postAccess: { ...postAccess, listed: "public" },
  });
  assert.equal(widerThanBody(listed, "preview"), true);
  assert.equal(widerThanBody(listed, "thumbnail"), false);
});

test("구형 파일은 명시적 전체 공개만 발행하며 모순된 숨김 설정을 무시하지 않는다", () => {
  const old = { readPermission: null };
  const v1 = { preset: "custom", ...visible };
  const v2 = {
    version: 2,
    ...Object.fromEntries(visibilityFields.map((key) => [key, "public"])),
  };
  assert.deepEqual(draftPostAccess(old), publicPost);
  for (const postVisibility of [v1, v2]) {
    assert.deepEqual(draftPostAccess({ ...old, postVisibility }), publicPost);
    for (const readPermission of ["guest", "member", "host"]) {
      assert.equal(
        draftPostAccess({ readPermission, postVisibility }),
        undefined,
      );
    }
  }
  for (const key of visibilityFields) {
    for (const postVisibility of [
      { ...v1, [key]: false },
      { ...v2, [key]: "guest" },
    ]) {
      assert.equal(draftPostAccess({ ...old, postVisibility }), undefined);
    }
  }
});

test("발행 파일에서 권한 누락·오타·혼용·DB 칼럼과 기존 블록 연결을 거절한다", () => {
  for (const source of [
    null,
    [],
    {},
    { postAcess: hidden },
    { readPermisson: null },
    { readPermission: "public" },
    { readPermission: "member" },
    { readPermission: null, postVisibility: undefined },
    { postAccess: publicPost, readPermission: null },
    { postAccess: publicPost, postVisibility: { preset: "info", ...visible } },
    { postAccess: { ...publicPost, preset: "hidden" } },
    { postAccess: { ...publicPost, listedLevel: "host" } },
    { postAccess: { ...publicPost, body: "Member" } },
    { postAccess: "hidden" },
  ])
    assert.equal(draftPostAccess(source), undefined);
  for (const key of accessRows) {
    const { [key]: level, ...missing } = publicPost;
    assert.equal(draftPostAccess({ postAccess: missing }), undefined);
    const typo = { ...missing, [key + "x"]: level };
    assert.equal(draftPostAccess({ postAccess: typo }), undefined);
    for (const value of ["unknown", null, 0, false, ["host"]]) {
      const postAccess = withAccessLevel(publicPost, key, value);
      assert.equal(draftPostAccess({ postAccess }), undefined);
    }
  }
  for (const source of [{ postAccess: publicPost }, { readPermission: null }]) {
    for (const extra of [
      { readPermisson: null },
      { preset: "hidden" },
      { visibilityPreset: "hidden" },
      ...accessRows.map((key) => ({ [key + "Level"]: "public" })),
      ...[null, [], "invalid", { a: [] }, { a: [1] }].map(
        (blockAudienceMap) => ({ blockAudienceMap }),
      ),
    ]) {
      assert.equal(draftPostAccess({ ...source, ...extra }), undefined);
    }
  }
});

test("게스트·멤버 작성자는 허용 범위를 넘어서는 항목과 프리셋을 선택할 수 없다", () => {
  assert.deepEqual(
    visibilityPresets.map((key) =>
      canAssignAccess("guest", visibilityPreset(key)),
    ),
    [false, true, false, false],
  );
  assert.deepEqual(
    visibilityPresets.map((key) =>
      canAssignAccess("member", visibilityPreset(key)),
    ),
    [true, true, true, false],
  );
  for (const key of accessRows) {
    assert.equal(canSetLevel("guest", key, "public"), key !== "body");
    assert.equal(canSetLevel("guest", key, "member"), false);
    assert.equal(canSetLevel("member", key, "host"), false);
    assert.equal(canSetLevel("host", key, "host"), true);
    assert.equal(canSetLevel(null, key, "public"), false);
  }
  // 과거 게스트가 공개 발행한 글은 유지해도 글 접근을 더 넓힐 수는 없다.
  assert.equal(canAssignAccess("guest", publicPost, publicPost), true);
  assert.equal(
    canAssignAccess(
      "guest",
      publicPost,
      withAccessLevel(publicPost, "listed", "guest"),
    ),
    false,
  );
});

test("실제 본문보다 더 공개되는 자동 추출 내용이 달라지거나 노출 범위가 넓어지면 확인한다", () => {
  for (const field of ["preview", "thumbnail"]) {
    const info = visibilityPreset("info");
    const limited = withAccessLevel(info, "listed", "guest");
    assert.equal(widerThanBody(info, field), true);
    assert.equal(needsExcerptReview(info, field, undefined, true), true);
    assert.equal(needsExcerptReview(info, field, info, false), false);
    assert.equal(needsExcerptReview(info, field, info, true), true);
    assert.equal(needsExcerptReview(info, field, limited, false), true);
    assert.equal(needsExcerptReview(limited, field, info, true), false);
    assert.equal(needsExcerptReview(hidden, field, undefined, true), false);
  }
});

test("한영 프리셋·상세 항목·독자 등급의 문구가 있고 고급 설정을 제거했다", () => {
  for (const locale of ["ko", "en"]) {
    const url = new URL(`../messages/${locale}.json`, import.meta.url);
    const { visibility } = JSON.parse(readFileSync(url, "utf8")).blogEdit
      .publish;
    assert.equal(visibility.advanced, undefined);
    for (const key of accessRows) assert.ok(visibility.fields[key]);
    for (const level of accessLevels) {
      assert.ok(visibility.readers[level]);
      assert.ok(visibility.levels[level]);
    }
    for (const preset of visibilityPresets) {
      assert.ok(visibility.presets[preset]);
      assert.ok(visibility.summary[preset]);
    }
  }
});

test("기존 비활성 그룹만 선택지에 남기고 미상 ID를 바꾸지 않는다", async () => {
  const { audienceOptions } = await import("../src/utils/audienceOptions.ts");
  const groups = [
    { id: 3, name: "현재", isActive: true },
    { id: 4, name: "이전", isActive: false },
    { id: 5, name: "기존 API" },
  ];
  const selected = [4, 42];
  assert.deepEqual(
    audienceOptions(groups, []).map((item) => item.id),
    [3, 5],
  );
  const options = audienceOptions(groups, selected);
  assert.deepEqual(
    options.map((item) => item.id),
    [3, 4, 5, 42],
  );
  assert.equal(options.at(-1).unavailable, true);
  assert.deepEqual(selected, [4, 42]);
});
