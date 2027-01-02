"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";
import { toast } from "react-toastify";
import { isAxiosError } from "axios";
import { useTheme } from "next-themes";
import articleStyles from "@/components/editor/articleTypography.module.css";
import {
  blogBlockNoteSchema,
  BlogPartialBlock,
} from "@/components/editor/blogBlockNoteSchema";
import BlockAudienceDialog from "@/components/editor/blockAudience/blockAudienceDialog";
import BlockAudienceSideMenu from "@/components/editor/blockAudience/blockAudienceSideMenu";
import BlockAudienceSlashMenu from "@/components/editor/blockAudience/blockAudienceSlashMenu";
import { MaskFormattingToolbar } from "@/components/editor/maskFormattingToolbar";

import { Divider } from "@/components/common";
import { BlogEditorToolBar } from "@/components/pages";
import { EditorErrorBoundary } from "@/components/error/EditorErrorBoundary";
import {
  postCreatePreSignedUrl,
  postUploadS3,
  postUploadExternalImage,
} from "@/services/api/blog/edit";
import { useAuth } from "@/contexts/AuthContext";
import { BlogEditorProvider } from "@/contexts/BlogEditorContext";
import AudienceMarkerLayer, {
  AudienceMarkerSpec,
  formatAudienceLabel,
} from "@/components/editor/blockAudience/audienceMarkerLayer";
import { useQuery } from "@tanstack/react-query";
import { getUserGroups } from "@/services/api/userGroups";

import { CategoryType, GroupType, TagType } from "@/types";

import { sortStringOrder } from "@/utils/sortTagOrder";
import { compressImageFile } from "@/utils/compressImage/client";
import {
  isEmptyParagraphMarker,
  splitLinesIntoParagraphs,
} from "@/utils/markdownParagraphs";
import { useEditStore } from "@/store/edit";
import { useLocale, useTranslations } from "next-intl";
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

/**
 * 붙여넣은 plain text가 마크다운 문법을 포함하는지 판별하는 휴리스틱.
 * BlockNote 기본 휴리스틱(헤딩 뒤 빈 줄 요구 등)이 너무 엄격해
 * `# 제목`이 그대로 텍스트로 들어가는 문제를 보완하기 위해 더 느슨하게 검사한다.
 */
const looksLikeMarkdown = (text: string) =>
  /(^|\n)\s{0,3}#{1,6}\s/.test(text) || // 헤딩
  /(^|\n)\s{0,3}[-*+]\s/.test(text) || // 순서 없는 리스트
  /(^|\n)\s{0,3}\d+\.\s/.test(text) || // 순서 있는 리스트
  /(^|\n)\s{0,3}>\s/.test(text) || // 인용
  /```|~~~/.test(text) || // 코드 블록
  /(\*\*|__)[^\s].*?[^\s](\*\*|__)/.test(text) || // 볼드
  /\[[^\]]+\]\([^)]+\)/.test(text) || // 링크
  /(^|\n)\s{0,3}(-{3,}|\*{3,}|_{3,})\s*$/.test(text) || // 구분선
  /(^|\n)\s*\|.+\|/.test(text); // 테이블

interface BlogEditInnerProps {
  tagLists: TagType[];
  groupLists: GroupType[];
}

// 새로고침 또는 편집 링크 직접 진입 시, 작성자 전용 데이터가 준비되기 전에
// 빈 원고를 자동 저장하거나 뒤늦은 응답으로 작업 중인 글을 덮어쓰지 않는다.
export default function BlogEditInner(props: BlogEditInnerProps) {
  const params = useSearchParams();
  const id = params.get("id");
  const ko = useLocale() === "ko";
  // 첫 저장 후 주소에 원고 ID를 붙여도 작성 중인 에디터를 다시 초기화하지 않는다.
  // 원고 전환은 useServerDrafts.move에서 새 문서로 이동한다.
  const [draftId] = useState(() => params.get("draft"));
  const { user } = useAuth();
  const options = {
    retry: false,
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  };
  const schemaQuery = useQuery({
    ...options,
    queryKey: ["post-drafts", "schema", user?.id],
    queryFn: ({ signal }) => draftsApi.schema(signal),
    enabled: !!user,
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
    queryKey: ["post-drafts", "read", user?.id, draftId, id, resumeVersion],
    queryFn: async ({ signal }) => {
      const authorId = user!.id;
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
    enabled: !!user && lookup,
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
    schema.authorId !== user?.id ||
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
  const t = useTranslations("blogEdit");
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
  const [selectedGroup, setSelectedGroup] = useState<GroupType | null>(group);
  const [selectedCategory, setSelectedCategory] = useState<CategoryType | null>(
    category,
  );
  const [selectedTags, setSelectedTags] = useState<TagType[]>(
    () =>
      hydrated?.selectedTags ??
      tagLists.filter((t) =>
        original?.selectedTags.some((tag) => tag.id === t.id),
      ),
  );
  const [unselectedTags, setUnselectedTags] = useState<TagType[]>(() =>
    tagLists.filter((tag) => !selectedTags.includes(tag)),
  );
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
  const handleChangeSelectedGroup = useCallback((v: GroupType) => {
    setSelectedGroup(v);
  }, []);

  const handleChangeSelectedCategory = useCallback((v: CategoryType) => {
    setSelectedCategory(v);
  }, []);

  const handleSwitchTags = useCallback(
    ({
      targetId,
      from,
    }: {
      targetId: number;
      from: "selectedTags" | "unselectedTags";
    }) => {
      if (from === "selectedTags") {
        const foundIndex = selectedTags.findIndex(
          (item) => item.id === targetId,
        );
        if (foundIndex === -1) return;

        const newUnselectedTags = sortStringOrder([
          selectedTags[foundIndex],
          ...unselectedTags,
        ]);
        const newSelectedTags = [...selectedTags].filter(
          (item) => item.id !== selectedTags[foundIndex].id,
        );

        setSelectedTags(newSelectedTags);
        setUnselectedTags(newUnselectedTags);
      } else if (from === "unselectedTags") {
        const foundIndex = unselectedTags.findIndex(
          (item) => item.id === targetId,
        );
        if (foundIndex === -1) return;

        const newSelectedTags = [unselectedTags[foundIndex], ...selectedTags];
        const newUnselectedTags = [...unselectedTags].filter(
          (item) => item.id !== unselectedTags[foundIndex].id,
        );

        setSelectedTags(newSelectedTags);
        setUnselectedTags(sortStringOrder(newUnselectedTags));
      }
    },
    [selectedTags, unselectedTags],
  );

  // ------------- 본문 로직 -------------

  const [title, setTitle] = useState(
    source?.title ?? original?.title ?? schema.defaults.title,
  );
  const [revision, setRevision] = useState<RevisionDraft>(() =>
    source
      ? revisionOf(source)
      : postId
        ? { postId, editVersion: original?.editVersion }
        : {},
  );
  const [postAccess, setPostAccess] = useState(
    () =>
      source?.postAccess ?? original?.postAccess ?? schema.defaults.postAccess,
  );
  const [blockAudienceMap, setBlockAudienceMap] = useState<
    Record<string, number[]>
  >(
    () =>
      source?.blockAudienceMap ??
      original?.blockAudienceMap ??
      schema.defaults.blockAudienceMap,
  );
  const setBlockAudience = useCallback(
    (blockId: string, groupIds: number[] | undefined) => {
      setBlockAudienceMap((prev) => {
        const next = { ...prev };
        if (groupIds === undefined || (groupIds && groupIds.length === 0)) {
          delete next[blockId];
        } else {
          next[blockId] = groupIds;
        }
        return next;
      });
    },
    [],
  );

  // 공개대상 설정 다이얼로그가 어느 블록을 대상으로 하는지
  const [audienceTargetBlockId, setAudienceTargetBlockId] = useState<
    string | null
  >(null);
  const openBlockAudience = useCallback(
    (blockId: string) => setAudienceTargetBlockId(blockId),
    [],
  );
  const closeBlockAudience = useCallback(
    () => setAudienceTargetBlockId(null),
    [],
  );

  // 마커 라벨용. 다이얼로그가 fetch한 캐시만 구독(enabled:false). 캐시 없으면 "N개 그룹" 폴백.
  const { data: groups = [] } = useQuery({
    queryKey: ["user-groups"],
    queryFn: getUserGroups,
    enabled: false,
  });
  const audienceMarkers = useMemo<AudienceMarkerSpec[]>(() => {
    const groupNameById = new Map<number, string>();
    groups.forEach((g) => groupNameById.set(g.id, g.name));
    const out: AudienceMarkerSpec[] = [];
    for (const [blockId, ids] of Object.entries(blockAudienceMap)) {
      if (!ids || ids.length === 0) continue;
      const names = groups.length
        ? ids.map((id) => groupNameById.get(id) ?? "#" + id)
        : [];
      const label =
        names.length > 0 ? formatAudienceLabel(names) : `${ids.length}개 그룹`;
      out.push({ blockId, label });
    }
    return out;
  }, [blockAudienceMap, groups]);

  const titleRef = useRef<HTMLTextAreaElement>(null);

  const resizeTitle = useCallback(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, []);

  const handleChangeTitle = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTitle(e.target.value);
  };

  // title이 바뀌면(직접 입력/수정 페이지 backfill 모두) textarea 높이 재계산.
  // useLayoutEffect: paint 전에 동기적으로 실행되어 깜빡임 방지.
  useLayoutEffect(() => {
    resizeTitle();
  }, [title, resizeTitle]);

  // BlockNote가 시스템 OS 색상이 아닌 앱 테마(next-themes)를 따르게 함.
  const { resolvedTheme } = useTheme();

  // BlockNote 에디터 초기화 (detail 페이지와 공유하는 스키마)
  const initialContent =
    hydrated?.content ?? (original?.content as BlogPartialBlock[] | undefined);
  const editor = useCreateBlockNote({
    initialContent: initialContent?.length ? initialContent : undefined,
    schema: blogBlockNoteSchema,
    // 마크다운 텍스트를 붙여넣으면 자동으로 블록으로 변환한다.
    // 코드 블록 안 / 파일 붙여넣기는 BlockNote 기본 동작을 유지한다.
    pasteHandler: ({ event, editor, defaultPasteHandler }) => {
      const plain = event.clipboardData?.getData("text/plain");
      const hasFiles = event.clipboardData?.types.includes("Files");
      const inCodeBlock =
        editor.getTextCursorPosition().block.type === "codeBlock";

      if (plain && !hasFiles && !inCodeBlock && looksLikeMarkdown(plain)) {
        // 줄마다 문단을 나누고 빈 줄은 빈 문단으로 살린다 (utils/markdownParagraphs 참고).
        const parsed = editor.tryParseMarkdownToBlocks(
          splitLinesIntoParagraphs(plain),
        );
        const blocks = parsed.map((block) => {
          const content = block.content;
          const only =
            Array.isArray(content) && content.length === 1 ? content[0] : null;
          const isMarker =
            block.type === "paragraph" &&
            only !== null &&
            "text" in only &&
            isEmptyParagraphMarker(only.text);
          return isMarker ? { ...block, content: [] } : block;
        });
        if (blocks.length === 0) return defaultPasteHandler();

        const current = editor.getTextCursorPosition().block;
        const currentIsEmpty =
          current.type === "paragraph" &&
          Array.isArray(current.content) &&
          current.content.length === 0;
        if (currentIsEmpty) editor.replaceBlocks([current], blocks);
        else editor.insertBlocks(blocks, current, "after");
        return true;
      }

      return defaultPasteHandler();
    },
    uploadFile: async (file: File, blockId?: string): Promise<string> => {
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
    },
  });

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

  const stateValue = {
    editor,
    title,
    selectedGroup,
    selectedCategory,
    selectedTags,
    unselectedTags,
    serverDrafts,
    series,
    thumbnailUrl,
    postAccess,
    revision,
    blockAudienceMap,
    audienceTargetBlockId,
  };

  const actionsValue = useMemo(
    () => ({
      onChangeSelectedGroup: handleChangeSelectedGroup,
      onChangeSelectedCategory: handleChangeSelectedCategory,
      handleSwitchTags,
      setDraftStatus,
      setSeries,
      setThumbnailUrl,
      setRevision,
      setPostAccess,
      onSerialize: getSerializeContent,
      onDeserialize: getDeserializeContent,
      onDisablePrevent: disablePrevent,
      groupLists,
      setBlockAudience,
      setBlockAudienceMap,
      openBlockAudience,
      closeBlockAudience,
    }),
    [
      handleChangeSelectedGroup,
      handleChangeSelectedCategory,
      handleSwitchTags,
      setDraftStatus,
      setSeries,
      setThumbnailUrl,
      getSerializeContent,
      getDeserializeContent,
      disablePrevent,
      groupLists,
      setBlockAudience,
      openBlockAudience,
      closeBlockAudience,
    ],
  );

  return (
    <EditorErrorBoundary emergencySave={serverDrafts.emergencySave}>
      <BlogEditorProvider state={stateValue} actions={actionsValue}>
        <main className="flex min-h-screen w-full flex-col">
          {/* 상단 헤더 (ToolBar) */}
          <BlogEditorToolBar />

          {/* 본문 영역 — 상세 페이지와 동일한 grid 레이아웃 */}
          <div className="grid h-fit flex-1 grid-cols-10 gap-x-[1.5vw] px-[2vw] pt-28 md:px-[6vw] lg:pt-24">
            <div className="col-span-full flex flex-col lg:col-start-3 lg:col-end-9">
              {postId && revision.postId && <RevisionHistory />}
              {source &&
                postId &&
                revision.editVersion === original?.editVersion && (
                  <p
                    role="status"
                    className="mb-3 text-sm text-tertiary"
                  >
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
              {/* INPUT */}
              <textarea
                ref={titleRef}
                className="flex h-auto min-h-20 w-full resize-none flex-wrap overflow-hidden rounded-md border-none bg-transparent px-2 py-4 text-5xl font-semibold leading-normal outline-none transition-colors placeholder:text-tertiary hover:bg-muted hover:placeholder:text-on-muted disabled:cursor-not-allowed disabled:opacity-50"
                placeholder={t("titlePlaceHolder")}
                tabIndex={1}
                value={title}
                maxLength={48}
                onChange={handleChangeTitle}
              />

              {/* DIVIDER */}
              <Divider
                direction="horizontal"
                className={"w-full bg-muted px-14"}
              />

              {/* BLOCKNOTE EDITOR */}
              {/* BlockNote 내부 .bn-editor의 padding-inline:54px를 보정해
                  데스크탑(lg↑)에서 본문 가시 폭을 제목/컨테이너에 맞춤.
                  모바일에선 col-span-full이라 여백이 부족하므로 lg부터만 적용. */}
              <div className="lg:-mx-[46px]">
                <BlockNoteView
                  className={articleStyles.body}
                  editor={editor}
                  theme={resolvedTheme === "dark" ? "dark" : "light"}
                  editable={true}
                  onChange={serverDrafts.triggerSave}
                  sideMenu={false}
                  slashMenu={false}
                  // 커스텀 컴포넌트를 자식으로 넣을 땐 같은 이름의 기본 메뉴를 반드시 끈다.
                  // 안 끄면 기본 툴바와 MaskFormattingToolbar가 둘 다 마운트돼 겹치고,
                  // 그 상태에선 "가리기" 드롭다운이 렌더되지 않는다.
                  formattingToolbar={false}
                >
                  <BlockAudienceSideMenu
                    onSetAudience={openBlockAudience}
                    blockAudienceMap={blockAudienceMap}
                  />
                  <BlockAudienceSlashMenu
                    editor={editor}
                    onSetAudience={openBlockAudience}
                  />
                  <AudienceMarkerLayer
                    markers={audienceMarkers}
                    onClick={openBlockAudience}
                  />
                  <MaskFormattingToolbar />
                </BlockNoteView>
              </div>
            </div>
          </div>
        </main>
        <BlockAudienceDialog />
      </BlogEditorProvider>
    </EditorErrorBoundary>
  );
}
