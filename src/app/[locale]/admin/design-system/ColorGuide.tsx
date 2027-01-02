import { useState } from "react";
import { textRoles } from "@/components/ui/textRoles";
import { contrast, hex } from "./color";
import {
  CopyValue,
  Filters,
  Files,
  matches,
  Section,
  type Inventory,
  type Theme,
} from "./shared";

const labels: Record<string, string> = {
  foreground: "제목과 본문",
  "text-secondary": "미리보기와 인용문",
  "muted-foreground": "기본 배경의 날짜와 조회수",
  "on-muted": "옅은 배경 위의 설명",
  disabled: "비활성 조작 요소",
  "text-destructive": "오류와 위험 행동 문구",
  "post-meta": "썸네일 정보와 회차 번호",
  background: "페이지 배경",
  card: "카드 배경",
  "card-foreground": "카드 글자",
  popover: "팝오버와 알림 배경",
  "popover-foreground": "팝오버와 알림 글자",
  primary: "주요 버튼 배경",
  "primary-foreground": "주요 버튼 글자",
  secondary: "보조 버튼 배경",
  "secondary-foreground": "보조 버튼 글자",
  muted: "옅은 배경",
  accent: "강조 배경",
  "accent-foreground": "강조 글자",
  destructive: "삭제 버튼 배경",
  "destructive-foreground": "삭제 버튼 글자",
  border: "구분선과 테두리",
  input: "입력 테두리",
  ring: "포커스 링",
  success: "성공 또는 선택 배경",
  "success-foreground": "성공 또는 선택 문구",
  "success-border": "선택 테두리와 성공 표시",
  warning: "주의와 변경 이력 배경",
  "warning-foreground": "주의와 변경 이력 문구",
  error: "오류 배경",
  "error-border": "오류 테두리",
  highlight: "편집기의 가림 처리 표시",
  ready: "발행 대기 배경",
  "ready-foreground": "발행 대기 문구",
  "draft-foreground": "작성 중 문구",
  scrim: "모달 뒤와 사진 위의 어두운 막",
  "on-scrim": "어두운 막 위의 글자와 아이콘",
  "on-scrim-muted": "어두운 막 위의 보조 정보",
  "badge-overlay": "사진 위 배지 배경",
  "badge-draft": "사진 위 작성 중 문구",
  "badge-ready": "사진 위 발행 대기 문구",
  wordmark: "헤더 로고",
  cursor: "사용자 지정 커서",
  "cursor-ring": "커서 외곽선",
  "grid-guide": "레이아웃 그리드 바탕",
  "grid-column": "레이아웃 그리드 열",
  "illustration-start": "손 일러스트 배경 시작색",
  "illustration-end": "손 일러스트 배경 끝색",
  "tag-foreground": "기술 태그 글자",
  "tag-interface": "화면 개발",
  "tag-styling": "스타일과 모션",
  "tag-state": "상태 관리",
  "tag-data": "데이터 저장",
  "tag-network": "외부 서비스 연동",
  "tag-tools": "도구와 인프라",
  "tag-server": "서버 개발",
  "tag-testing": "테스트",
};
const groups = {
  all: "시맨틱 전체",
  text: "글자",
  surface: "배경과 버튼",
  status: "상태와 배지",
  detail: "기타",
  primitive: "원색 팔레트",
  direct: "직접 지정",
  unused: "참조 없음",
};
const roleClass = new Map<string, string>(
  Object.entries(textRoles).map(([role, token]) => [token, "text-" + role]),
);

function family(name: string) {
  if (roleClass.has(name) || name === "post-meta") return "text";
  if (/^(success|warning|error|highlight|ready|draft|badge)(-|$)/.test(name))
    return "status";
  if (/^(wordmark|cursor|grid|illustration|tag|chart)(-|$)/.test(name))
    return "detail";
  return "surface";
}

function utility(name: string) {
  const role = roleClass.get(name);
  if (role) return role;
  if (name === "ring") return "ring-ring";
  if (name === "illustration-start") return "from-illustration-start";
  if (name === "illustration-end") return "to-illustration-end";
  if (
    ["border", "input", "cursor-ring"].includes(name) ||
    name.endsWith("-border")
  )
    return "border-" + name;
  if (
    name.endsWith("-foreground") ||
    name.startsWith("on-scrim") ||
    ["post-meta", "wordmark", "badge-ready", "badge-draft"].includes(name)
  )
    return "text-" + name;
  return "bg-" + name;
}

function label(name: string) {
  return (
    labels[name] ?? (name.startsWith("chart-") ? "차트 " + name.slice(6) : name)
  );
}

const pairs = [
  [textRoles.primary, "background"],
  [textRoles.secondary, "background"],
  [textRoles.tertiary, "background"],
  [textRoles["on-muted"], "muted"],
  [textRoles.destructive, "background"],
  ["post-meta", "background"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["destructive-foreground", "destructive"],
  ["success-foreground", "success"],
  ["warning-foreground", "warning"],
  ["text-destructive", "error"],
  ["ready-foreground", "ready"],
  ["draft-foreground", "muted"],
];

export function ContrastTable({ theme }: { theme: Theme }) {
  const colors = new Map(theme.map((item) => [item.name, item]));
  return (
    <Section
      title="글자와 배경의 명도 대비"
      description={
        <>
          불투명한 두 색을 8비트 RGB로 환산합니다. 일반 텍스트의{" "}
          <a
            className="underline"
            href="https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html"
            target="_blank"
            rel="noreferrer"
          >
            WCAG AA 기준
          </a>{" "}
          4.5 대 1에 못 미치는 조합을 표시합니다. 실제 투명도·이미지·호버는 별도
          확인이 필요합니다.
        </>
      }
    >
      <div className="divide-y rounded-xl border text-sm">
        {pairs.map(([fg, bg]) => {
          const front = colors.get(fg),
            back = colors.get(bg);
          if (!front || !back) return null;
          return (
            <div
              key={fg + bg}
              className="grid gap-3 p-4 sm:grid-cols-[1.4fr_1fr_1fr] sm:items-center"
            >
              <div className="break-all font-mono text-xs">
                {utility(fg)} / {utility(bg)}
              </div>
              {(["light", "dark"] as const).map((mode) => {
                const ratio = contrast(front[mode], back[mode]);
                return (
                  <div
                    key={mode}
                    className="flex flex-wrap items-center gap-2 text-xs"
                  >
                    <span
                      className="inline-flex items-center justify-center rounded-md border px-3 py-2 text-sm"
                      style={{
                        color: front[mode],
                        backgroundColor: back[mode],
                      }}
                    >
                      {mode === "light" ? "라이트" : "다크"}
                    </span>
                    <b className="tabular-nums">{ratio.toFixed(2)}:1</b>
                    {ratio < 4.5 && (
                      <strong className="text-destructive">기준 미달</strong>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function Swatch({
  name,
  color,
  mode,
}: {
  name: string;
  color: string;
  mode?: string;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      <span
        aria-hidden
        className="size-9 shrink-0 rounded-lg border border-foreground/15"
        style={{ backgroundColor: color }}
      />
      <div className="flex min-w-0 flex-col items-start gap-1">
        {mode && (
          <span className="text-xs text-tertiary md:hidden">{mode}</span>
        )}
        <code className="break-all text-[13px]">{name}</code>
        <div className="text-secondary">
          <CopyValue value={hex(color)} />
        </div>
      </div>
    </div>
  );
}

export default function ColorGuide({ inventory }: { inventory: Inventory }) {
  const [selection, select] = useState("all");
  const [query, search] = useState("");
  const usage = new Map(
    inventory.colors
      .filter((c) => c.kind === "token")
      .map((row) => [row.name, row]),
  );
  const roles = inventory.theme.filter((t) => {
    const row = usage.get(t.name);
    return (
      (selection === "all" ||
        selection === family(t.name) ||
        (selection === "unused" && !row?.count)) &&
      matches(
        query,
        "--" + t.name,
        utility(t.name),
        label(t.name),
        "--palette-" + t.lightPrimitive,
        "--palette-" + t.darkPrimitive,
        t.light,
        t.dark,
        hex(t.light),
        hex(t.dark),
        ...(row?.files ?? []),
      )
    );
  });
  const primitives =
    selection === "primitive"
      ? inventory.primitives
          .map((p) => ({
            ...p,
            roles: inventory.theme.filter(
              (t) => t.lightPrimitive === p.name || t.darkPrimitive === p.name,
            ),
          }))
          .filter((p) =>
            matches(
              query,
              "--palette-" + p.name,
              p.value,
              hex(p.value),
              ...p.roles.map((t) => utility(t.name) + " " + label(t.name)),
            ),
          )
      : [];
  const direct =
    selection === "direct"
      ? inventory.colors.filter(
          (c) =>
            (c.kind === "palette" || c.kind === "literal") &&
            c.count &&
            matches(query, c.name, c.value, ...c.files),
        )
      : [];
  return (
    <div className="space-y-10">
      <Section
        title="원색과 시맨틱 토큰"
        description={
          <>
            원색은 색상 값에 붙인 이름입니다. 화면에서는 용도에 맞는 클래스를
            쓰세요. <code className="whitespace-nowrap">text-primary</code>는
            제목과 본문에, <code className="whitespace-nowrap">bg-primary</code>
            는 주요 버튼 배경에 씁니다.
          </>
        }
      >
        <Filters
          {...{ selection, query }}
          options={groups}
          setSelection={select}
          setQuery={search}
          count={roles.length + primitives.length + direct.length}
          placeholder="클래스, 원색, HEX, 용도, 파일 검색"
        />
        {roles.length > 0 && (
          <>
            <div className="divide-y overflow-hidden rounded-xl border">
              <div className="hidden grid-cols-[1.35fr_1fr_1fr] gap-4 bg-muted px-5 py-3 text-xs font-semibold text-on-muted md:grid">
                <span>시맨틱 토큰 · 용도</span>
                <span>라이트 원색</span>
                <span>다크 원색</span>
              </div>
              {roles.map((t) => {
                const row = usage.get(t.name);
                return (
                  <div
                    key={t.name}
                    className="grid grid-cols-2 items-start gap-4 p-4 md:grid-cols-[1.35fr_1fr_1fr] md:px-5"
                  >
                    <div className="col-span-2 min-w-0 md:col-span-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">
                        <CopyValue value={utility(t.name)} />
                        <span className="text-xs font-normal tabular-nums text-tertiary">
                          {row?.count ? row.count + "회" : "참조 없음"}
                        </span>
                      </div>
                      <div className="mt-1 text-sm text-secondary">
                        {label(t.name)}
                      </div>
                      <details className="mt-1 text-xs leading-5 text-tertiary">
                        <summary className="w-fit cursor-pointer hover:text-primary">
                          CSS 변수와 사용처
                        </summary>
                        <CopyValue
                          label={"--" + t.name}
                          value={"hsl(var(--" + t.name + "))"}
                        />
                        {row?.files.map((file) => (
                          <code key={file} className="block break-all">
                            {file}
                          </code>
                        ))}
                      </details>
                    </div>
                    <Swatch
                      mode="라이트"
                      name={t.lightPrimitive}
                      color={t.light}
                    />
                    <Swatch mode="다크" name={t.darkPrimitive} color={t.dark} />
                  </div>
                );
              })}
            </div>
            <p className="text-xs leading-5 text-tertiary">
              클래스나 HEX를 누르면 복사됩니다. 횟수는 같은 CSS 변수를 참조하는
              코드의 합계입니다. 사용처는 최대 3개까지 표시합니다.
            </p>
          </>
        )}
        {selection === "primitive" && (
          <>
            <p className="text-sm leading-6 text-secondary">
              블로그에서 정의한 원색입니다. 예를 들어 <code>gray-900</code>의
              변수명은 <code>--palette-gray-900</code>입니다. 각 색 아래에는 이
              값을 쓰는 역할을 표시합니다.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {primitives.map((p) => (
                <div
                  key={p.name}
                  className="min-w-0 space-y-3 rounded-xl border p-4"
                >
                  <Swatch name={p.name} color={p.value} />
                  <div className="flex flex-wrap gap-1.5">
                    {p.roles.map((t) => (
                      <button
                        key={t.name}
                        type="button"
                        className="break-all rounded bg-muted px-2 py-1 font-mono text-xs text-on-muted hover:underline"
                        onClick={() => {
                          select(family(t.name));
                          search(utility(t.name));
                        }}
                      >
                        {utility(t.name)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        {selection === "direct" && (
          <>
            <p className="text-sm leading-6 text-secondary">
              팔레트 클래스나 색상 값을 직접 쓴 곳입니다. 일러스트·조명·마스크
              등 시각 효과를 포함하며, 투명과 현재 글자색을 따르는 값은
              제외합니다.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {direct.map((row) => (
                <div
                  key={row.kind + row.name}
                  className="min-w-0 rounded-xl border p-4"
                >
                  <div
                    className="mb-2 h-10 rounded-md border"
                    style={{ backgroundColor: row.value }}
                  />
                  <CopyValue value={row.name} />
                  <div className="mt-1 text-xs text-tertiary">
                    {row.kind === "palette" ? "팔레트" : "직접 입력"} ·{" "}
                    {row.count}회
                  </div>
                  <Files files={row.files} />
                </div>
              ))}
            </div>
          </>
        )}
      </Section>
      <ContrastTable theme={inventory.theme} />
    </div>
  );
}
