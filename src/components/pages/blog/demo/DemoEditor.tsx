"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FilePanel,
  FilePanelController,
  UploadTab,
  type FilePanelProps,
} from "@blocknote/react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { usePageLeavePrevent } from "@/hooks/usePageLeavePrevent";
import { visibilityPreset } from "@/utils/postVisibility";
import { EditorSurface, useEditorCore } from "../edit/EditorCore";
import { demoData, demoImages } from "./demoData";
import { DemoPanel } from "./DemoPanel";

function LocalFilePanel({ blockId }: FilePanelProps) {
  const t = useTranslations("blogEdit.demo");
  const [, setLoading] = useState(false);
  return (
    <FilePanel
      blockId={blockId}
      tabs={[
        {
          name: t("image"),
          tabPanel: <UploadTab blockId={blockId} setLoading={setLoading} />,
        },
      ]}
    />
  );
}

// BlockNote는 생성 시 window를 읽으므로 SSR과 첫 렌더에서는 만들지 않는다.
export default function DemoEditor() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? (
    <DemoSession />
  ) : (
    <main aria-busy="true" className="min-h-screen bg-background" />
  );
}

function DemoSession() {
  const t = useTranslations("blogEdit.demo");
  const ko = useLocale() === "ko";
  const data = useMemo(() => demoData(ko), [ko]);
  const [images] = useState(demoImages);
  const [changed, setChanged] = useState(false);
  const [excerpt, setExcerpt] = useState<string>();
  const core = useEditorCore({
    groupLists: data.groupLists,
    tagLists: data.tagLists,
    postAccess: visibilityPreset("public"),
    async uploadFile(file) {
      const url = images.add(file);
      if (!url) {
        toast.error(t("invalidImage"));
        throw new Error("Unsupported image");
      }
      return url;
    },
    async resolveFileUrl(url) {
      return images.owns(url) ? url : "data:,";
    },
  });

  const { title, selectedGroup, selectedTags, blockAudienceMap, postAccess } =
    core.state;
  const dirty =
    changed ||
    !!title ||
    !!selectedGroup ||
    !!selectedTags.length ||
    excerpt !== undefined ||
    !!Object.keys(blockAudienceMap).length ||
    Object.values(postAccess).some((level) => level !== "public");
  const shouldWarn = useCallback(() => dirty, [dirty]);
  usePageLeavePrevent({
    enabled: true,
    shouldWarn,
    desc: t("leave"),
  });

  useEffect(() => {
    // 브라우저 뒤로/앞으로 캐시가 남아도 이전 체험 원고를 다시 열지 않는다.
    function onShow(e: PageTransitionEvent) {
      if (e.persisted) window.location.reload();
    }
    window.addEventListener("pageshow", onShow);
    return () => {
      window.removeEventListener("pageshow", onShow);
      images.clear();
    };
  }, [images]);

  return (
    <EditorSurface
      core={core}
      audience={data.audience}
      controls={
        <DemoPanel
          core={core}
          images={images}
          excerpt={excerpt}
          onExcerpt={setExcerpt}
        />
      }
      onChange={() => setChanged(true)}
      filePanel={<FilePanelController filePanel={LocalFilePanel} />}
    >
      <aside className="mx-2 mb-4 space-y-1 rounded-xl border bg-muted px-4 py-3 text-sm leading-6 text-on-muted">
        <h1 className="font-semibold text-primary">{t("open")}</h1>
        <p>{t("notice")}</p>
        <p className="text-xs leading-5">{t("examples")}</p>
      </aside>
    </EditorSurface>
  );
}
