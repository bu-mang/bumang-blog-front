"use client";

import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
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
import { seriesPayload } from "./seriesDraft";
import { SeriesField, seriesKey } from "./SeriesField";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PATHNAME } from "@/constants/routes/pathnameRoutes";
import { postUploadExternalImage } from "@/services/api/blog/edit";
import { isAxiosError } from "axios";
import { useAuth } from "@/contexts/AuthContext";
import { useEditStore } from "@/store/edit";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { imageIdentity, thumbnailSelection } from "@/utils/thumbnailSelection";
import { getThumbnailByGroup } from "@/utils/getThumnailByGroup";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DraftDocument } from "@/services/api/blog/drafts";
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

export function PublishSettings() {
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
    serverDrafts,
    setDraftStatus,
    series,
    setSeries,
    thumbnailUrl: chosenThumbnail,
    setThumbnailUrl,
  } = useBlogEditorContext();
  const draftId = serverDrafts.id;
  const ko = useLocale() === "ko";
  const [reviewed, setReviewed] = useState(false);
  const restoring = !!revision.restoredFromId;
  const [omitThumbnail, setOmitThumbnail] = useState(chosenThumbnail === null);
  const metadata = revisionPayload(revision, reviewed);

  const readerPanel = useRef<HTMLElement>(null);
  const t = useTranslations("blogEdit.publish");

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
  const savedThumbnail = chosenThumbnail;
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

  const [isLoading, setIsLoading] = useState(false);
  const [processingImages, setProcessingImages] = useState(true);

  useEffect(() => {
    setExcerptReviewed(false);
  }, [draftId, postAccess, previewText, thumbnailUrl]);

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
          ko
            ? "응답이 지연되고 있어요. 변경사항이 저장됐을 수 있으니 블로그에서 확인해 주세요."
            : "The server is slow to respond. Check your blog before trying again.",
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
    [ko, queryClient],
  );

  const publication = useMutation({
    mutationFn: (value: Partial<DraftDocument>) =>
      serverDrafts.publish(value, reviewed),
    onSuccess: ({ postId }) => {
      toast.success(ko ? "발행했어요." : "Post published.");
      navigateAfterSuccess(
        queryId ? PATHNAME.BLOG + "/" + postId : PATHNAME.BLOG,
      );
    },
    onError: handleMutationError(
      ko
        ? "원고 저장 또는 발행에 실패했어요. 내 원고에서 저장 상태를 확인해 주세요."
        : "Draft save or publication failed. Check My drafts.",
    ),
  });

  const handleChangeThumbnailIndex = (value: -1 | 1) => {
    const selected = thumbnails[thumbnailIndex + value];
    if (selected) {
      setSelection({ candidates, selected });
      setThumbnailUrl(candidates.get(selected));
    }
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
      toast.error(
        ko ? "로그인한 뒤 다시 시도해 주세요." : "Sign in and try again.",
      );
      return;
    }

    // 카테고리 미선택 시
    if (categoryId === undefined) {
      toast.error(
        ko
          ? "그룹과 카테고리를 선택해 주세요."
          : "Choose a group and category.",
      );
      return;
    }

    // 타이틀 미입력 시
    if (!trimmedTitle) {
      toast.error(ko ? "제목을 입력해 주세요." : "Enter a title.");
      return;
    }

    // 본문 미입력 시
    if (!serializedHTML || !trimmedPreviewText) {
      toast.error(
        ko ? "본문과 미리보기를 입력해 주세요." : "Enter the body and preview.",
      );
      return;
    }

    // 복원 확인은 현재 발행 요청에서만 유효하다. 원고에는 저장하지 않는다.
    const payload: Partial<DraftDocument> = {
      ...seriesData,
      title: trimmedTitle,
      content: serializedHTML,
      previewText: trimmedPreviewText,
      categoryId,
      tagIds,
      postAccess,
      thumbnailUrl,
      blockAudienceMap: audienceForBlocks(trimmedContent, blockAudienceMap),
    };
    setIsLoading(true);
    publication.mutate(payload);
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
  const uploadExternalImagesAndUpdateEditor = useCallback(
    async (isActive: () => boolean) => {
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
            if (!isActive()) return;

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
    },
    [editor, uploadExternalImage],
  );

  useEffect(() => {
    let active = true;
    const processImages = async () => {
      // StrictMode에서 정리된 화면은 업로드를 시작하지 않는다.
      await Promise.resolve();
      if (!active) return;
      // 1. 외부 이미지를 S3로 업로드하고 에디터 업데이트
      await uploadExternalImagesAndUpdateEditor(() => active);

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
    };

    setProcessingImages(true);
    processImages()
      .catch(() => {
        if (active)
          toast.error(
            ko ? "이미지를 처리하지 못했습니다." : "Could not process images.",
          );
      })
      .finally(() => {
        if (active) setProcessingImages(false);
      });
    return () => {
      active = false;
    };
  }, [
    ko,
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
    processingImages || isLoading || publication.isPending || serverDrafts.busy;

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
  const saving = isLoading || publication.isPending || serverDrafts.busy;

  return (
    <>
      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6"
        data-lenis-prevent=""
      >
        <div className="min-w-0 pb-5">
          <div className="min-w-0 divide-y">
            <fieldset
              className="min-w-0 space-y-2 py-4"
              disabled={isActionLoading}
            >
              <legend className="float-left mb-2 w-full text-sm font-medium">
                {ko ? "집필 상태" : "Writing status"}
              </legend>
              <div className="clear-both grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 sm:grid-cols-4">
                {([null, "DRAFT", "READY", "PUBLISHED"] as const).map(
                  (value, i) => (
                    <button
                      key={value ?? "none"}
                      type="button"
                      aria-pressed={serverDrafts.status === value}
                      className={cn(
                        "min-h-10 rounded-lg px-1 text-sm text-muted-foreground hover:text-foreground",
                        serverDrafts.status === value &&
                          "bg-background font-medium text-foreground shadow-sm",
                      )}
                      onClick={() => setDraftStatus(value)}
                    >
                      {
                        (ko
                          ? ["표시 없음", "작성 중", "발행 대기", "발행 완료"]
                          : ["No label", "Draft", "Ready", "Published"])[i]
                      }
                    </button>
                  ),
                )}
              </div>
              <p className="text-xs leading-5 text-muted-foreground">
                {ko
                  ? "독자에게는 ‘작성 중’과 ‘발행 대기’만 표시돼요. 상태를 바꿔도 발행 여부와 읽기 권한은 그대로예요."
                  : "Readers only see Draft and Ready labels. Changing this status leaves publication and access unchanged."}
              </p>
            </fieldset>
            <section
              aria-label={t("preview")}
              className="flex items-start gap-3 py-5 max-[420px]:flex-col sm:gap-5"
            >
              <div className="w-[34%] max-w-52 shrink-0 max-[420px]:w-full">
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
                        setThumbnailUrl(
                          e.target.checked
                            ? null
                            : selectedKey
                              ? candidates.get(selectedKey)
                              : undefined,
                        );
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
              <div className="min-w-0 flex-1 break-words max-[420px]:w-full">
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
                  className="mt-2 w-full resize-y rounded-md border bg-background p-2 text-base leading-5 sm:text-sm"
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
                  placeholder={processingImages ? t("processing") : t("noDesc")}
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
            {!restoring && user?.role === "host" && (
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
            className="min-w-0 rounded-2xl focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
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
      <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
        {missing.length > 0 && (
          <p
            role="status"
            className="mr-auto max-h-[18dvh] w-full overflow-y-auto text-sm text-red-700 dark:text-red-400 sm:w-auto sm:flex-1"
          >
            {missing.join(" · ")}
          </p>
        )}
        <DialogClose asChild>
          <Button
            type="button"
            variant="ghost"
            className="h-10"
            disabled={saving}
          >
            {t("backToEdit")}
          </Button>
        </DialogClose>
        <Button
          type="button"
          className="h-10 min-w-28"
          disabled={isActionLoading || missing.length > 0}
          onClick={() => handlePublish()}
          isLoading={isActionLoading}
          loadingText={processingImages ? t("processing") : t("saving")}
        >
          {queryId ? t("saveChanges") : t("submit")}
        </Button>
      </footer>
    </>
  );
}
