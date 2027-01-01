"use client";

import { useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Dialog, Tabs } from "radix-ui";
import {
  AlertCircle,
  BookmarkPlus,
  CloudOff,
  FolderOpen,
  Send,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBlogEditorContext } from "@/contexts/BlogEditorContext";
import { cn } from "@/utils/cn";
import DraftController, { Checkpoints, savedLabel } from "./draftController";
import { PublishSettings } from "./publishDrawer";

const sections = ["drafts", "checkpoints", "publish"] as const;
type Section = (typeof sections)[number];

export function EditorPanel() {
  const ko = useLocale() === "ko";
  const t = useTranslations("blogEdit.publish");
  const { serverDrafts: drafts, title } = useBlogEditorContext();
  const [tab, setTab] = useState<Section | null>(null);
  const [visited, setVisited] = useState<Section[]>([]);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const currentTab = useRef<HTMLButtonElement>(null);
  const id = useId();
  const labels = {
    drafts: ko ? "내 원고" : "My drafts",
    checkpoints: ko ? "체크포인트" : "Checkpoints",
    publish: ko ? "발행 설정" : "Publishing",
  };
  const publish = drafts.postId ? t("button.update") : t("button.publish");
  const save = savedLabel(drafts.saveStatus, ko);
  const problem = ["conflict", "error", "localError"].includes(
    drafts.saveStatus,
  );
  const DraftIcon = problem
    ? AlertCircle
    : drafts.saveStatus === "offline"
      ? CloudOff
      : FolderOpen;

  function entry(section: Section) {
    return {
      "aria-haspopup": "dialog" as const,
      "aria-expanded": tab === section,
      "aria-controls": tab ? id : undefined,
      onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
        trigger.current = event.currentTarget;
        setVisited([section]);
        setTab(section);
      },
    };
  }

  return (
    <Dialog.Root
      open={tab !== null}
      onOpenChange={(open) => {
        if (!open && !drafts.busy) setTab(null);
      }}
    >
      <Button
        type="button"
        variant="ghost"
        title={labels.drafts + " · " + save}
        className="h-10 gap-1.5 px-2"
        {...entry("drafts")}
      >
        <DraftIcon
          aria-hidden
          className={cn(problem && "text-red-700 dark:text-red-400")}
        />
        {labels.drafts}
        <span
          role="status"
          className={cn(
            "text-xs text-muted-foreground max-2xl:sr-only",
            problem && "text-red-700 dark:text-red-400",
          )}
        >
          {save}
        </span>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-10 shrink-0 sm:max-lg:w-auto sm:max-lg:px-2 2xl:w-auto 2xl:px-2"
        aria-label={labels.checkpoints}
        title={labels.checkpoints}
        {...entry("checkpoints")}
      >
        <BookmarkPlus aria-hidden />
        <span className="hidden sm:max-lg:inline 2xl:inline">
          {labels.checkpoints}
        </span>
      </Button>
      <Button
        type="button"
        className="ml-1 h-9 px-3 sm:ml-3"
        {...entry("publish")}
      >
        <Send aria-hidden className="max-[359px]:hidden" />
        {publish}
      </Button>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35 motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0" />
        <Dialog.Content
          id={id}
          className="fixed inset-y-0 right-0 z-50 flex h-dvh w-full min-w-0 flex-col border-l bg-background pt-[env(safe-area-inset-top)] text-foreground shadow-2xl outline-none motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:slide-in-from-right sm:max-w-[min(46rem,92vw)]"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            currentTab.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus();
          }}
        >
          <header className="flex shrink-0 items-center justify-between gap-3 px-4 pb-1 pt-3 sm:px-6 sm:pt-5">
            <Dialog.Title className="min-w-0 truncate text-base font-semibold sm:text-lg">
              {title.trim() || (ko ? "제목 없는 원고" : "Untitled draft")}
            </Dialog.Title>
            <Dialog.Description className="sr-only">
              {ko
                ? "원고와 체크포인트를 관리하고 발행할 내용을 확인합니다."
                : "Manage drafts, save checkpoints and review publishing settings."}
            </Dialog.Description>
            <Dialog.Close asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="-mr-1 shrink-0"
                disabled={drafts.busy}
                aria-label={ko ? "닫기" : "Close"}
              >
                <X aria-hidden />
              </Button>
            </Dialog.Close>
          </header>
          <Tabs.Root
            className="flex min-h-0 flex-1 flex-col"
            value={tab ?? "drafts"}
            onValueChange={(next) => {
              const section = next as Section;
              if (!visited.includes(section)) setVisited([...visited, section]);
              setTab(section);
            }}
          >
            <Tabs.List
              aria-label={ko ? "원고 메뉴" : "Draft tools"}
              className="flex shrink-0 gap-1 border-b px-2 sm:gap-4 sm:px-6"
            >
              {sections.map((section) => (
                <Tabs.Trigger
                  type="button"
                  key={section}
                  value={section}
                  disabled={drafts.busy}
                  ref={tab === section ? currentTab : undefined}
                  className="relative -mb-px min-h-11 flex-1 whitespace-nowrap border-b-2 border-transparent px-1 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-offset-[-4px] data-[state=active]:border-foreground data-[state=active]:font-semibold data-[state=active]:text-foreground sm:flex-none sm:px-3 sm:text-sm"
                >
                  {labels[section]}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
            {/* 처음 연 탭만 마운트하고, 전환할 때 입력과 스크롤 위치를 유지한다. */}
            {sections.map((section) => (
              <Tabs.Content
                key={section}
                value={section}
                forceMount
                hidden={tab !== section}
                data-lenis-prevent=""
                className={cn(
                  "min-h-0 flex-1 overscroll-contain focus-visible:outline-offset-[-3px] data-[state=inactive]:hidden",
                  section === "publish"
                    ? "flex flex-col"
                    : "overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]",
                )}
              >
                {visited.includes(section) &&
                  (section === "drafts" ? (
                    <DraftController />
                  ) : section === "checkpoints" ? (
                    <Checkpoints />
                  ) : (
                    <PublishSettings />
                  ))}
              </Tabs.Content>
            ))}
          </Tabs.Root>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
