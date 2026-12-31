import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  defaultPostAccess,
  restorePostAccess,
  toggleVisibilityField,
  visibilityFields,
  visibilityPreset,
  visibilityPresets,
} from "../src/utils/postVisibility.ts";

const info = {
  preset: "info",
  listed: true,
  thumbnail: true,
  title: true,
  preview: true,
  tags: true,
  category: true,
  date: true,
  views: true,
};
const masked = { ...info, preset: "masked", title: false, preview: false };
const hidden = {
  preset: "hidden",
  listed: false,
  thumbnail: false,
  title: false,
  preview: false,
  tags: false,
  category: false,
  date: false,
  views: false,
};

test("새 글과 읽기 권한 변경 시 등급별 노출 기본값을 적용한다", () => {
  for (const [readPermission, postVisibility] of [
    [null, info],
    ["guest", info],
    ["member", masked],
    ["host", hidden],
  ]) {
    assert.deepEqual(defaultPostAccess(readPermission), {
      readPermission,
      postVisibility,
    });
  }
});

test("각 항목을 바꾸면 사용자 지정으로 남고 프리셋을 다시 선택하면 초기화한다", () => {
  assert.equal(visibilityFields.length, 8);
  for (const field of visibilityFields.filter((key) => key !== "listed")) {
    const changed = toggleVisibilityField(Object.freeze(info), field);
    assert.deepEqual(changed, { ...info, preset: "custom", [field]: false });
    assert.deepEqual(toggleVisibilityField(changed, field), {
      ...info,
      preset: "custom",
    });
  }
  assert.deepEqual(visibilityPresets.map(visibilityPreset), [
    info,
    masked,
    hidden,
  ]);
});

test("목록을 끄면 세부 정보가 모두 꺼지고 목록을 켤 때까지 변경할 수 없다", () => {
  const off = toggleVisibilityField(masked, "listed");
  assert.deepEqual(off, { ...hidden, preset: "custom" });
  for (const key of visibilityFields.filter((key) => key !== "listed")) {
    assert.deepEqual(toggleVisibilityField(off, key), off);
  }
  assert.deepEqual(toggleVisibilityField(off, "listed"), {
    ...off,
    listed: true,
  });
});

test("기존 제한 글에는 등급과 무관하게 이전 마스킹을 유지한다", () => {
  for (const readPermission of ["guest", "member", "host"]) {
    assert.deepEqual(restorePostAccess({ readPermission }), {
      readPermission,
      postVisibility: masked,
    });
  }
  assert.deepEqual(
    restorePostAccess({ readPermission: null, postVisibility: hidden }),
    defaultPostAccess(null),
  );
});

test("수정과 임시저장 복원은 노출 설정을 유지하고 원문 필드는 제외한다", () => {
  for (const postVisibility of [
    info,
    masked,
    hidden,
    toggleVisibilityField(masked, "views"),
  ]) {
    const settings = { readPermission: "host", postVisibility };
    const draft = structuredClone({ title: "테스트", ...settings });
    assert.deepEqual(restorePostAccess(draft), settings);
    assert.deepEqual(restorePostAccess({}, settings), settings);
  }
});

test("한영 프리셋, 고급 항목, 상태 설명이 모두 있다", () => {
  for (const locale of ["ko", "en"]) {
    const url = new URL(`../messages/${locale}.json`, import.meta.url);
    const { visibility } = JSON.parse(readFileSync(url, "utf8")).blogEdit
      .publish;
    for (const key of visibilityFields) assert.ok(visibility.fields[key]);
    for (const preset of [...visibilityPresets, "custom"]) {
      assert.ok(visibility.presets[preset]);
      assert.ok(visibility.summary[preset]);
    }
    assert.ok(visibility.summary.public);
  }
});
