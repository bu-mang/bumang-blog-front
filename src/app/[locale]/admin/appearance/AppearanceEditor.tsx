"use client";

import { useId, useState } from "react";
import Image from "next/image";
import {
  Check,
  ChevronUp,
  Columns3,
  Layers,
  ListOrdered,
  PanelsTopLeft,
  RotateCcw,
  Tag,
} from "lucide-react";

import { getThumbnailByGroup } from "@/utils/getThumnailByGroup";
import CardBadge from "@/components/pages/blog/(list)/blogItem/CardBadge";
import { useSeriesMotion } from "@/components/pages/blog/(list)/useSeriesMotion";
import {
  badgePositions,
  type BadgePosition,
  type CardAppearance,
} from "@/constants/appearance";
import { cn } from "@/utils/cn";
import { saveCardAppearance } from "./actions";

const positions: Record<BadgePosition, string> = {
  TOP_LEFT: "왼쪽 위",
  TOP_CENTER: "가운데 위",
  TOP_RIGHT: "오른쪽 위",
  BOTTOM_LEFT: "왼쪽 아래",
  BOTTOM_CENTER: "가운데 아래",
  BOTTOM_RIGHT: "오른쪽 아래",
};

const styles = [
  ["COMBINED", Tag, "통합 배지"],
  ["NOTCH", PanelsTopLeft, "곡선 노치"],
] as const;

const layouts = [
  ["inline", Columns3, "전체 너비", "회차별 글 카드를 목록 너비로 펼칩니다."],
  [
    "accordion",
    ListOrdered,
    "아코디언",
    "대표 글 아래에 회차 제목만 펼칩니다.",
  ],
] as const;

const samples = [
  { bodyLevel: "host", draftStatus: "DRAFT", label: "Host · 작성 중" },
  { bodyLevel: "member", draftStatus: "READY", label: "Member · 발행 대기" },
  { bodyLevel: "guest", draftStatus: null, label: "Guest" },
  { bodyLevel: "public", draftStatus: "DRAFT", label: "작성 중" },
  { bodyLevel: "public", draftStatus: null, label: "표시 없음" },
] as const;

const episodes = [
  ["database", "읽기 권한 설계"],
  ["backend", "API 변경"],
  ["devops", "배포 순서"],
];

function SeriesPreview({ layout }: { layout: CardAppearance["seriesLayout"] }) {
  const inline = layout === "inline";
  const id = useId();
  // 미리보기 칸은 너비가 고정이라 주변 카드는 재배치하지 않는다.
  const { card, panel, open, visible, toggleOpen } = useSeriesMotion(
    false,
    true,
  );
  return (
    <section
      ref={card}
      className={cn(
        "mt-5 rounded-lg",
        inline ? "border bg-secondary/30" : "bg-secondary/60",
      )}
    >
      <button
        type="button"
        aria-controls={id}
        aria-expanded={open}
        onClick={toggleOpen}
        className="flex w-full items-center gap-1.5 rounded-lg p-3 text-xs font-medium transition-colors hover:bg-secondary"
      >
        <Layers size={14} aria-hidden />
        블로그 권한 개편기
        <ChevronUp
          className={cn(
            "ml-auto transition-transform duration-300 ease-in-out motion-reduce:transition-none",
            !open && "rotate-180",
          )}
          size={14}
          aria-hidden
        />
      </button>
      <div
        ref={panel}
        id={id}
        hidden={!visible}
        aria-hidden={!open}
        className="px-3 pb-3"
      >
        <ol
          data-series-accordion={!inline ? "" : undefined}
          className={cn("grid gap-2", inline && "grid-cols-3")}
        >
          {episodes.map(([slug, title], index) => (
            <li key={slug} className="min-w-0 text-xs">
              {inline ? (
                <Image
                  src={getThumbnailByGroup(slug, "blogItem")}
                  alt=""
                  sizes="90px"
                  className="mb-1.5 aspect-video h-auto w-full rounded object-cover"
                />
              ) : (
                <span className="mr-2 tabular-nums text-muted-foreground">
                  {index + 1}
                </span>
              )}
              {title}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default function AppearanceEditor({
  initial,
}: {
  initial: CardAppearance;
}) {
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(initial);
  const [sample, setSample] = useState(0);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const { badgeStyle, badgePosition, seriesLayout } = value;
  const dirty =
    badgeStyle !== saved.badgeStyle ||
    badgePosition !== saved.badgePosition ||
    seriesLayout !== saved.seriesLayout;

  function change(next: CardAppearance) {
    setValue(next);
    setMessage("");
  }

  async function save() {
    if (!dirty || pending) return;
    setPending(true);
    setMessage("");
    try {
      const result = await saveCardAppearance(value);
      if (!result) throw new Error();
      setSaved(result);
      setValue(result);
      setMessage("블로그에 적용했어요.");
    } catch {
      setMessage("저장을 확인하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border">
      <div className="grid min-[1140px]:grid-cols-[1.15fr_1fr]">
        <div className="flex min-w-0 flex-col gap-7 p-4 sm:p-7">
          <fieldset className="min-w-0 border-b pb-7" disabled={pending}>
            <legend className="mb-3 text-sm font-semibold">
              시리즈 펼침 방식
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {layouts.map(([layout, Icon, title, description]) => (
                <label key={layout} className="flex">
                  <input
                    type="radio"
                    name="seriesLayout"
                    value={layout}
                    checked={seriesLayout === layout}
                    onChange={() => change({ ...value, seriesLayout: layout })}
                    className="peer sr-only"
                  />
                  <span className="flex w-full cursor-pointer flex-col gap-2 rounded-xl border p-3 transition-colors hover:bg-muted/50 peer-checked:border-foreground peer-checked:bg-muted/60 peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 sm:p-4">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <Icon size={17} aria-hidden />
                      {title}
                      {seriesLayout === layout && (
                        <Check
                          size={15}
                          aria-hidden
                          className="ml-auto hidden sm:block"
                        />
                      )}
                    </span>
                    <span className="break-keep text-xs leading-5 text-muted-foreground">
                      {description}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset disabled={pending}>
            <legend className="mb-3 font-semibold">글 카드 배지</legend>
            <div className="grid grid-cols-2 gap-2">
              {styles.map(([style, Icon, title]) => (
                <label key={style}>
                  <input
                    type="radio"
                    name="style"
                    checked={style === badgeStyle}
                    onChange={() => change({ ...value, badgeStyle: style })}
                    className="peer sr-only"
                  />
                  <span className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-border py-3 text-sm font-semibold hover:bg-muted peer-checked:border-foreground peer-checked:bg-foreground peer-checked:text-background peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2">
                    <Icon aria-hidden size={16} />
                    {title}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {badgeStyle === "NOTCH" ? (
            <fieldset disabled={pending}>
              <legend className="mb-3 font-semibold">노치 위치</legend>
              <div className="grid grid-cols-3 gap-2">
                {badgePositions.map((position) => (
                  <label key={position}>
                    <input
                      type="radio"
                      name="position"
                      className="peer sr-only"
                      checked={position === badgePosition}
                      onChange={() =>
                        change({ ...value, badgePosition: position })
                      }
                    />
                    <span className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-border py-3 text-xs text-muted-foreground hover:bg-muted peer-checked:border-foreground peer-checked:bg-muted peer-checked:font-semibold peer-checked:text-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                      <span
                        aria-hidden
                        className="relative h-6 w-10 rounded bg-current"
                      >
                        <span
                          className={cn(
                            "absolute h-2 w-4 bg-background",
                            position.startsWith("TOP")
                              ? "top-0 rounded-b"
                              : "bottom-0 rounded-t",
                            position.endsWith("LEFT")
                              ? "left-0"
                              : position.endsWith("RIGHT")
                                ? "right-0"
                                : "left-3",
                          )}
                        />
                      </span>
                      {positions[position]}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <p className="text-sm leading-6 text-muted-foreground">
              썸네일 왼쪽 위에 배지를 띄워요. 열람 권한과 집필 상태가 함께 있을
              때만 구분선이 보여요.
            </p>
          )}
        </div>

        <div className="min-w-0 border-t p-4 sm:p-7 min-[1140px]:border-l min-[1140px]:border-t-0">
          <div className="mb-5 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">미리보기</h2>
            <select
              aria-label="미리보기 예시"
              value={sample}
              onChange={(e) => setSample(Number(e.target.value))}
              className="rounded-md border border-border bg-background px-2 py-1 text-xs"
            >
              {samples.map(({ label }, index) => (
                <option key={label} value={index}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div
            className="mx-auto max-w-[300px]"
            data-badge-style={badgeStyle}
            data-badge-position={badgePosition}
          >
            <div className="relative aspect-video overflow-hidden">
              <Image
                src={getThumbnailByGroup("devops", "blogItem")}
                alt=""
                fill
                sizes="300px"
                className="rounded-xl object-cover"
              />
              <CardBadge
                bodyLevel={samples[sample].bodyLevel}
                draftStatus={samples[sample].draftStatus}
              />
            </div>
            <p className="mt-3 break-keep font-bold leading-6">
              블로그 DB에서 권한 컬럼을 지우기 전에 자동 배포를 멈췄다
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              DevOps　·　Bumang
            </p>
            <SeriesPreview key={seriesLayout} layout={seriesLayout} />
          </div>
        </div>
      </div>
      <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-border px-4 py-4 sm:px-7">
        <p
          role="status"
          className="mr-auto w-full text-xs text-muted-foreground empty:hidden sm:w-auto"
        >
          {message || (dirty ? "아직 저장하지 않은 변경이 있어요." : "")}
        </p>
        <button
          type="button"
          disabled={!dirty || pending}
          onClick={() => change(saved)}
          className="inline-flex items-center gap-1.5 px-2 py-2 text-sm disabled:opacity-40"
        >
          <RotateCcw size={14} /> 되돌리기
        </button>
        <button
          type="button"
          disabled={!dirty || pending}
          onClick={save}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-45"
        >
          <Check size={16} />
          {pending ? "저장 중…" : "변경 저장"}
        </button>
      </footer>
    </section>
  );
}
