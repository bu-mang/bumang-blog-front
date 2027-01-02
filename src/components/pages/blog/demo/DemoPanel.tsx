"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ClipboardCopy, Eye, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/button";
import {
  hasRestrictions,
  previewImages,
  safePreview,
} from "@/utils/postRevisions";
import type { EditorCore } from "../edit/EditorCore";
import { PostVisibilityField } from "../edit/blogEditToolBar/PostVisibilityField";
import { ReaderPreview } from "../edit/blogEditToolBar/ReaderPreview";
import type { demoImages } from "./demoData";

interface DemoPanelProps {
  core: EditorCore;
  images: ReturnType<typeof demoImages>;
  excerpt?: string;
  onExcerpt: (value: string | undefined) => void;
}

export function DemoPanel(props: DemoPanelProps) {
  const t = useTranslations("blogEdit.demo");
  const [fallback, setFallback] = useState("");
  async function copy() {
    const { title, editor } = props.core.state;
    // 원본 글자만 복사한다. 이미지 파일명, 임시 URL, 마스킹 그룹 ID는 제외한다.
    const { doc } = editor.prosemirrorState;
    const body = doc.textBetween(0, doc.content.size, "\n", "\n");
    const text = [title.trim(), body.trim()].filter(Boolean).join("\n\n");
    if (!text) return toast.info(t("empty"));
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("copied"));
    } catch {
      setFallback(text);
    }
  }
  return (
    <>
      <Button type="button" variant="ghost" className="px-2" onClick={copy}>
        <ClipboardCopy aria-hidden />
        {t("copy")}
      </Button>
      <Dialog.Root open={!!fallback} onOpenChange={() => setFallback("")}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim/35" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 space-y-3 rounded-xl border bg-background p-5">
            <Dialog.Title className="font-semibold">{t("copy")}</Dialog.Title>
            <Dialog.Description className="text-sm text-tertiary">
              {t("manualCopy")}
            </Dialog.Description>
            <textarea
              aria-label={t("copy")}
              readOnly
              value={fallback}
              onFocus={(event) => event.target.select()}
              className="h-[40dvh] w-full rounded-md border bg-background p-2"
            />
            <Dialog.Close asChild>
              <Button>{t("close")}</Button>
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Dialog.Root>
        <Dialog.Trigger asChild>
          <Button type="button" className="ml-1 px-3">
            <Eye aria-hidden />
            {t("preview")}
          </Button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim/35" />
          <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex h-dvh w-full min-w-0 flex-col border-l bg-background pt-[env(safe-area-inset-top)] text-primary shadow-2xl outline-none motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:slide-in-from-right sm:max-w-[min(46rem,92vw)]">
            <div className="flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
              <Dialog.Title className="font-semibold">
                {t("settings")}
              </Dialog.Title>
              <Dialog.Description className="sr-only">
                {t("notice")}
              </Dialog.Description>
              <Dialog.Close asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("close")}
                >
                  <X aria-hidden />
                </Button>
              </Dialog.Close>
            </div>
            <DemoPreview {...props} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

// 열 때마다 메모리의 현재 문서만 읽는다. 미리보기 추출 기준은 발행 화면과 같다.
function DemoPreview({ core, images, excerpt, onExcerpt }: DemoPanelProps) {
  const t = useTranslations("blogEdit.demo");
  const reader = useRef<HTMLElement>(null);
  const { postAccess, editor, blockAudienceMap } = core.state;
  const blocks = editor.document;
  const text = safePreview(blocks, blockAudienceMap);
  const thumbnail = previewImages(
    blocks,
    blockAudienceMap,
    undefined,
    (url) => url,
  ).images.find(images.owns);
  return (
    <div
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8 sm:px-6"
      data-lenis-prevent=""
    >
      <label className="block space-y-2 border-b py-5">
        <span className="text-sm font-semibold">{t("excerpt")}</span>
        <textarea
          value={excerpt ?? text}
          maxLength={200}
          onChange={(e) => onExcerpt(e.target.value)}
          className="block min-h-20 w-full resize-y rounded-lg border bg-background p-3 text-sm"
        />
      </label>
      <PostVisibilityField
        value={postAccess}
        disabled={false}
        onChange={core.actions.setPostAccess}
        showReader={() => {
          reader.current?.focus({ preventScroll: true });
          reader.current?.scrollIntoView({ block: "start" });
        }}
      />
      <section
        ref={reader}
        tabIndex={-1}
        aria-label={t("preview")}
        className="rounded-2xl focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ReaderPreview
          post={core.state}
          thumbnailUrl={thumbnail}
          previewText={excerpt ?? text}
          bodySample={text}
          restricted={hasRestrictions(blocks, blockAudienceMap)}
          processing={false}
        />
      </section>
    </div>
  );
}
