import { createHash } from "node:crypto";
import { parseDocument } from "yaml";
import { JSDOM } from "jsdom";
import {
  accessRows,
  currentPreset,
  draftPostAccess,
  effectiveLevel,
  widerThanBody,
} from "../src/utils/postVisibility.ts";
import {
  splitLinesIntoParagraphs,
  isEmptyParagraphMarker,
} from "../src/utils/markdownParagraphs.ts";

const fields = new Set([
  "title",
  "previewText",
  "type",
  "group",
  "category",
  "tags",
  "series",
  "thumbnailUrl",
  "imageIdea",
  "editSource",
  "agents",
  "changeNote",
  "postAccess",
  "blockAudiences",
  "readPermission",
  "postVisibility",
  "blockAudienceMap",
]);
const text = (x) => typeof x === "string" && x.trim().length > 0;
const slug = (x) => text(x) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x);
const uniqueList = (xs, valid) =>
  Array.isArray(xs) && xs.every(valid) && new Set(xs).size === xs.length;
const object = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

function readHeader(raw) {
  const parts = raw
    .replaceAll("\r\n", "\n")
    .match(/^---\n([\s\S]*?)\n---\n([\s\S]+)$/);
  if (!parts) throw Error("원고 머리말과 본문을 확인하세요.");
  const doc = parseDocument(parts[1], { prettyErrors: false });
  if (doc.errors.length || doc.warnings.length)
    throw Error("YAML 형식 또는 중복 키를 확인하세요.");
  const meta = doc.toJS({ maxAliasCount: 0 });
  if (!object(meta) || Object.keys(meta).some((key) => !fields.has(key)))
    throw Error("지원하지 않는 원고 필드가 있습니다. 권한 이름을 확인하세요.");
  const postAccess = draftPostAccess(meta);
  if (!postAccess)
    throw Error(
      "postAccess의 아홉 등급을 명시하세요. 기존 권한 키와 혼용하거나 블록 ID를 재사용할 수 없습니다.",
    );
  const {
    title,
    previewText,
    type,
    group,
    category,
    tags = [],
    series,
    editSource = "unknown",
    agents = [],
    changeNote,
    thumbnailUrl,
    blockAudiences = [],
  } = meta;
  if (
    !text(title) ||
    !text(previewText) ||
    !text(category) ||
    (group !== undefined && !text(group)) ||
    (type !== undefined && !["dev", "life"].includes(type)) ||
    !uniqueList(tags, text) ||
    (thumbnailUrl != null && !text(thumbnailUrl))
  )
    throw Error("제목, 미리보기, 분류, 태그, 썸네일을 확인하세요.");
  if (
    !["manual", "ai_assisted", "ai_generated", "unknown"].includes(
      editSource,
    ) ||
    !uniqueList(agents, (x) => text(x) && x.length <= 50 && x === x.trim()) ||
    agents.length > 10 ||
    (changeNote !== undefined &&
      (typeof changeNote !== "string" || changeNote.length > 500))
  )
    throw Error("집필 출처와 참여자, 변경 메모를 확인하세요.");
  if (
    series !== undefined &&
    (!object(series) ||
      Object.keys(series).length !== 3 ||
      !slug(series.slug) ||
      series.slug.length > 80 ||
      !text(series.title) ||
      series.title.length > 120 ||
      !Number.isSafeInteger(series.episode) ||
      series.episode < 1)
  )
    throw Error("series에 slug, title, episode를 지정하세요.");
  if (
    !Array.isArray(blockAudiences) ||
    (blockAudiences.length && !meta.postAccess)
  )
    throw Error("문단 제한에는 postAccess와 blockAudiences 배열이 필요합니다.");
  const lines = [];
  let fence;
  for (const line of parts[2].split("\n")) {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (marker && !fence) fence = marker[1];
    else if (marker && marker[1].startsWith(fence) && !marker[2].trim())
      fence = undefined;
    if (!fence && line.trim() === "(삽화 자리)") {
      if (lines.at(-1) === "") lines.pop();
      continue;
    }
    lines.push(line);
  }
  const body = lines.join("\n").trim();
  if (!body || fence)
    throw Error("본문이 비었거나 코드 블록이 닫히지 않았습니다.");
  return {
    meta,
    postAccess,
    body,
    blockAudiences,
    taxonomy: { group, category, tags, type, series },
  };
}

let editor;
async function parseBlocks(body) {
  if (!editor) {
    const { window } = new JSDOM();
    for (const key of [
      "window",
      "document",
      "DOMParser",
      "Node",
      "HTMLElement",
      "Element",
      "DocumentFragment",
      "MutationObserver",
      "getComputedStyle",
    ])
      globalThis[key] = window[key];
    const { BlockNoteEditor, BlockNoteSchema, createCodeBlockSpec } =
      await import("@blocknote/core");
    const { codeBlockOptions } = await import("@blocknote/code-block");
    const schema = BlockNoteSchema.create().extend({
      blockSpecs: {
        codeBlock: createCodeBlockSpec({
          ...codeBlockOptions,
          defaultLanguage: "typescript",
        }),
      },
    });
    editor = BlockNoteEditor.create({ schema });
  }
  const blocks = editor.tryParseMarkdownToBlocks(
    splitLinesIntoParagraphs(body),
  );
  for (const b of blocks) {
    if (
      b.type === "paragraph" &&
      b.content.length === 1 &&
      isEmptyParagraphMarker(b.content[0].text ?? "")
    )
      b.content = [];
  }
  const count = (type) => blocks.filter((b) => b.type === type).length;
  if (
    !blocks.length ||
    count("codeBlock") * 2 !== (body.match(/^\x60{3}/gm) || []).length ||
    count("table") !== (body.match(/^\|\s*:?-{3}/gm) || []).length
  )
    throw Error("코드 블록과 표를 확인하세요.");
  return blocks;
}

// Markdown을 다시 파싱하면 블록 ID가 바뀐다. 유일한 최상위 문단을 찾은 뒤 방금 생성한 ID를 사용한다.
function bindAudiences(blocks, rules, meta) {
  const bindings = {};
  const plain = (v) =>
    Array.isArray(v)
      ? v.map(plain).join("")
      : v?.type === "text"
        ? v.text
        : plain(v?.content ?? []);
  for (const rule of rules) {
    if (
      !object(rule) ||
      Object.keys(rule).length !== 2 ||
      !text(rule.text) ||
      !uniqueList(rule.groups, slug) ||
      !rule.groups.length
    )
      throw Error(
        "blockAudiences 항목에 문단 text와 비어 있지 않은 그룹 slug 배열 groups가 필요합니다.",
      );
    const matches = blocks.filter(
      (b) =>
        b.type === "paragraph" &&
        !b.children?.length &&
        plain(b.content).trim() === rule.text.trim(),
    );
    const id = matches[0]?.id;
    if (matches.length !== 1 || !id || Object.hasOwn(bindings, id))
      throw Error(
        "문단 제한 대상이 없거나 중복됩니다. 한 문단의 표시 문구 전체를 지정하세요.",
      );
    if (
      [
        meta.title,
        meta.previewText,
        meta.series?.title,
        ...(meta.tags ?? []),
      ].some((x) => x?.includes(rule.text.trim()))
    )
      throw Error(
        "제한 문단의 내용이 제목, 미리보기, 태그 또는 연재명에 포함돼 있습니다.",
      );
    bindings[id] = rule.groups;
  }
  return bindings;
}

export async function prepareDraft(raw, { categoryId, hasImage = false } = {}) {
  const { meta, body, postAccess, taxonomy, blockAudiences } = readHeader(raw);
  const {
    title,
    previewText,
    thumbnailUrl,
    editSource = "unknown",
    agents = [],
    changeNote,
  } = meta;
  const blocks = await parseBlocks(body);
  const audiences = bindAudiences(blocks, blockAudiences, meta);
  const review = ["preview", "thumbnail"].filter(
    (field) =>
      (field === "preview" || thumbnailUrl || hasImage) &&
      widerThanBody(postAccess, field),
  );
  if (blockAudiences.length) review.push("blockAudiences");
  const hash = createHash("sha256").update(title).digest("hex");
  const dto = {
    title,
    previewText,
    postAccess,
    editSource,
    agents,
    changeNote,
    thumbnailUrl: thumbnailUrl || undefined,
    content: JSON.stringify(blocks),
    clientRequestId: hash.replace(
      /^(.{8})(.{4}).(.{3}).(.{3})(.{12}).*$/,
      "$1-$2-5$3-8$4-$5",
    ),
  };
  return {
    dto,
    taxonomy: { ...taxonomy, categoryId },
    audiences,
    review,
    summary: {
      preset: currentPreset(postAccess),
      postAccess,
      effective: Object.fromEntries(
        accessRows.map((k) => [k, effectiveLevel(postAccess, k)]),
      ),
      blocks: blocks.length,
      restrictedBlocks: blockAudiences.length,
      headings: blocks.filter((b) => b.type === "heading").length,
      tables: blocks.filter((b) => b.type === "table").length,
      code: blocks
        .filter((b) => b.type === "codeBlock")
        .map((b) => b.props.language),
    },
  };
}
