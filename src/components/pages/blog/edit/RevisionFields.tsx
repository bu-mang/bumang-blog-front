"use client";

import { useLocale } from "next-intl";
import { useBlogEditorContext } from "@/contexts/BlogEditorContext";
import { useEditStore } from "@/store/edit";
import { type EditSource } from "@/utils/postRevisions";

const sources = {
  unknown: ["미지정", "Unspecified"],
  manual: ["직접 작성", "Written by me"],
  ai_assisted: ["AI와 함께 작성", "AI-assisted"],
  ai_generated: ["AI 생성", "AI-generated"],
};

export function sourceLabel(source: EditSource, ko: boolean) {
  return sources[source][ko ? 0 : 1];
}

type Props = {
  saving: boolean;
  reviewed: boolean;
  onReview: (value: boolean) => void;
};

export function RevisionFields({ saving, reviewed, onReview }: Props) {
  const ko = useLocale() === "ko";
  const { revision, setRevision } = useBlogEditorContext();
  const edition = useEditStore((s) => s.editDraft?.currentEdition) ?? 1;
  const next = edition + 1;
  const field =
    "mt-1.5 block w-full rounded-md border bg-background px-3 py-2 text-sm";
  return (
    <fieldset className="min-w-0 space-y-4 py-5 text-sm" disabled={saving}>
      {revision.postId && (
        <label className="block font-medium">
          {ko ? "발행 방식" : "Publication"}
          <select
            className={field}
            value={revision.newEdition ? "new" : "current"}
            onChange={(e) =>
              setRevision({ ...revision, newEdition: e.target.value === "new" })
            }
          >
            <option value="current">
              {ko ? edition + "판 수정" : "Update edition " + edition}
            </option>
            <option value="new">
              {ko ? next + "판으로 개정" : "Publish edition " + next}
            </option>
          </select>
        </label>
      )}
      <label className="block">
        {ko ? "변경 메모" : "Change note"}{" "}
        {revision.newEdition
          ? ko
            ? "(필수)"
            : "(required)"
          : ko
            ? "(선택)"
            : "(optional)"}
        <input
          type="text"
          required={!!revision.newEdition}
          maxLength={500}
          className={field}
          placeholder={
            ko
              ? "예) 장애 원인과 재시도 조건 보완"
              : "e.g. Expanded the retry conditions"
          }
          value={revision.changeNote ?? ""}
          onChange={(e) =>
            setRevision({ ...revision, changeNote: e.target.value })
          }
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          {ko ? "작성 방식" : "Writing method"}
          <select
            className={field}
            value={revision.editSource ?? "unknown"}
            onChange={(e) =>
              setRevision({
                ...revision,
                editSource: e.target.value as EditSource,
              })
            }
          >
            {(Object.keys(sources) as EditSource[]).map((source) => (
              <option key={source} value={source}>
                {sourceLabel(source, ko)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {ko ? "참여 에이전트 (쉼표로 구분)" : "Agents (comma-separated)"}
          <input
            type="text"
            maxLength={520}
            placeholder="Hemingway, Perkins"
            value={revision.agentNames ?? ""}
            className={field}
            onChange={(e) =>
              setRevision({ ...revision, agentNames: e.target.value })
            }
          />
        </label>
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        {ko
          ? "메모와 작성 정보는 새 수정 이력이 생길 때만 기록되며 작성자만 볼 수 있어요. 원고 전체를 직접 쓴 경우에만 ‘직접 작성’을 선택하세요."
          : "Only new revisions store private notes and authorship. Choose “Written by me” only if you wrote the entire text."}
      </p>
      {revision.restoredFromId && (
        <label className="flex items-start gap-2 rounded-lg border p-3 leading-6">
          <input
            type="checkbox"
            className="mt-1.5"
            checked={reviewed}
            onChange={(e) => onReview(e.target.checked)}
          />
          <span>
            {ko
              ? "r" +
                revision.restoredFromNo +
                " 원고를 현재 글의 공개 설정으로 발행합니다. 블록과 문장별 권한, 미리보기, 썸네일을 확인했어요."
              : "I checked the block and inline restrictions, preview and thumbnail before publishing r" +
                revision.restoredFromNo +
                " under the current access settings."}
          </span>
        </label>
      )}
    </fieldset>
  );
}
