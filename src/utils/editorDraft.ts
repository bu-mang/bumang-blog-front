import type { GroupType, CategoryType, TagType } from "@/types";
import type {
  DraftDocument,
  DraftSchema,
  SavedDraft,
} from "@/services/api/blog/drafts";
import type { SeriesChange } from "@/components/pages/blog/edit/blogEditToolBar/seriesDraft";
import {
  audienceForBlocks,
  readBlocks,
  safePreview,
  type RevisionDraft,
} from "@/utils/postRevisions";
import { isPostAccess, type PostAccess } from "@/utils/postVisibility";
import type { BlogPartialBlock } from "@/components/editor/blogBlockNoteSchema";

export type Fields = {
  title: string;
  content: BlogPartialBlock[];
  selectedGroup: GroupType | null;
  selectedCategory: CategoryType | null;
  selectedTags: TagType[];
  revision: RevisionDraft;
  postAccess: PostAccess;
  blockAudienceMap: DraftDocument["blockAudienceMap"];
  draftStatus: DraftDocument["draftStatus"];
  series?: SeriesChange;
  thumbnailUrl?: string | null;
};

// 서버가 추가한 기본값과 편집기가 아직 다루지 않는 필드는 그대로 보존한다.
// 편집기에서 새로 보낸 키를 서버가 모르면 누락시키지 않고 저장을 중지한다.
export function documentFor(
  schema: DraftSchema,
  original: DraftDocument | undefined,
  fields: Fields,
): DraftDocument {
  const { revision: r, content, series } = fields;
  const blockAudienceMap = audienceForBlocks(content, fields.blockAudienceMap);
  const doc: DraftDocument = {
    ...schema.defaults,
    ...original,
    title: fields.title,
    content: JSON.stringify(content),
    blockAudienceMap,
    draftStatus: fields.draftStatus,
    postAccess: fields.postAccess,
    categoryId: fields.selectedCategory?.id ?? null,
    groupId: fields.selectedGroup?.id ?? null,
    tagIds: fields.selectedTags.map((t) => t.id),
    postId: r.postId ?? null,
    editVersion: r.editVersion ?? null,
    editSource: r.editSource,
    changeNote: r.changeNote,
    newEdition: r.newEdition,
    restoredFromId: r.restoredFromId,
    restoredFromNo: r.restoredFromNo,
    agentNames: r.agentNames,
    agents:
      r.agentNames === undefined
        ? undefined
        : [
            ...new Set(
              r.agentNames
                .split(",")
                .map((a) => a.trim())
                .filter(Boolean),
            ),
          ],
    customPreview: r.customPreview !== undefined,
    previewText:
      r.customPreview ??
      r.previewText ??
      safePreview(content, blockAudienceMap),
    thumbnailUrl: fields.thumbnailUrl,
    seriesSlug: undefined,
    seriesTitle: undefined,
    seriesOrder: undefined,
    seriesBaseOrder: undefined,
    ...series,
  };
  if (
    Object.entries(doc).some(
      ([key, value]) => value !== undefined && !schema.fields.includes(key),
    )
  )
    throw new Error("Editor schema mismatch");
  return doc;
}

export function seriesOf(doc?: DraftDocument): SeriesChange | undefined {
  if (doc?.seriesSlug === undefined) return;
  if (doc.seriesSlug === null) return { seriesSlug: null };
  if (!doc.seriesOrder || !doc.seriesBaseOrder)
    throw new Error("Incomplete series");
  return {
    seriesSlug: doc.seriesSlug,
    seriesTitle: doc.seriesTitle,
    seriesOrder: doc.seriesOrder,
    seriesBaseOrder: doc.seriesBaseOrder,
  };
}

export function revisionOf(doc: DraftDocument): RevisionDraft {
  return {
    postId: doc.postId ?? undefined,
    editVersion: doc.editVersion ?? undefined,
    restoredFromId: doc.restoredFromId,
    restoredFromNo: doc.restoredFromNo,
    editSource: doc.editSource,
    agentNames: doc.agentNames ?? doc.agents?.join(", "),
    changeNote: doc.changeNote,
    newEdition: doc.newEdition,
    customPreview: doc.customPreview ? doc.previewText : undefined,
    previewText: doc.restoredFromId ? doc.previewText : undefined,
    thumbnailUrl: doc.thumbnailUrl,
  };
}

export function readDraft(
  row: SavedDraft,
  schema: DraftSchema,
  postId: number | null,
  groups: GroupType[],
  tags: TagType[],
) {
  const doc = row.document;
  if (
    row.schemaVersion !== schema.schemaVersion ||
    row.publishedPostId !== null ||
    row.postId !== postId ||
    doc.postId !== postId ||
    !isPostAccess(doc.postAccess) ||
    !doc.blockAudienceMap ||
    Object.keys(doc).some((key) => !schema.fields.includes(key))
  )
    return;
  const content = readBlocks(doc.content);
  const group = groups.find((g) => g.id === doc.groupId);
  const category = group?.categories.find((c) => c.id === doc.categoryId);
  const selectedTags = doc.tagIds.flatMap((id) =>
    tags.filter((t) => t.id === id),
  );
  if (
    (!content && doc.content !== "[]") ||
    (doc.groupId !== null && !group) ||
    (doc.categoryId !== null && !category) ||
    selectedTags.length !== doc.tagIds.length ||
    (doc.seriesSlug && (!doc.seriesOrder || !doc.seriesBaseOrder))
  )
    return;
  return {
    content: content ?? [],
    group: group ?? null,
    category: category ?? null,
    selectedTags,
  };
}
