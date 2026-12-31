import { test } from "node:test";
import assert from "node:assert/strict";
import {
  audienceForBlocks,
  changedParagraphs,
  hasRestrictions,
  paragraphs,
  readBlocks,
  revisionPayload,
  safePreview,
  trimPostEdges,
  previewImages,
  sameOrigin,
  visibilityRequest,
} from "../src/utils/postRevisions.ts";

const base = { postId: 17, editVersion: 3 };
const text = (text, styles = {}) => ({ type: "text", text, styles });
const line = (id, value) => ({ id, type: "paragraph", content: [text(value)] });

test("기존 초안이 다른 글이나 최신 버전의 공개 설정을 덮어쓰지 않는다", () => {
  assert.equal(sameOrigin(base, 17, 3), true);
  assert.equal(sameOrigin(base, 17, 4), false);
  assert.equal(sameOrigin(base, 19, 3), false);
  assert.equal(sameOrigin(undefined, 17, 3), false);
  assert.equal(sameOrigin(undefined), true);
  assert.equal(sameOrigin(base), false);
  assert.equal(revisionPayload({ postId: 17 }, true), null);
});
test("신규 발행, 수정, 개정과 복원 시점에 필요한 필드만 전송한다", () => {
  assert.deepEqual(revisionPayload({}, false), {
    editSource: "unknown",
    agents: [],
  });
  assert.deepEqual(revisionPayload(base, false), {
    editSource: "unknown",
    agents: [],
    editVersion: 3,
    newEdition: false,
  });
  assert.equal(
    revisionPayload({ ...base, newEdition: true, changeNote: " " }, true),
    null,
  );
  const edit = {
    ...base,
    newEdition: true,
    restoredFromId: 52,
    restoredFromNo: 2,
    changeNote: "  대안 추가  ",
    editSource: "ai_assisted",
    agentNames: "Helen, Mary, Mary",
    thumbnailUrl: "unused",
  };
  assert.equal(revisionPayload(edit, false), null);
  assert.deepEqual(revisionPayload(edit, true), {
    editVersion: 3,
    newEdition: true,
    restoreReviewed: true,
    restoredFromId: 52,
    changeNote: "대안 추가",
    editSource: "ai_assisted",
    agents: ["Helen", "Mary"],
  });
  assert.equal(revisionPayload({ agentNames: "A".repeat(51) }, true), null);
  assert.equal(revisionPayload({ changeNote: "a".repeat(501) }, true), null);
});
test("공개 전환 시 같은 판에서 현재 공개한 이력의 식별자를 전송한다", () => {
  const one = { id: 81, isPublic: true, editionNo: 1 };
  const two = { id: 94, isPublic: true, editionNo: 2 };
  const history = { ...base, items: [one, two] };
  assert.deepEqual(visibilityRequest(history, one), {
    isPublic: false,
    editVersion: 3,
    expectedPublicId: 81,
  });
  assert.equal(
    visibilityRequest(history, { editionNo: 2, isPublic: false })
      .expectedPublicId,
    94,
  );
  assert.equal(
    visibilityRequest(history, { editionNo: 3, isPublic: false })
      .expectedPublicId,
    null,
  );
});
test("인라인과 블록별 권한이 있는 내용은 목록 미리보기에서 제외한다", () => {
  const hidden = {
    ...line("a", ""),
    content: [
      { type: "link", content: [text("비공개", { masked: "3" })] },
      text("숨김"),
    ],
  };
  const body = [hidden, line("b", "제한"), line("c", "공개")];
  assert.equal(safePreview(body, { b: [2] }), "공개");
  assert.equal(hasRestrictions(body, {}), true);
  assert.equal(hasRestrictions([line("b", "")], { b: [3] }), true);
  assert.equal(hasRestrictions([line("c", "")], {}), false);
  assert.equal(hasRestrictions([{ children: [hidden] }], {}), true);
  assert.equal(
    hasRestrictions([{ content: { rows: [{ cells: [hidden] }] } }], {}),
    true,
  );
  assert.equal(hasRestrictions(body, null), true);
});
test("비교 시 블록 ID를 무시하고 중복 횟수, 표, 중첩 문단과 링크를 보존한다", () => {
  const current = paragraphs([
    line("new1", "같은 문장"),
    line("new2", "같은 문장"),
    line("new3", "추가 문장"),
  ]);
  assert.deepEqual(
    changedParagraphs(current, paragraphs([line("old", "같은 문장")])).map(
      (r) => r.changed,
    ),
    [false, true, true],
  );
  const table = {
    type: "table",
    content: { rows: [{ cells: [line("a", "작업"), line("b", "시간")] }] },
  };
  const link = {
    type: "paragraph",
    content: [
      { type: "link", href: "https://example.test", content: [text("참고")] },
    ],
    children: [table],
  };
  assert.deepEqual(paragraphs(readBlocks(JSON.stringify([link]))), [
    "참고 (https://example.test)",
    "작업 | 시간",
  ]);
});
test("잘못된 원고는 편집기로 불러오지 않는다", () => {
  for (const raw of [
    "invalid",
    "{}",
    "[]",
    "[null]",
    '[{"type":"paragraph","children":[null]}]',
  ]) {
    assert.equal(readBlocks(raw), null);
  }
});

test("링크, 자식과 마스크가 있는 앞뒤 문단은 삭제하지 않는다", () => {
  const link = {
    type: "paragraph",
    content: [
      { type: "link", href: "https://example.test", content: [text("링크")] },
    ],
  };
  const nested = { ...line("a", ""), children: [line("b", "자식")] };
  const masked = line("m", "");
  const empty = line("e", "   ");
  assert.deepEqual(trimPostEdges([empty, link, empty, nested, empty], {}), [
    link,
    empty,
    nested,
  ]);
  assert.deepEqual(trimPostEdges([masked], { m: [2] }), [masked]);
  assert.deepEqual(trimPostEdges([empty], {}), []);
});

test("제한 블록의 자식 이미지를 기존 썸네일이나 다른 서명 URL로 골라도 노출하지 않는다", () => {
  const image = (url) => ({ type: "image", props: { url } });
  const hidden = { ...line("restricted", ""), children: [image("secret?1")] };
  assert.deepEqual(
    previewImages(
      [hidden, image("secret?2"), image("open")],
      { restricted: [1] },
      "secret?3",
      (url) => url.split("?")[0],
    ),
    { safeThumbnail: null, images: ["open"] },
  );
});

test("삭제한 블록만 대상에서 제외하고 중첩 문단과 미상 그룹 ID는 보존한다", () => {
  const map = { a: [1], b: [2, 99], deleted: [3] };
  const blocks = [{ id: "a", children: [{ id: "b" }] }];
  assert.deepEqual(audienceForBlocks(blocks, map), { a: [1], b: [2, 99] });
  assert.deepEqual(map.deleted, [3]);
});
