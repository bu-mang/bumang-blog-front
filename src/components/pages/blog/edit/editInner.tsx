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
import useModalStore from "@/store/modal";
import CommonModal from "@/components/modal/type/common";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { visibilityPreset } from "@/utils/postVisibility";
import { usePageLeavePrevent } from "@/hooks/usePageLeavePrevent";
import { useAutoSave } from "@/hooks/useAutoSave";
import { DraftData } from "@/lib/indexedDB";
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
  const id = useSearchParams().get("id");
  const ko = useLocale() === "ko";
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
  return <Editor key={id ?? "new"} {...props} />;
}

function Editor({ tagLists, groupLists }: BlogEditInnerProps) {
  // i18n
  const t = useTranslations("blogEdit");
  const locale = useLocale();

  // ------------- 중앙부 그룹/카테고리/태그 로직 -------------

  const [selectedGroup, setSelectedGroup] = useState<GroupType | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<CategoryType | null>(
    null,
  );
  const [selectedTags, setSelectedTags] = useState<TagType[]>([]);
  const [unselectedTags, setUnselectedTags] = useState<TagType[]>(tagLists);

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

  const [title, setTitle] = useState("");
  const [draftId, setDraftId] = useState(() => Date.now());
  const [revision, setRevision] = useState<RevisionDraft>({});
  const { user } = useAuth();
  const [postAccess, setPostAccess] = useState(() =>
    visibilityPreset(user?.role === "guest" ? "info" : "public"),
  );

  // ------------- AUDIENCE 상태 -------------
  // 블록별 audience (block.id → groupId[]). 키 없거나 빈 배열은 공개.
  const [blockAudienceMap, setBlockAudienceMap] = useState<
    Record<string, number[]>
  >({});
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
  const editor = useCreateBlockNote({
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

  // ------------- 자동저장 로직 (새로 추가) -------------

  const getDraftData = useCallback((): DraftData => {
    const content = editor?.document || [];

    return {
      id: draftId,
      revision,
      title,
      content,
      selectedGroup,
      selectedCategory,
      selectedTags,
      lastUpdatedAt: new Date().toISOString(),
      postAccess,
      blockAudienceMap,
    };
  }, [
    draftId,
    revision,
    title,
    selectedGroup,
    selectedCategory,
    selectedTags,
    editor,
    postAccess,
    blockAudienceMap,
  ]);

  const { saveStatus, lastSavedAt, emergencySave, triggerSave } = useAutoSave({
    enabled: true,
    getData: getDraftData,
    debounceMs: 2000,
    maxWaitMs: 30000,
    onSaveSuccess: () => {
      console.log("Auto-save successful");
    },
    onSaveError: (error) => {
      console.error("Auto-save failed:", error);
    },
  });

  // ------------- 임시저장 DRAFT 로직 -------------

  const [isDraftOpen, setIsDraftOpen] = useState(false);
  const handleDraftOpen = useCallback(
    () => setIsDraftOpen((prev) => !prev),
    [],
  );

  const loadDraftToEditor = useCallback(
    (
      title: string,
      content: BlogPartialBlock[] | undefined,
      group: GroupType | null,
      category: CategoryType | null,
      tags: TagType[],
      nextDraftId?: number,
    ) => {
      // 변환 실패 시 기존 제목·분류와 임시저장 키를 그대로 둔다.
      if (content && editor) editor.replaceBlocks(editor.document, content);
      setTitle(title);
      if (nextDraftId) {
        setDraftId(nextDraftId);
      }

      setSelectedGroup(group);
      setSelectedCategory(category);

      const selected: TagType[] = [];
      const unselected: TagType[] = [];
      tagLists.forEach((item) => {
        const titles = tags.map((item) => item.title);
        if (titles.includes(item.title)) {
          selected.push(item);
        } else {
          unselected.push(item);
        }
      });

      setSelectedTags(selected);
      setUnselectedTags(unselected);
    },
    [editor, tagLists],
  );

  // ------------- 수정 페이지 Draft 로드 -------------

  const openModal = useModalStore((state) => state.openModal);
  const editId = useEditStore((state) => state.id);
  const editDraft = useEditStore((state) => state.editDraft);
  const entryPoint = useEditStore((state) => state.entryPoint);
  const setAllEditState = useEditStore((state) => state.setAllEditState);
  const queryId = useSearchParams().get("id");
  const loadedDraft = useRef<typeof editDraft>(null);

  useEffect(() => {
    if (!editDraft || loadedDraft.current === editDraft) return;
    if (queryId ? String(editId) !== queryId : entryPoint !== "new") return;
    // 목록이 갱신돼도 이미 편집 중인 내용과 공개 설정을 원본으로 덮지 않는다.
    loadedDraft.current = editDraft;

    const title =
      locale === "ko" ? "작성하던 글이 존재해요." : "A Draft Exists";
    const desc =
      locale === "ko" ? "불러오시겠어요?" : "Would you like to load it?";

    const handleLoadDraft = async () => {
      if (!queryId) {
        const res = await openModal(CommonModal, {
          title,
          desc,
          proceedFn: () => true,
        });

        if (!res) {
          setAllEditState(editId, null, "new");
          return;
        }
      }

      // Group과 Category 찾기
      let editGroup: GroupType | null = null;
      let editCategory: CategoryType | null = null;

      if (editDraft.selectedGroup) {
        editGroup =
          groupLists.find(
            (group) => group.id === editDraft.selectedGroup?.id,
          ) ?? null;

        if (editDraft.selectedCategory && editGroup) {
          const foundCategory = editGroup.categories.find(
            (category) => category.id === editDraft.selectedCategory?.id,
          );
          editCategory = foundCategory ?? null;
        }
      }

      // Tags 찾기
      const selectedTags: TagType[] = [];
      if (editDraft.selectedTags) {
        const selectedTagIds = editDraft.selectedTags.map((item) => item.id);
        tagLists.forEach((tag) => {
          if (selectedTagIds.includes(tag.id)) {
            selectedTags.push(tag);
          }
        });
      }

      // loadDraftToEditor로 통일
      loadDraftToEditor(
        editDraft.title ?? "",
        Array.isArray(editDraft.content) ? editDraft.content : undefined,
        editGroup,
        editCategory,
        selectedTags,
      );

      if (queryId)
        setRevision({
          postId: Number(queryId),
          editVersion: editDraft.editVersion,
        });
      if (editDraft.postAccess) setPostAccess(editDraft.postAccess);
      setBlockAudienceMap(editDraft.blockAudienceMap ?? {});
    };

    handleLoadDraft();
  }, [
    editId,
    editDraft,
    queryId,
    entryPoint,
    groupLists,
    tagLists,
    locale,
    loadDraftToEditor,
    openModal,
    setAllEditState,
  ]);

  // ------------- 페이지 이탈 방지 -------------

  const hasContent = useMemo(
    () => !!title || !!editor?.document,
    [title, editor],
  );

  const { disablePrevent } = usePageLeavePrevent({
    enabled: hasContent,
  });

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

  const stateValue = useMemo(
    () => ({
      editor,
      title,
      draftId,
      selectedGroup,
      selectedCategory,
      selectedTags,
      unselectedTags,
      isDraftOpen,
      saveStatus,
      lastSavedAt,
      postAccess,
      revision,
      blockAudienceMap,
      audienceTargetBlockId,
    }),
    [
      editor,
      title,
      draftId,
      selectedGroup,
      selectedCategory,
      selectedTags,
      unselectedTags,
      isDraftOpen,
      saveStatus,
      lastSavedAt,
      postAccess,
      revision,
      blockAudienceMap,
      audienceTargetBlockId,
    ],
  );

  const actionsValue = useMemo(
    () => ({
      onChangeSelectedGroup: handleChangeSelectedGroup,
      onChangeSelectedCategory: handleChangeSelectedCategory,
      handleSwitchTags,
      handleDraftOpen,
      setDraftId,
      setRevision,
      getDraftData,
      setPostAccess,
      loadDraftToEditor,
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
      handleDraftOpen,
      setDraftId,
      getDraftData,
      loadDraftToEditor,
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
    <EditorErrorBoundary emergencySave={emergencySave}>
      <BlogEditorProvider state={stateValue} actions={actionsValue}>
        <main className="flex min-h-screen w-full flex-col">
          {/* 상단 헤더 (ToolBar) */}
          <BlogEditorToolBar />

          {/* 본문 영역 — 상세 페이지와 동일한 grid 레이아웃 */}
          <div className="grid h-fit flex-1 grid-cols-10 gap-x-[1.5vw] px-[2vw] pt-28 md:px-[6vw] lg:pt-24">
            <div className="col-span-full flex flex-col lg:col-start-3 lg:col-end-9">
              {queryId && revision.postId && <RevisionHistory />}
              {/* INPUT */}
              <textarea
                ref={titleRef}
                className="flex h-auto min-h-20 w-full resize-none flex-wrap overflow-hidden rounded-md border-none bg-transparent px-2 py-4 text-5xl font-semibold leading-normal outline-none transition-colors placeholder:text-gray-100 hover:bg-gray-1 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-gray-800"
                placeholder={t("titlePlaceHolder")}
                tabIndex={1}
                value={title}
                maxLength={48}
                onChange={handleChangeTitle}
              />

              {/* DIVIDER */}
              <Divider
                direction="horizontal"
                className={"w-full bg-gray-5 px-14"}
              />

              {/* BLOCKNOTE EDITOR */}
              {/* BlockNote 내부 .bn-editor의 padding-inline:54px를 보정해
                  데스크탑(lg↑)에서 본문 가시 폭을 제목/컨테이너에 맞춤.
                  모바일에선 col-span-full이라 여백이 부족하므로 lg부터만 적용. */}
              <div className="lg:-mx-[46px]">
                <BlockNoteView
                  editor={editor}
                  theme={resolvedTheme === "dark" ? "dark" : "light"}
                  editable={true}
                  onChange={triggerSave}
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
