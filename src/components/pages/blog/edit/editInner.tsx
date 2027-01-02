"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { isAxiosError } from "axios";
import { EditorPanel } from "./blogEditToolBar/EditorPanel";
import { EditorSurface, useEditorCore } from "./EditorCore";
import type { BlogPartialBlock } from "@/components/editor/blogBlockNoteSchema";
import { canWritePost } from "@/utils/editorMode";
import { EditorErrorBoundary } from "@/components/error/EditorErrorBoundary";
import {
  postCreatePreSignedUrl,
  postUploadS3,
  postUploadExternalImage,
} from "@/services/api/blog/edit";
import { useAuth } from "@/contexts/AuthContext";
import { BlogEditorProvider } from "@/contexts/BlogEditorContext";
import { useQuery } from "@tanstack/react-query";
import { getUserGroups } from "@/services/api/userGroups";

import type { GroupType, TagType } from "@/types";
import type { UserType } from "@/types/user";

import { compressImageFile } from "@/utils/compressImage/client";
import { useEditStore } from "@/store/edit";
import { useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import { localDrafts } from "@/lib/indexedDB";
import { readDraft, revisionOf, seriesOf } from "@/utils/editorDraft";
import type { SeriesChange } from "./blogEditToolBar/seriesDraft";
import {
  draftsApi,
  type DraftSchema,
  type SavedDraft,
} from "@/services/api/blog/drafts";
import { downloadDraft, useServerDrafts } from "@/hooks/useServerDrafts";
import { getBlogAuthenticatedDetail } from "@/services/api/blog/[id]";
import { parseBlockNoteContent } from "@/utils/contentFormat";
import type { RevisionDraft } from "@/utils/postRevisions";
import { RevisionHistory } from "./RevisionHistory";

interface BlogEditInnerProps {
  tagLists: TagType[];
  groupLists: GroupType[];
}

// 새로고침 또는 편집 링크 직접 진입 시, 작성자 전용 데이터가 준비되기 전에
// 빈 원고를 자동 저장하거나 뒤늦은 응답으로 작업 중인 글을 덮어쓰지 않는다.
export default function BlogEditInner(props: BlogEditInnerProps) {
  const { user } = useAuth();
  if (!user || !canWritePost(user.role)) return null;
  return <HostEditorLoader {...props} user={user} />;
}

function HostEditorLoader({
  user,
  ...props
}: BlogEditInnerProps & {
  user: UserType;
}) {
  const params = useSearchParams();
  const id = params.get("id");
  const ko = useLocale() === "ko";
  // 첫 저장 후 주소에 원고 ID를 붙여도 작성 중인 에디터를 다시 초기화하지 않는다.
  // 원고 전환은 useServerDrafts.move에서 새 문서로 이동한다.
  const [draftId] = useState(() => params.get("draft"));
  const options = {
    retry: false,
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  };
  const schemaQuery = useQuery({
    ...options,
    queryKey: ["post-drafts", "schema", user.id],
    queryFn: ({ signal }) => draftsApi.schema(signal),
  });
  const sourceId = useEditStore((s) => s.id);
  const draft = useEditStore((s) => s.editDraft);
  const entry = useEditStore((s) => s.entryPoint);
  const setOriginal = useEditStore((s) => s.setAllEditState);
  const ready =
    !id ||
    (entry === "toUpdate" &&
      String(sourceId) === id &&
      !!draft?.editVersion &&
      !!draft.postAccess &&
      !!draft.blockAudienceMap);
  const query = useQuery({
    queryKey: ["posts", "editor", id],
    queryFn: () => getBlogAuthenticatedDetail(id!),
    enabled: !!id && !ready && /^[1-9]\d*$/.test(id),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  useEffect(() => {
    const post = query.data;
    if (
      ready ||
      !post ||
      String(post.id) !== id ||
      !post.editVersion ||
      !post.postAccess ||
      !post.blockAudienceMap ||
      post.maskedBlockIds?.length
    )
      return;
    setOriginal(
      post.id,
      {
        ...post,
        content: parseBlockNoteContent(post.content),
        selectedGroup: post.group,
        selectedCategory: post.category,
        selectedTags: post.tags,
      },
      "toUpdate",
    );
  }, [ready, query.data, id, setOriginal]);
  // 내 원고에서 선택한 원고를 우선하고, 수정하기로 들어오면 같은 발행본의
  // 최근 미발행 원고를 찾는다. 조회 실패를 '원고 없음'으로 처리하지 않는다.
  const resumeVersion =
    id && ready && draftId === null ? draft?.editVersion : undefined;
  const lookup = !!draftId || !!resumeVersion;
  const snapshot = useQuery({
    ...options,
    queryKey: ["post-drafts", "read", user.id, draftId, id, resumeVersion],
    queryFn: async ({ signal }) => {
      const authorId = user.id;
      if (draftId) {
        const pending = await localDrafts.read(authorId, draftId);
        return pending ?? draftsApi.read(draftId, signal);
      }
      const pending = await localDrafts.latest(
        authorId,
        Number(id),
        resumeVersion!,
      );
      return pending ?? draftsApi.current(Number(id), resumeVersion!, signal);
    },
    enabled: lookup,
  });
  const schema = schemaQuery.data;
  const initial = snapshot.data ?? undefined;
  const hydrated =
    initial && schema
      ? readDraft(
          initial,
          schema,
          id ? Number(id) : null,
          props.groupLists,
          props.tagLists,
        )
      : undefined;
  if (
    !schema ||
    schema.authorId !== user.id ||
    (lookup && !snapshot.isSuccess) ||
    (initial && !hydrated) ||
    (draftId !== null && initial?.id !== draftId)
  ) {
    const loading = schemaQuery.isFetching || snapshot.isFetching;
    return (
      <div role="status" className="mx-auto max-w-prose space-y-4 px-6 py-24">
        <p>
          {loading
            ? ko
              ? "서버에서 원고를 준비하고 있어요…"
              : "Loading editor…"
            : ko
              ? "원고 형식과 분류, 로그인 정보를 확인할 수 없어 편집을 중단했어요. 저장된 원고는 그대로예요."
              : "Check the draft, categories and login. Your saved draft is unchanged."}
        </p>
        {!loading && (
          <div className="flex flex-wrap gap-4 text-sm underline">
            <button type="button" onClick={() => window.location.reload()}>
              {ko ? "다시 시도" : "Retry"}
            </button>
            {initial && (
              <button
                type="button"
                onClick={() => downloadDraft(initial, initial.id)}
              >
                JSON ↓
              </button>
            )}
            {lookup && (
              <button
                type="button"
                onClick={() =>
                  window.location.replace(window.location.pathname)
                }
              >
                {ko ? "새 글 작성" : "New post"}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }
  if (!ready)
    return (
      <div role="status" className="mx-auto max-w-prose p-12">
        {query.isFetching ? (
          ko ? (
            "발행된 글을 불러오는 중…"
          ) : (
            "Loading the published post…"
          )
        ) : (
          <>
            {ko
              ? "편집할 원본을 불러오지 못했어요."
              : "The original post is unavailable."}
            {id && /^[1-9]\d*$/.test(id) && (
              <button
                type="button"
                className="ml-2 underline"
                onClick={() => void query.refetch()}
              >
                {ko ? "다시 시도" : "Retry"}
              </button>
            )}
          </>
        )}
      </div>
    );
  return (
    <Editor
      key={schema.authorId + ":" + (initial?.id ?? id ?? "new")}
      {...props}
      postId={id ? Number(id) : null}
      schema={schema}
      initial={initial}
      hydrated={hydrated}
    />
  );
}

function Editor({
  tagLists,
  groupLists,
  schema,
  initial,
  postId,
  hydrated,
}: BlogEditInnerProps & {
  schema: DraftSchema;
  initial?: SavedDraft;
  postId: number | null;
  hydrated?: ReturnType<typeof readDraft>;
}) {
  const locale = useLocale();
  const original = useEditStore((state) => (postId ? state.editDraft : null));
  const source = initial?.document;
  const group = hydrated
    ? hydrated.group
    : (groupLists.find((g) => g.id === original?.selectedGroup?.id) ?? null);
  const category = hydrated
    ? hydrated.category
    : (group?.categories.find((c) => c.id === original?.selectedCategory?.id) ??
      null);
  const [draftStatus, setDraftStatus] = useState(
    source
      ? source.draftStatus
      : (original?.draftStatus ?? schema.defaults.draftStatus),
  );
  const [series, setSeries] = useState<SeriesChange | undefined>(() =>
    seriesOf(source),
  );
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null | undefined>(
    source ? source.thumbnailUrl : original?.thumbnailUrl,
  );
  const [revision, setRevision] = useState<RevisionDraft>(() =>
    source
      ? revisionOf(source)
      : postId
        ? { postId, editVersion: original?.editVersion }
        : {},
  );

  const { data: groups = [], isLoading } = useQuery({
    queryKey: ["user-groups"],
    queryFn: getUserGroups,
    retry: false,
  });

  async function uploadFile(file: File, blockId?: string): Promise<string> {
    let stage = "이미지 준비";
    try {
      // 외부 URL 이미지인 경우 (클립보드로 붙여넣은 경우)
      const isExternalUrl =
        file.name.startsWith("http://") || file.name.startsWith("https://");

      if (isExternalUrl) {
        stage = "외부 이미지 가져오기";
        const response = await postUploadExternalImage(file.name);
        return response.publicUrl;
      }

      // 로컬 파일인 경우 (기존 로직)
      if (file.size > 10 * 1024 * 1024) {
        throw new Error("파일 크기는 10MB 이하여야 합니다.");
      }

      // S3는 올린 그대로 저장하고 본문은 그 원본을 직접 불러오므로 올리기 전에 줄인다.
      const uploadTarget = await compressImageFile(file);

      stage = "업로드 URL 발급";
      const preSignedUrl = await postCreatePreSignedUrl(
        uploadTarget.name,
        uploadTarget.type,
      );
      const { url, publicUrl } = preSignedUrl;

      stage = "S3 전송";
      await postUploadS3(url, uploadTarget);

      return publicUrl;
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      const reason =
        status === 413 || file.size > 10 * 1024 * 1024
          ? "10MB 이하의 파일을 선택해 주세요."
          : status === 401
            ? "로그인을 확인해 주세요."
            : status
              ? `HTTP ${status}`
              : "파일과 네트워크를 확인한 뒤 다시 시도해 주세요.";
      toast.error(`${stage} 실패 · ${reason}`);
      // BlockNote의 빈 이미지 블록은 실패해도 Loading... 상태에 머문다.
      // 기존 이미지나 캡션, 사용자가 바꾼 블록은 유지한다.
      if (blockId) {
        const block = editor.getBlock(blockId);
        if (
          block?.type === "image" &&
          !block.props.url &&
          !block.props.caption &&
          !block.children.length
        ) {
          editor.updateBlock(blockId, { type: "paragraph", content: [] });
        }
      }
      throw error;
    }
  }

  const core = useEditorCore({
    tagLists,
    groupLists,
    group,
    category,
    tags:
      hydrated?.selectedTags ??
      tagLists.filter((t) =>
        original?.selectedTags.some((tag) => tag.id === t.id),
      ),
    title: source?.title ?? original?.title ?? schema.defaults.title,
    postAccess:
      source?.postAccess ?? original?.postAccess ?? schema.defaults.postAccess,
    blockAudienceMap:
      source?.blockAudienceMap ??
      original?.blockAudienceMap ??
      schema.defaults.blockAudienceMap,
    content:
      hydrated?.content ??
      (original?.content as BlogPartialBlock[] | undefined),
    uploadFile,
  });
  const {
    editor,
    title,
    selectedGroup,
    selectedCategory,
    selectedTags,
    postAccess,
    blockAudienceMap,
  } = core.state;

  const read = useCallback(
    () => ({
      fields: {
        draftStatus,
        title,
        content: editor.document,
        selectedGroup,
        selectedCategory,
        selectedTags,
        revision,
        postAccess,
        blockAudienceMap,
        series,
        thumbnailUrl,
      },
    }),
    [
      editor,
      draftStatus,
      title,
      selectedGroup,
      selectedCategory,
      selectedTags,
      revision,
      postAccess,
      blockAudienceMap,
      series,
      thumbnailUrl,
    ],
  );

  const serverDrafts = useServerDrafts({
    groups: groupLists,
    tags: tagLists,
    changedTaxonomy: hydrated?.changedTaxonomy,
    schema,
    initial,
    read,
    status: draftStatus,
    revision,
    originalAccess: original?.postAccess,
  });
  const { disablePrevent } = serverDrafts;
  // ------------- 직렬화/역직렬화 (BlockNote용) -------------

  const getSerializeContent = useCallback(() => {
    if (!editor) return undefined;
    return editor.document;
  }, [editor]);

  const getDeserializeContent = useCallback(
    (content: BlogPartialBlock[]) => {
      if (!editor) return;
      editor.replaceBlocks(editor.document, content);
    },
    [editor],
  );

  const actionsValue = useMemo(
    () => ({
      ...core.actions,
      setDraftStatus,
      setSeries,
      setThumbnailUrl,
      setRevision,
      onSerialize: getSerializeContent,
      onDeserialize: getDeserializeContent,
      onDisablePrevent: disablePrevent,
    }),
    [core.actions, getSerializeContent, getDeserializeContent, disablePrevent],
  );
  return (
    <EditorErrorBoundary emergencySave={serverDrafts.emergencySave}>
      <BlogEditorProvider
        state={{ ...core.state, serverDrafts, series, thumbnailUrl, revision }}
        actions={actionsValue}
      >
        <EditorSurface
          core={core}
          audience={{ groups, isLoading }}
          controls={<EditorPanel />}
          onChange={serverDrafts.triggerSave}
        >
          {postId && revision.postId && <RevisionHistory />}
          {source &&
            postId &&
            revision.editVersion === original?.editVersion && (
              <p role="status" className="mb-3 text-sm text-tertiary">
                {locale === "ko"
                  ? "저장한 개정 원고를 불러왔어요. 수정 저장 전까지는 기존 글이 유지돼요."
                  : "Resuming your saved draft. Readers will see the current post until you publish your changes."}
              </p>
            )}
          {source &&
            postId &&
            revision.editVersion !== original?.editVersion && (
              <p role="alert" className="mb-4 text-sm text-destructive">
                {locale === "ko"
                  ? "이 원고를 작성한 뒤 발행본이 변경됐어요. 최신 글을 확인하기 전에는 발행할 수 없어요."
                  : "The published post changed. Review the latest version before publishing."}
              </p>
            )}
        </EditorSurface>
      </BlogEditorProvider>
    </EditorErrorBoundary>
  );
}
