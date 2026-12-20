import { test } from "node:test";
import assert from "node:assert/strict";
import {
  imageIdentity,
  thumbnailSelection,
} from "../src/utils/thumbnailSelection.ts";
const cover = "https://bucket.s3.ap-northeast-2.amazonaws.com/prod/cover.webp";
test("본문 이미지가 없는 API 발행 글의 기존 썸네일 보존", () => {
  const { selected, candidates } = thumbnailSelection(cover, []);
  assert.equal(candidates.get(selected), cover);
  assert.equal(thumbnailSelection(null, []).selected, undefined);
});
test("서명, 중복, 재정렬과 삭제", () => {
  const selected = imageIdentity(cover + "?X-Amz-Signature=old");
  const { candidates, selected: key } = thumbnailSelection(
    null,
    ["a", cover, cover + "?X-Amz-Signature=new", ""],
    selected,
  );
  assert.equal(candidates.size, 2);
  assert.equal(candidates.get(key), cover);
  assert.equal(thumbnailSelection(cover, ["b", "a"], "a").selected, "a");
  assert.equal(thumbnailSelection(cover, ["b"], "a").selected, selected);
  assert.equal(thumbnailSelection(null, ["a"], "b").selected, "a");
});
test("동일 파일명의 버킷, 경로, 버전과 외부 URL 쿼리를 구분", () => {
  for (const other of [
    cover.replace("bucket", "other"),
    cover.replace("prod", "dev"),
    cover + "?versionId=1",
  ])
    assert.notEqual(imageIdentity(cover), imageIdentity(other));
  assert.notEqual(
    imageIdentity("https://example.org/?id=a"),
    imageIdentity("https://example.org/?id=b"),
  );
});
