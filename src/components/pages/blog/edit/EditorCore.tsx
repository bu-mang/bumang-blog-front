"use client";

import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import type { GroupType, CategoryType, TagType } from "@/types";
import type { PostAccess } from "@/utils/postVisibility";
import {
  EditorGroups,
  type GroupOptions,
} from "@/components/editor/blockAudience/editorGroups";
import BlogEditorToolBar from "./blogEditToolBar";
import { sortStringOrder } from "@/utils/sortTagOrder";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";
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
import AudienceMarkerLayer, {
  AudienceMarkerSpec,
  formatAudienceLabel,
} from "@/components/editor/blockAudience/audienceMarkerLayer";
import {
  isEmptyParagraphMarker,
  splitLinesIntoParagraphs,
} from "@/utils/markdownParagraphs";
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

interface InitialFields {
  groupLists: GroupType[];
  tagLists: TagType[];
  group?: GroupType | null;
  category?: CategoryType | null;
  tags?: TagType[];
  title?: string;
  postAccess: PostAccess;
  blockAudienceMap?: Record<string, number[]>;
  content?: BlogPartialBlock[];
  uploadFile: (file: File, blockId?: string) => Promise<string>;
  resolveFileUrl?: (url: string) => Promise<string>;
}

// 저장 경로와 인증을 모르는 공통 편집기. 파일 처리는 화면에서 주입한다.
export function useEditorCore(initial: InitialFields) {
  const { groupLists, tagLists } = initial;
  const [selectedGroup, onChangeSelectedGroup] = useState(
    initial.group ?? null,
  );
  const [selectedCategory, onChangeSelectedCategory] = useState(
    initial.category ?? null,
  );
  const [selectedTags, setSelectedTags] = useState<TagType[]>(
    () => initial.tags ?? [],
  );
  const [unselectedTags, setUnselectedTags] = useState(() =>
    tagLists.filter((tag) => !selectedTags.includes(tag)),
  );
  const [title, setTitle] = useState(initial.title ?? "");
  const [postAccess, setPostAccess] = useState(initial.postAccess);
  const [blockAudienceMap, setBlockAudienceMap] = useState<
    Record<string, number[]>
  >(() => initial.blockAudienceMap ?? {});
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

  const initialContent = initial.content;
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

    uploadFile: initial.uploadFile,
    resolveFileUrl: initial.resolveFileUrl,
  });

  const state = {
    editor,
    title,
    selectedGroup,
    selectedCategory,
    selectedTags,
    unselectedTags,
    postAccess,
    blockAudienceMap,
    audienceTargetBlockId,
  };
  const actions = useMemo(
    () => ({
      setTitle,
      onChangeSelectedGroup,
      onChangeSelectedCategory,
      handleSwitchTags,
      setPostAccess,
      groupLists,
      setBlockAudience,
      setBlockAudienceMap,
      openBlockAudience,
      closeBlockAudience,
    }),
    [
      handleSwitchTags,
      groupLists,
      setBlockAudience,
      openBlockAudience,
      closeBlockAudience,
    ],
  );
  return { state, actions };
}
export type EditorCore = ReturnType<typeof useEditorCore>;

export function EditorSurface({
  core,
  audience,
  controls,
  children,
  onChange,
  filePanel,
}: {
  core: EditorCore;
  audience: GroupOptions;
  controls: ReactNode;
  children?: ReactNode;
  onChange: () => void;
  filePanel?: ReactNode;
}) {
  const t = useTranslations("blogEdit");
  const { title, editor, blockAudienceMap, audienceTargetBlockId } = core.state;
  const { setTitle, openBlockAudience, closeBlockAudience, setBlockAudience } =
    core.actions;
  const { groups } = audience;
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

  return (
    <EditorGroups.Provider value={audience}>
      <main className="flex min-h-screen w-full flex-col">
        <BlogEditorToolBar core={core}>{controls}</BlogEditorToolBar>
        {/* 본문 영역 — 상세 페이지와 동일한 grid 레이아웃 */}
        <div className="grid h-fit flex-1 grid-cols-10 gap-x-[1.5vw] px-[2vw] pt-28 md:px-[6vw] lg:pt-24">
          <div className="col-span-full flex flex-col lg:col-start-3 lg:col-end-9">
            {children}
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
                onChange={onChange}
                filePanel={!filePanel}
                sideMenu={false}
                slashMenu={false}
                // 커스텀 컴포넌트를 자식으로 넣을 땐 같은 이름의 기본 메뉴를 반드시 끈다.
                // 안 끄면 기본 툴바와 MaskFormattingToolbar가 둘 다 마운트돼 겹치고,
                // 그 상태에선 "가리기" 드롭다운이 렌더되지 않는다.
                formattingToolbar={false}
              >
                {filePanel}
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

      <BlockAudienceDialog
        target={audienceTargetBlockId}
        value={blockAudienceMap}
        close={closeBlockAudience}
        setAudience={setBlockAudience}
      />
    </EditorGroups.Provider>
  );
}
