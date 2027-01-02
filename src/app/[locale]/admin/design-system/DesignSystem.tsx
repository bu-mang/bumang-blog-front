"use client";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Layers3,
  Palette,
  Type,
  Blocks,
  ScanSearch,
  Lightbulb,
} from "lucide-react";
import { cn } from "@/utils/cn";
import { typography } from "@/components/ui/typography";
import { Button } from "@/components/ui/button";
import { Tabs } from "radix-ui";
import {
  Filters,
  matches,
  Files,
  Section,
  type Inventory,
  type Modules,
} from "./shared";
import { hex } from "./color";
import ColorGuide from "./ColorGuide";
import TypeGuide from "./TypeGuide";
import ComponentGallery from "./ComponentGallery";
import Recommendations from "./Recommendations";

const sections = [
  ["overview", "개요", Layers3],
  ["components", "컴포넌트", Blocks],
  ["colors", "색상", Palette],
  ["type", "타이포그래피", Type],
  ["usage", "사용처", ScanSearch],
  ["proposals", "적용 기준", Lightbulb],
] as const;
const folders: Record<string, string> = {
  all: "전체",
  ui: "UI",
  common: "공통",
  pages: "페이지",
  layout: "레이아웃",
  editor: "편집기",
  other: "기타",
};
function ModuleList({ modules }: { modules: Modules }) {
  const [selection, select] = useState("all"),
    [query, search] = useState("");
  const rows = modules.filter((item) => {
    const folder = item.path.split("/")[0];
    return (
      (selection === "all" ||
        selection === (folder in folders ? folder : "other")) &&
      matches(query, item.path, ...item.files)
    );
  });
  return (
    <Section
      title="컴포넌트 사용처"
      description="src/components의 TSX 모듈별로 직접 가져온 소스 파일 수를 셌습니다. 재수출은 원래 선언을 따라가며 동적 import는 제외합니다. 0건도 실제로 쓰일 수 있습니다."
    >
      <Filters
        {...{ selection, query }}
        options={folders}
        setSelection={select}
        setQuery={search}
        count={rows.length}
        placeholder="컴포넌트 이름, 폴더 또는 참조 위치"
      />
      <div className="divide-y">
        {rows.map((row) => (
          <div
            className="flex items-baseline justify-between gap-4 py-3"
            key={row.path}
          >
            <div className="min-w-0">
              <code className="break-all font-mono text-sm">{row.path}</code>
              <Files files={row.files} />
            </div>
            <span className="shrink-0 text-sm tabular-nums">
              {row.count}개 파일
            </span>
          </div>
        ))}
      </div>
    </Section>
  );
}

type Props = { inventory: Inventory; modules: Modules };
function Overview({
  inventory,
  modules,
  go,
}: Props & { go: (id: string) => void }) {
  const [mode, change] = useState<"light" | "dark">("light");
  const [selected, pick] = useState("primary");
  const tokens = Object.fromEntries(
    inventory.theme.map((t) => [t.name, hex(t[mode])]),
  );
  const chosen = inventory.theme.find((t) => t.name === selected)!;
  const direct = inventory.colors.filter(
    (c) => (c.kind === "palette" || c.kind === "literal") && c.count,
  );
  const [key, body] = [tokens.foreground, tokens.background];
  return (
    <div className="space-y-9">
      <Section
        title="테마 미리보기"
        description="라이트와 다크를 전환하고 색상 견본을 눌러 역할별 값을 비교하세요."
      >
        <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
          <div
            className="flex min-w-0 flex-col justify-between gap-6 rounded-2xl border p-5 sm:p-7"
            style={{
              backgroundColor: body,
              color: key,
              borderColor: tokens.border,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">Bumang Route53</span>
              <div
                className="inline-flex rounded-lg p-1 text-xs"
                role="group"
                aria-label="테마 예시"
                style={{ backgroundColor: tokens.muted }}
              >
                {(["light", "dark"] as const).map((value) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={mode === value}
                    onClick={() => change(value)}
                    className="rounded-md px-3 py-2 font-semibold"
                    style={{
                      backgroundColor: mode === value ? body : "transparent",
                    }}
                  >
                    {value === "light" ? "라이트" : "다크"}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 flex flex-wrap gap-2">
                {["secondary", "accent"].map((item, i) => (
                  <span
                    key={item}
                    className="rounded-md px-2 py-1 text-xs font-semibold"
                    style={{
                      backgroundColor: tokens[item],
                      color: tokens[item + "-foreground"],
                    }}
                  >
                    {i ? "디자인" : "Frontend"}
                  </span>
                ))}
              </div>
              <div className={typography.adminTitle}>
                버튼의 여백을 정하는 기준
              </div>
              <div
                className="mt-2 text-sm leading-6"
                style={{ color: tokens["text-secondary"] }}
              >
                글자의 획부터 버튼의 가장자리까지 재봤다.
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                className={typography.postMeta}
                style={{ color: tokens["post-meta"] }}
              >
                2027. 01. 02.　·　조회 128회
              </div>
              <Button
                type="button"
                size="sm"
                style={{
                  backgroundColor: tokens.primary,
                  color: tokens["primary-foreground"],
                }}
                onClick={() => go("components")}
              >
                컴포넌트 보기 <ArrowUpRight aria-hidden />
              </Button>
            </div>
          </div>
          <div className="min-w-0 rounded-2xl border p-5 sm:p-7">
            <div className="mb-4 flex items-center justify-between">
              <b className="text-sm">시맨틱 토큰 {inventory.theme.length}개</b>
              <button
                type="button"
                onClick={() => go("colors")}
                className="text-xs underline underline-offset-4"
              >
                전체 색상
              </button>
            </div>
            <div
              className="grid grid-cols-6 gap-2 sm:grid-cols-10 xl:grid-cols-8"
              role="group"
              aria-label="테마 색상 견본"
            >
              {inventory.theme.map((t) => (
                <button
                  type="button"
                  key={t.name}
                  className={cn(
                    "h-8 rounded-md border border-foreground/15 focus-visible:outline-2",
                    selected === t.name &&
                      "ring-2 ring-foreground ring-offset-2 ring-offset-background",
                  )}
                  aria-label={"색상 " + t.name}
                  aria-pressed={selected === t.name}
                  title={t.name}
                  style={{ backgroundColor: tokens[t.name] }}
                  onClick={() => pick(t.name)}
                />
              ))}
            </div>
            <div
              className="mt-4 flex flex-wrap items-center justify-between gap-1 text-sm"
              aria-live="polite"
            >
              <code className="font-mono">--{selected}</code>
              <span className="font-mono">{hex(chosen[mode])}</span>
            </div>
          </div>
        </div>
      </Section>
      <Section
        title="코드 사용 현황"
        description={
          <>
            관리자 디자인 시스템을 제외한 src 안의 TS·TSX·CSS {inventory.files}
            개 파일을 분석했습니다. 항목마다 참조 예시를 최대 3개까지 볼 수
            있습니다.
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            [
              "usage",
              "컴포넌트 모듈",
              modules.length,
              "공통 UI와 페이지별 사용처",
            ],
            [
              "colors",
              "시맨틱 색상",
              inventory.theme.length,
              "원색 " +
                inventory.primitives.length +
                "개 · 직접 지정 " +
                direct.length +
                "종",
            ],
            [
              "type",
              "타이포그래피",
              inventory.type.length,
              "크기·굵기·줄 높이·자간·서체",
            ],
          ].map(([id, label, count, hint]) => (
            <button
              type="button"
              key={id}
              className="rounded-xl border p-5 text-left transition-colors hover:bg-muted/50"
              onClick={() => go(String(id))}
            >
              <span className="flex items-center justify-between text-sm font-medium">
                {label}
                <ArrowUpRight size={15} aria-hidden />
              </span>
              <strong className="my-2 block text-3xl tabular-nums tracking-tight">
                {count}
              </strong>
              <span className="text-xs text-tertiary">{hint}</span>
            </button>
          ))}
        </div>
        <details className="text-sm leading-6">
          <summary className="cursor-pointer font-medium">
            집계 범위와 갱신 방법
          </summary>
          <p className="mt-2 text-tertiary">
            선언과 정적 참조를 집계합니다. 동일한 색도 이름이나 표기 방식이
            다르면 별도 항목입니다. 이미지·SVG 안의 색, 런타임 조합, 외부
            라이브러리 CSS, 저장된 원고별 서식은 집계에서 제외합니다. 빌드 전에
            자동 갱신하며 개발 중에는 npm run design:inventory로 갱신합니다.
          </p>
        </details>
      </Section>
    </div>
  );
}

export default function DesignSystem(props: Props) {
  const [active, setActive] = useState("overview");
  useEffect(() => {
    const sync = () => {
      const id = location.hash.slice(1);
      setActive(sections.some(([key]) => key === id) ? id : "overview");
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  function go(id: string) {
    setActive(id);
    window.history.replaceState(window.history.state, "", "#" + id);
  }
  function jump(id: string) {
    go(id);
    const trigger = document.getElementById("guide-" + id);
    trigger?.focus({ preventScroll: true });
    trigger?.scrollIntoView({ block: "nearest" });
  }
  return (
    <Tabs.Root value={active} onValueChange={go} className="mt-6 min-w-0">
      <Tabs.List
        aria-label="디자인 시스템 메뉴"
        className="mb-7 flex flex-wrap gap-x-4 border-b sm:gap-x-6"
      >
        {sections.map(([id, name, Icon]) => (
          <Tabs.Trigger
            value={id}
            key={id}
            id={"guide-" + id}
            className="-mb-px inline-flex min-h-11 items-center gap-1.5 border-b-2 border-transparent py-3 text-sm font-medium text-tertiary hover:text-primary focus-visible:outline-2 data-[state=active]:border-foreground data-[state=active]:font-semibold data-[state=active]:text-primary"
          >
            <Icon aria-hidden className="hidden size-4 xl:block" />
            {name}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {sections.map(([id, title]) => (
        <Tabs.Content
          key={id}
          value={id}
          aria-labelledby={"guide-" + id}
          className="min-w-0"
        >
          {id === "overview" ? (
            <Overview {...props} go={jump} />
          ) : id === "components" ? (
            <>
              <h2 className="sr-only">{title}</h2>
              <ComponentGallery />
            </>
          ) : id === "colors" ? (
            <ColorGuide inventory={props.inventory} />
          ) : id === "type" ? (
            <TypeGuide inventory={props.inventory} />
          ) : id === "usage" ? (
            <ModuleList modules={props.modules} />
          ) : (
            <Recommendations inventory={props.inventory} />
          )}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
