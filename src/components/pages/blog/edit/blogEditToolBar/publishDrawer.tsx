"use client";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { LuPlaneTakeoff as PublishPlaneIcon } from "react-icons/lu";
import { getButtonColorStyle } from "@/utils/styles/filButtonManager";
import {
  canAssignAccess,
  effectiveLevel,
  needsExcerptReview,
  widerThanBody,
} from "@/utils/postVisibility";
import { ReaderPreview } from "./ReaderPreview";
import { PostVisibilityField } from "./PostVisibilityField";
import { cn } from "@/utils/cn";
import { toast } from "react-toastify";
import { leaveSavedEditor } from "@/hooks/usePageLeavePrevent";
import { useRouter, useSearchParams } from "next/navigation";
import { seriesPayload, type SeriesChange } from "./seriesDraft";
import { SeriesField, seriesKey } from "./SeriesField";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PATHNAME } from "@/constants/routes/pathnameRoutes";
import {
  postCreatePost,
  patchUpdatePost,
  postUploadExternalImage,
} from "@/services/api/blog/edit";
import { isAxiosError } from "axios";
import { useAuth } from "@/contexts/AuthContext";
import { useEditStore } from "@/store/edit";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { imageIdentity, thumbnailSelection } from "@/utils/thumbnailSelection";
import { getThumbnailByGroup } from "@/utils/getThumnailByGroup";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { CreatePostDto } from "@/types/dto/blog/edit";
import { useLocale, useTranslations } from "next-intl";
import { RevisionFields } from "../RevisionFields";
import {
  revisionPayload,
  hasRestrictions,
  safePreview,
  trimPostEdges,
  audienceForBlocks,
  previewImages,
  sameOrigin,
} from "@/utils/postRevisions";
import { useBlogEditorContext } from "@/contexts/BlogEditorContext";

export function PublishDrawer() {
  // Context에서 모든 값 가져오기
  const {
    title,
    editor,
    selectedGroup,
    selectedCategory,
    selectedTags,
    onSerialize,
    onDisablePrevent,
    postAccess,
    setPostAccess,
    blockAudienceMap,
    revision,
    setRevision,
    draftId,
  } = useBlogEditorContext();
  const ko = useLocale() === "ko";
  const [reviewed, setReviewed] = useState(false);
  const restoring = !!revision.restoredFromId;
  const [omitThumbnail, setOmitThumbnail] = useState(false);
  const metadata = revisionPayload(revision, reviewed);

  const readerPanel = useRef<HTMLElement>(null);
  const t = useTranslations("blogEdit.publish");
  const { fillStyle: DarkFillStyle, textStyle: DarkTextStyle } =
    getButtonColorStyle("dark");

  const { user } = useAuth();
  const editDraft = useEditStore((state) => state.editDraft);

  const params = useSearchParams();
  const queryId = params.get("id");

  const editId = useEditStore((state) => state.id);
  // 구버전 상세 응답도 편집자에게만 blockAudienceMap을 보낸다.
  const missingOriginal =
    !!queryId &&
    (String(editId) !== queryId ||
      !editDraft?.postAccess ||
      !sameOrigin(revision, Number(queryId), editDraft.editVersion) ||
      !editDraft.blockAudienceMap);
  const savedThumbnail = restoring
    ? revision.thumbnailUrl
    : queryId && String(editId) === queryId
      ? editDraft?.thumbnailUrl
      : undefined;
  const [{ candidates, selected: selectedKey }, setSelection] = useState(() =>
    thumbnailSelection(savedThumbnail, []),
  );
  const thumbnails = [...candidates.keys()];
  const thumbnailUrl = omitThumbnail
    ? null
    : selectedKey
      ? candidates.get(selectedKey)
      : undefined;
  const thumbnailIndex = selectedKey ? thumbnails.indexOf(selectedKey) : -1;
  const [generatedPreview, setGeneratedPreview] = useState("");
  const previewText = revision.customPreview ?? generatedPreview;
  const [bodySample, setBodySample] = useState("");
  const [restrictedSample, setRestrictedSample] = useState(false);
  const [excerptReviewed, setExcerptReviewed] = useState(false);

  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [processingImages, setProcessingImages] = useState(false);

  useEffect(() => {
    setExcerptReviewed(false);
  }, [draftId, open, postAccess, previewText, thumbnailUrl]);

  const originalAccess = queryId ? editDraft?.postAccess : undefined;
  const exposed = (["preview", "thumbnail"] as const).filter(
    (field) =>
      (field === "preview" ? previewText.trim() : thumbnailUrl) &&
      widerThanBody(postAccess, field),
  );
  // 복원 시에는 기존 복원 확인란에서 미리보기와 썸네일도 함께 확인한다.
  const reviewExcerpt =
    !restoring &&
    exposed.some((field) => {
      if (field === "preview" && revision.customPreview !== undefined)
        return false;
      const changed =
        field === "preview"
          ? previewText.trim() !== editDraft?.previewText?.trim()
          : !!thumbnailUrl &&
            imageIdentity(thumbnailUrl) !==
              imageIdentity(editDraft?.thumbnailUrl ?? "");
      return needsExcerptReview(postAccess, field, originalAccess, changed);
    });
  const validAccess = canAssignAccess(
    user?.role ?? null,
    postAccess,
    originalAccess,
  );

  const router = useRouter();
  const queryClient = useQueryClient();
  const [series, setSeries] = useState<SeriesChange>();
  useEffect(() => {
    setSeries(undefined);
    setReviewed(false);
    setSelection(thumbnailSelection(savedThumbnail, []));
    setOmitThumbnail(!!queryId && !savedThumbnail);
  }, [queryId, restoring, draftId, savedThumbnail]);

  // 생성(POST) 요청의 멱등 키. 자동 재시도/사용자 재클릭 시에도 동일한 키를 보내
  // 백엔드가 중복 글을 만들지 않도록 한다. 한 번 만든 키는 일부러 리셋하지 않는다.
  const createRequestIdRef = useRef<string | null>(null);

  // 성공 후 이동. router 전환이 실패하는 환경(오래 열어둔 탭에서 빌드 불일치 등)을
  // 대비해, 잠시 후에도 에디터에 그대로면 하드 네비게이션으로 폴백한다.
  const navigateAfterSuccess = useCallback(
    (targetUrl: string) => {
      setIsLoading(false);
      void queryClient.invalidateQueries({ queryKey: ["posts", "series"] });
      onDisablePrevent();
      leaveSavedEditor(() => router.replace(targetUrl));
      window.setTimeout(() => {
        if (window.location.pathname.includes("/blog/edit")) {
          window.location.replace(targetUrl);
        }
      }, 2000);
    },
    [router, queryClient, onDisablePrevent],
  );

  // mutation 공통 에러 핸들러
  const handleMutationError = useCallback(
    (fallbackMessage: string) => (error: unknown) => {
      setIsLoading(false);

      if (!isAxiosError(error)) {
        toast.error(fallbackMessage);
        console.error("Non-axios mutation error:", error);
        return;
      }

      // 응답 자체가 없으면(timeout / 네트워크 단절) 서버엔 이미 반영됐을 수 있다.
      if (!error.response) {
        toast.error(
          "응답이 지연되고 있어요. 변경사항이 저장됐을 수 있으니 블로그에서 확인해 주세요.",
        );
        console.error(
          "No response (timeout/network):",
          error.code,
          error.message,
        );
        return;
      }

      if (error.response.status === 409) {
        void queryClient.invalidateQueries({ queryKey: seriesKey });
        void queryClient.invalidateQueries({
          queryKey: ["posts", "series", "episodes"],
        });
      }
      const errorMessage = error.response.data?.message || fallbackMessage;
      toast.error(errorMessage);
      console.error("Mutation error:", error.response.status);
    },
    [queryClient],
  );

  const postMutation = useMutation({
    mutationFn: postCreatePost,
    onSuccess: () => {
      console.log("Post created successfully!");
      toast.success("Post published successfully!");
      navigateAfterSuccess(PATHNAME.BLOG);
    },
    onError: handleMutationError("Failed to publish post"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ queryId, ...rest }: CreatePostDto & { queryId: string }) =>
      patchUpdatePost(queryId, rest),
    onSuccess: (_data, variables) => {
      console.log("Post updated successfully!");
      toast.success("Post updated successfully!");
      navigateAfterSuccess(PATHNAME.BLOG + `/${variables.queryId}`);
    },
    onError: handleMutationError("Failed to update post"),
  });

  const handleChangeThumbnailIndex = (value: -1 | 1) => {
    const selected = thumbnails[thumbnailIndex + value];
    if (selected) setSelection({ candidates, selected });
    setReviewed(false);
  };

  // PUBLISH!!
  const seriesData =
    !restoring && user?.role === "host" ? seriesPayload(series) : undefined;
  const handlePublish = () => {
    if (
      seriesData === null ||
      missingOriginal ||
      !metadata ||
      !validAccess ||
      (reviewExcerpt && !excerptReviewed)
    )
      return;
    // BlockNote content를 직렬화
    const content = onSerialize();
    const trimmedContent = trimPostEdges(content ?? [], blockAudienceMap);
    const serializedHTML = trimmedContent.length
      ? JSON.stringify(trimmedContent)
      : undefined;
    const categoryId = selectedCategory?.id;
    const tagIds = selectedTags.map((item) => item.id);

    // 전후 공백 제거
    const trimmedTitle = title.trim();
    const trimmedPreviewText = previewText.trim();

    // 로그인을 안 했을 때
    if (!user?.role) {
      toast.error("You didn't login.");
      return;
    }

    // 카테고리 미선택 시
    if (categoryId === undefined) {
      toast.error("Category and Group needed, Me!");
      return;
    }

    // 타이틀 미입력 시
    if (!trimmedTitle) {
      toast.error("Write Some Title, Me!");
      return;
    }

    // 본문 미입력 시
    if (!serializedHTML || !trimmedPreviewText) {
      toast.error("Write Some Contents, Me!");
      return;
    }

    setIsLoading(true);

    const payload: CreatePostDto = {
      ...seriesData,
      ...metadata,
      title: trimmedTitle,
      content: serializedHTML,
      previewText: trimmedPreviewText,
      categoryId,
      tagIds,
      postAccess,
      thumbnailUrl,
      blockAudienceMap: audienceForBlocks(trimmedContent, blockAudienceMap),
    };

    // 성공 시 redirect / 에러 처리는 각 mutation의 onSuccess/onError 콜백에서 담당한다.
    if (queryId) {
      updateMutation.mutate({ queryId, ...payload });
      return;
    }

    // 생성: 멱등 키를 최초 1회만 만들어 이후 재시도에도 동일하게 보낸다.
    if (!createRequestIdRef.current) {
      createRequestIdRef.current = crypto.randomUUID();
    }
    postMutation.mutate({
      ...payload,
      clientRequestId: createRequestIdRef.current,
    });
  };

  // 외부 URL 이미지를 S3로 업로드 (프록시 API 사용)
  const uploadExternalImage = useCallback(
    async (url: string): Promise<string> => {
      try {
        console.log("🔄 Uploading external image via proxy:", url);
        const response = await postUploadExternalImage(url);
        console.log(
          "✅ External image uploaded:",
          url,
          "→",
          response.publicUrl,
        );
        return response.publicUrl;
      } catch (error) {
        console.error("❌ Failed to upload external image:", url, error);
        return url; // 실패 시 원본 URL 유지
      }
    },
    [],
  );

  // S3 URL인지 확인
  const isS3Url = (url: string) => {
    return url.includes(
      "bumang-blog-s3-storage.s3.ap-northeast-2.amazonaws.com",
    );
  };

  // 외부 이미지를 S3로 업로드하고 에디터 업데이트
  const uploadExternalImagesAndUpdateEditor = useCallback(async () => {
    if (!editor) return;

    const blocks = editor.document;
    let hasExternalImages = false;

    // 외부 이미지 찾기
    for (const block of blocks) {
      if (block.type === "image" && block.props?.url) {
        const url = block.props.url as string;
        if (!isS3Url(url)) {
          hasExternalImages = true;
          console.log("🔄 Uploading external image:", url);

          // 외부 이미지를 S3로 업로드
          const newUrl = await uploadExternalImage(url);

          // 에디터에서 URL 업데이트
          if (newUrl !== url) {
            editor.updateBlock(block, {
              type: "image",
              props: { ...block.props, url: newUrl },
            });
          }
        }
      }
    }

    if (hasExternalImages) {
      console.log("✅ All external images uploaded");
    }
  }, [editor, uploadExternalImage]);

  useEffect(() => {
    let active = true;
    const processImages = async () => {
      if (open) {
        // 1. 외부 이미지를 S3로 업로드하고 에디터 업데이트
        await uploadExternalImagesAndUpdateEditor();

        // 2. 썸네일과 미리보기 텍스트 설정
        if (!active) return;
        const blocks = editor?.document ?? [];
        const restricted = hasRestrictions(blocks, blockAudienceMap);
        const { safeThumbnail, images } = previewImages(
          blocks,
          blockAudienceMap,
          savedThumbnail,
          imageIdentity,
        );
        if (safeThumbnail !== savedThumbnail) setOmitThumbnail(true);
        setSelection((prev) =>
          thumbnailSelection(safeThumbnail, images, prev.selected),
        );
        const generated = safePreview(blocks, blockAudienceMap);
        setBodySample(generated);
        setRestrictedSample(restricted);
        const originalPreview = restoring
          ? revision.previewText
          : queryId &&
              editDraft?.content &&
              safePreview(editDraft.content, blockAudienceMap) === generated
            ? editDraft.previewText
            : undefined;
        setGeneratedPreview(
          !restricted && originalPreview ? originalPreview : generated,
        );
        setReviewed(false);
      }
    };

    if (!open) return;
    setProcessingImages(true);
    processImages()
      .catch(() => {
        if (active) toast.error("이미지를 처리하지 못했습니다.");
      })
      .finally(() => {
        if (active) setProcessingImages(false);
      });
    return () => {
      active = false;
    };
  }, [
    open,
    savedThumbnail,
    queryId,
    editDraft,
    restoring,
    revision.previewText,
    editor,
    blockAudienceMap,
    uploadExternalImagesAndUpdateEditor,
  ]);

  // 로딩 상태 확인
  const isActionLoading =
    processingImages ||
    isLoading ||
    postMutation.isPending ||
    updateMutation.isPending;

  const missing = [
    missingOriginal && t("missingOriginal"),
    !validAccess && t("visibility.invalidAccess"),
    !processingImages &&
      reviewExcerpt &&
      !excerptReviewed &&
      t("visibility.needsReview"),
    !metadata &&
      !missingOriginal &&
      (revision.newEdition && !revision.changeNote?.trim()
        ? ko
          ? "개정 사유를 적어 주세요."
          : "Provide a reason for the new edition."
        : restoring && !reviewed
          ? ko
            ? "복원한 원고의 공개 범위를 확인해 주세요."
            : "Review access to the restored content."
          : ko
            ? "에이전트는 이름당 50자 이내로 10명까지 입력해 주세요."
            : "Use up to 10 agent names, 50 characters each."),
    !title.trim() && t("noTitle"),
    !previewText.trim() && !processingImages && t("noDesc"),
    !selectedCategory && t("noCategory"),
    seriesData === null && t("missingSeries"),
  ].filter(Boolean);
  const saving =
    isLoading || postMutation.isPending || updateMutation.isPending;

  return (
    <Drawer
      open={open}
      onOpenChange={(value) => {
        setReviewed(false);
        setOpen(value);
      }}
      dismissible={!saving}
    >
      {/* TRIGGER */}
      <DrawerTrigger asChild className="ml-2 lg:ml-8">
        <Button
          variant="outline"
          className={cn(DarkFillStyle, "flex items-center")}
        >
          <PublishPlaneIcon className={DarkTextStyle} />
          <span className={DarkTextStyle}>
            {queryId ? t("button.update") : t("button.publish")}
          </span>
          {queryId && (
            <span className="hidden text-xs text-primary-foreground sm:inline">
              id: {queryId}
            </span>
          )}
        </Button>
      </DrawerTrigger>

      <DrawerContent className="max-h-[92dvh] overflow-clip [&>div:first-child]:h-1 [&>div:first-child]:w-10 [&>div:first-child]:shrink-0">
        <div className="mx-auto flex min-h-0 w-full max-w-[1232px] flex-col px-4 sm:px-8">
          <DrawerHeader className="flex shrink-0 items-center justify-between px-0 py-4 text-left">
            <DrawerTitle className="text-lg font-semibold">
              {queryId ? t("editTitle") : t("title")}
            </DrawerTitle>
            <DrawerDescription className="sr-only">
              {t("desc")}
            </DrawerDescription>
            <DrawerClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={saving}
                aria-label={t("cancel")}
              >
                <X aria-hidden />
              </Button>
            </DrawerClose>
          </DrawerHeader>

          <div
            className="min-h-0 overflow-y-auto overscroll-contain border-t"
            data-lenis-prevent=""
            data-vaul-no-drag=""
          >
            <div className="grid min-w-0 items-start gap-5 pb-4 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,30%)] lg:py-4">
              <div className="min-w-0 divide-y lg:rounded-2xl lg:border lg:bg-card lg:px-6 lg:shadow-sm">
                <section
                  aria-label={t("preview")}
                  className="flex items-start gap-3 py-5 sm:gap-5"
                >
                  <div className="w-[34%] max-w-52 shrink-0">
                    <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-secondary">
                      {thumbnailUrl || selectedGroup ? (
                        <Image
                          src={
                            thumbnailUrl ??
                            getThumbnailByGroup(selectedGroup?.slug, "blogItem")
                          }
                          alt={t("thumbnail")}
                          fill
                          className="object-cover object-top"
                          unoptimized
                        />
                      ) : (
                        <span className="p-1 text-center text-xs text-muted-foreground">
                          {t("noImage")}
                        </span>
                      )}
                    </div>
                    {thumbnails.length > 0 && (
                      <label className="mt-2 flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={omitThumbnail}
                          disabled={isActionLoading}
                          onChange={(e) => {
                            setOmitThumbnail(e.target.checked);
                            setReviewed(false);
                          }}
                        />
                        {ko ? "기본 이미지" : "Default image"}
                      </label>
                    )}
                    {!omitThumbnail && thumbnails.length > 1 && (
                      <div className="mt-1 flex items-center justify-between">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          aria-label={t("prevImage")}
                          onClick={() => handleChangeThumbnailIndex(-1)}
                          disabled={isActionLoading || thumbnailIndex <= 0}
                        >
                          <ChevronLeft aria-hidden />
                        </Button>
                        <span
                          aria-live="polite"
                          className="whitespace-nowrap text-xs tabular-nums text-muted-foreground"
                        >
                          {thumbnailIndex + 1}/{thumbnails.length}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          aria-label={t("nextImage")}
                          onClick={() => handleChangeThumbnailIndex(1)}
                          disabled={
                            isActionLoading ||
                            thumbnailIndex >= thumbnails.length - 1
                          }
                        >
                          <ChevronRight aria-hidden />
                        </Button>
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 break-words">
                    <p className="mb-1 truncate text-xs text-muted-foreground">
                      {selectedGroup?.label || t("noGroup")}{" "}
                      <span className="mx-1 opacity-60">/</span>{" "}
                      {selectedCategory?.label || t("noCategory")}
                    </p>
                    <h3
                      className="line-clamp-2 text-base font-medium leading-snug"
                      title={title}
                    >
                      {title.trim() || t("noTitle")}
                    </h3>
                    <textarea
                      className="mt-2 w-full resize-y rounded-md border bg-background p-2 text-sm leading-5"
                      aria-label={t("preview")}
                      rows={restoring ? 5 : 3}
                      maxLength={200}
                      value={previewText}
                      disabled={isActionLoading}
                      onChange={(e) => {
                        setRevision({
                          ...revision,
                          customPreview: e.target.value,
                        });
                        setReviewed(false);
                      }}
                      placeholder={
                        processingImages ? t("processing") : t("noDesc")
                      }
                    />
                    {revision.customPreview !== undefined && (
                      <button
                        type="button"
                        disabled={isActionLoading}
                        className="text-xs text-muted-foreground underline"
                        onClick={() => {
                          setRevision({
                            ...revision,
                            customPreview: undefined,
                          });
                          setReviewed(false);
                        }}
                      >
                        {ko ? "기본 미리보기로 되돌리기" : "Reset preview"}
                      </button>
                    )}
                    {selectedTags.length > 0 && (
                      <p className="mt-2 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                        {selectedTags.map((tag) => (
                          <span key={tag.id}>#{tag.title}</span>
                        ))}
                      </p>
                    )}
                  </div>
                </section>
                <RevisionFields
                  saving={isActionLoading}
                  reviewed={reviewed}
                  onReview={setReviewed}
                />
                <PostVisibilityField
                  key={draftId}
                  value={postAccess}
                  userRole={user?.role ?? null}
                  disabled={saving || restoring}
                  onChange={setPostAccess}
                  showReader={() => {
                    readerPanel.current?.focus({ preventScroll: true });
                    readerPanel.current?.scrollIntoView({ block: "start" });
                  }}
                />
                {!processingImages && exposed.length > 0 && (
                  <div className="py-4">
                    <div className="space-y-2 rounded-xl bg-amber-50 p-4 text-sm leading-relaxed text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                      <p>{t("visibility.exposure")}</p>
                      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs font-medium">
                        {exposed.map((field) => (
                          <li key={field}>
                            {t(`visibility.fields.${field}`)} ·{" "}
                            {t(
                              `visibility.levels.${effectiveLevel(postAccess, field)}`,
                            )}
                          </li>
                        ))}
                      </ul>
                      {reviewExcerpt && (
                        <label className="flex cursor-pointer items-start gap-2 pt-1">
                          <input
                            type="checkbox"
                            checked={excerptReviewed}
                            disabled={saving}
                            className="mt-1.5 shrink-0"
                            onChange={(event) =>
                              setExcerptReviewed(event.target.checked)
                            }
                          />
                          {t("visibility.acknowledge")}
                        </label>
                      )}
                    </div>
                  </div>
                )}
                {open && !restoring && user?.role === "host" && (
                  <fieldset disabled={saving} className="min-w-0 py-5">
                    <SeriesField
                      postId={Number(queryId)}
                      title={title}
                      value={series}
                      onChange={setSeries}
                    />
                  </fieldset>
                )}
              </div>
              <aside
                ref={readerPanel}
                tabIndex={-1}
                aria-label={t("visibility.readerTitle")}
                className="min-w-0 rounded-2xl focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:sticky lg:top-0 lg:max-h-[calc(92dvh-10rem)] lg:overflow-y-auto"
              >
                <ReaderPreview
                  thumbnailUrl={thumbnailUrl}
                  previewText={previewText}
                  bodySample={bodySample}
                  restricted={restrictedSample}
                  processing={processingImages}
                />
              </aside>
            </div>
          </div>
          <DrawerFooter className="shrink-0 flex-row flex-wrap items-center justify-end border-t px-0 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {missing.length > 0 && (
              <p
                role="status"
                className="mr-auto w-full text-sm text-destructive sm:w-auto sm:flex-1"
              >
                {missing.join(" · ")}
              </p>
            )}
            <DrawerClose asChild>
              <Button
                type="button"
                variant="ghost"
                className="h-10"
                disabled={saving}
              >
                {t("backToEdit")}
              </Button>
            </DrawerClose>
            <Button
              type="button"
              className="h-10 min-w-28"
              disabled={isActionLoading || missing.length > 0}
              onClick={handlePublish}
              isLoading={isActionLoading}
              loadingText={processingImages ? t("processing") : t("saving")}
            >
              {queryId ? t("saveChanges") : t("submit")}
            </Button>
          </DrawerFooter>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
