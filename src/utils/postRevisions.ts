import type { BlogPartialBlock } from "@/components/editor/blogBlockNoteSchema";
import type { PostAccess } from "@/utils/postVisibility";

export type EditSource = "manual" | "ai_assisted" | "ai_generated" | "unknown";

export interface RevisionSummary {
  id: number;
  postId: number;
  revisionNo: number;
  editionNo: number;
  title: string;
  createdAt: string;
  changeNote: string | null;
  editSource: EditSource;
  agents: string[];
  restoredFromId: number | null;
  isPublic: boolean;
  isBaseline: boolean;
}

export interface Revision extends RevisionSummary {
  postAccess: PostAccess;
  content: string;
  previewText: string | null;
  thumbnailUrl: string | null;
  blockAudienceMap: Record<string, number[]>;
  categoryId: number | null;
  tagIds: number[];
}

export interface RevisionList {
  editVersion: number;
  currentEdition: number;
  currentRevision: number;
  items: RevisionSummary[];
}

// editVersion은 편집을 시작한 시점의 값이다. 이력을 조회해도 갱신하지 않는다.
// 공개 검토 확인은 임시저장하지 않고 복원 후 발행할 때마다 새로 받는다.
export interface RevisionDraft {
  postId?: number;
  editVersion?: number;
  restoredFromId?: number;
  restoredFromNo?: number;
  thumbnailUrl?: string | null;
  previewText?: string;
  customPreview?: string;
  editSource?: EditSource;
  agentNames?: string;
  changeNote?: string;
  newEdition?: boolean;
}

export function sameOrigin(
  draft: RevisionDraft | undefined,
  postId?: number,
  editVersion?: number,
) {
  return (
    draft?.postId === postId &&
    (!postId || (!!editVersion && draft?.editVersion === editVersion))
  );
}

export function revisionPayload(draft: RevisionDraft, reviewed: boolean) {
  const agents = [
    ...new Set(
      (draft.agentNames ?? "")
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean),
    ),
  ];
  const changeNote = draft.changeNote?.trim();
  if (draft.postId && !draft.editVersion) return null;
  if (draft.newEdition && (!draft.postId || !changeNote)) return null;
  if (
    (changeNote?.length ?? 0) > 500 ||
    agents.length > 10 ||
    agents.some((name) => name.length > 50)
  )
    return null;
  if (draft.restoredFromId && (!draft.postId || !reviewed)) return null;
  return {
    editSource: draft.editSource ?? "unknown",
    agents,
    ...(changeNote && { changeNote }),
    ...(draft.postId && {
      editVersion: draft.editVersion,
      newEdition: !!draft.newEdition,
    }),
    ...(draft.restoredFromId && {
      restoredFromId: draft.restoredFromId,
      restoreReviewed: true,
    }),
  };
}

function record(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x);
}

function isBlock(value: unknown): boolean {
  return (
    record(value) &&
    typeof value.type === "string" &&
    (value.children === undefined ||
      (Array.isArray(value.children) && value.children.every(isBlock))) &&
    (value.props === undefined || record(value.props))
  );
}

export function readBlocks(raw: string): BlogPartialBlock[] | null {
  try {
    const blocks: unknown = JSON.parse(raw);
    return Array.isArray(blocks) && blocks.length && blocks.every(isBlock)
      ? blocks
      : null;
  } catch {
    return null;
  }
}

export function hasMask(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasMask);
  if (!record(value)) return false;
  return (
    ("masked" in value && value.masked !== "" && value.masked !== false) ||
    Object.values(value).some(hasMask)
  );
}

export function hasRestrictions(
  content: unknown,
  audience: Record<string, number[]>,
) {
  return (
    !record(audience) ||
    Object.values(audience).some(
      (ids) => !Array.isArray(ids) || ids.length > 0,
    ) ||
    hasMask(content)
  );
}

// 목록과 검색 설명은 블록 권한 검사를 거치지 않는다. 제한 문단은 미리보기 후보에서 통째로 뺀다.
export function safePreview(
  blocks: BlogPartialBlock[],
  audience: Record<string, number[]>,
) {
  return blocks
    .filter(
      (b) =>
        (b.type === "paragraph" || b.type === "heading") &&
        !(b.id && audience[b.id]?.length) &&
        !hasMask(b.content),
    )
    .flatMap((b) =>
      typeof b.content === "string"
        ? [b.content]
        : Array.isArray(b.content)
          ? b.content.map((i) =>
              typeof i === "string" ? i : i.type === "text" ? i.text : "",
            )
          : [],
    )
    .filter(Boolean)
    .join(" ")
    .trim()
    .slice(0, 200);
}

// 에디터가 붙인 ID나 스타일 대신 사람이 읽는 내용으로 문단을 비교한다.
function readable(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(readable).join("");
  if (!record(value)) return "";
  if (Array.isArray(value.rows)) return value.rows.map(readable).join("\n");
  if (Array.isArray(value.cells)) return value.cells.map(readable).join(" | ");
  if (typeof value.text === "string") return value.text;
  if (value.type === "link")
    return readable(value.content) + " (" + String(value.href ?? "") + ")";
  return readable(value.content);
}

export function visibilityRequest(history: RevisionList, row: RevisionSummary) {
  const published = history.items.find(
    (r) => r.editionNo === row.editionNo && r.isPublic,
  );
  return {
    isPublic: !row.isPublic,
    editVersion: history.editVersion,
    expectedPublicId: published?.id ?? null,
  };
}

export function paragraphs(blocks: BlogPartialBlock[]): string[] {
  return blocks.flatMap((block) => {
    const props = block.props;
    const media =
      props && "url" in props
        ? [props.name, props.caption, props.url].filter(Boolean).join(" · ")
        : "";
    return [
      media || readable(block.content),
      ...paragraphs(block.children ?? []),
    ];
  });
}

// 중복 문단의 개수까지 반영하고 큰 본문에서도 선형 공간으로 동작한다.
export function changedParagraphs(lines: string[], reference: string[]) {
  const counts = new Map<string, number>();
  for (const line of reference) counts.set(line, (counts.get(line) ?? 0) + 1);
  return lines.map((text) => {
    const left = counts.get(text) ?? 0;
    if (left) counts.set(text, left - 1);
    return { text, changed: !!text && !left };
  });
}

// 링크만 있는 문단, 하위 블록이 있는 문단, 열람 권한이 걸린 문단은 공백처럼 보여도 원고의 일부다.
export function trimPostEdges(
  blocks: BlogPartialBlock[],
  audience: Record<string, number[]>,
) {
  const empty = (b: BlogPartialBlock) => {
    if (
      b.type !== "paragraph" ||
      b.children?.length ||
      (b.id && audience[b.id]?.length) ||
      hasMask(b.content)
    )
      return false;
    if (typeof b.content === "string") return !b.content.trim();
    return (
      !b.content ||
      (Array.isArray(b.content) &&
        b.content.every((item) =>
          typeof item === "string"
            ? !item.trim()
            : item.type === "text" && !item.text.trim(),
        ))
    );
  };
  const first = blocks.findIndex((b) => !empty(b));
  if (first === -1) return [];
  let end = blocks.length;
  while (end > first && empty(blocks[end - 1])) end--;
  return blocks.slice(first, end);
}

// 가려진 상위 문단 아래의 이미지와 서명만 다른 같은 S3 이미지도 후보에서 제외한다.
export function previewImages(
  blocks: BlogPartialBlock[],
  audience: Record<string, number[]>,
  saved: string | null | undefined,
  key: (url: string) => string,
) {
  const hidden = new Set<string>();
  const urls: string[] = [];
  function scan(parts: BlogPartialBlock[], ancestorRestricted = false) {
    for (const block of parts) {
      const restricted =
        ancestorRestricted || !!(block.id && audience[block.id]?.length);
      if (block.type === "image" && block.props?.url) {
        if (restricted) hidden.add(key(block.props.url));
        else urls.push(block.props.url);
      }
      if (block.children) scan(block.children, restricted);
    }
  }
  scan(blocks);
  return {
    safeThumbnail: saved && hidden.has(key(saved)) ? null : saved,
    images: urls.filter((url) => !hidden.has(key(url))),
  };
}

// 삭제한 블록의 연결만 정리한다. 비활성·미상 그룹 ID는 클라이언트에서 버리지 않는다.
export function audienceForBlocks(
  blocks: BlogPartialBlock[],
  audience: Record<string, number[]>,
) {
  const existing = new Set<string>();
  function visit(items: BlogPartialBlock[]) {
    for (const item of items) {
      if (item.id) existing.add(item.id);
      if (item.children) visit(item.children);
    }
  }
  visit(blocks);
  return Object.fromEntries(
    Object.entries(audience).filter(([id]) => existing.has(id)),
  );
}
