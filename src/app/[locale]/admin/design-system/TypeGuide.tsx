import { useState, type CSSProperties } from "react";
import { Input } from "@/components/ui/input";
import { typography } from "@/components/ui/typography";
import {
  Section,
  Filters,
  CopyValue,
  Files,
  matches,
  type Entry,
  type Inventory,
} from "./shared";

const groups: Record<string, string> = {
  all: "전체",
  size: "글자 크기",
  weight: "굵기",
  leading: "줄 높이",
  tracking: "자간",
  family: "서체",
};
const roles = [
  ["postTitle", "글 제목", "24 / 33.6 → 36 / 50.4 → 48 / 67.2 · 600"],
  ["adminTitle", "관리자 제목", "24 / 32 → 30 / 36 · 600"],
  ["cardTitle", "목록형 제목", "16 / 24 · 500"],
  ["thumbnailTitle", "썸네일형 제목", "16 / 20 · 500"],
  ["articleBody", "본문", "16 / 28 · 400"],
  ["preview", "미리보기", "14 / 20 · 400"],
  ["detailMeta", "글 상세 정보", "14 / 20 · 400"],
  ["listMeta", "목록의 날짜와 조회수", "12 / 16 · 400"],
  ["postMeta", "썸네일 정보와 회차", "12 / 16 · 400"],
] as const;

function previewStyle(r: Entry): CSSProperties {
  const [size, leading] = r.value.split(" / ");
  switch (r.kind) {
    case "size":
      return { fontSize: size, lineHeight: leading ?? "normal" };
    case "leading":
      return { lineHeight: r.value };
    case "weight":
      return { fontWeight: r.value };
    case "tracking":
      return { letterSpacing: r.value };
    case "family":
      return { fontFamily: r.value };
    default:
      return {};
  }
}

export default function TypeGuide({ inventory }: { inventory: Inventory }) {
  const [query, search] = useState(""),
    [selection, select] = useState("all"),
    [sample, change] = useState("");
  const text = sample.trim() || "블로그의 디자인 시스템";
  const rows = inventory.type.filter(
    (r) =>
      (selection === "all" || selection === r.kind) &&
      matches(query, r.name, r.value, groups[r.kind], ...r.files),
  );
  return (
    <div className="space-y-10">
      <Section
        title="글자의 역할"
        description="공통 스타일을 실제 화면 너비에 맞춰 보여줍니다. 수치는 크기 / 줄 높이(px) · 굵기 순서입니다."
      >
        <Input
          aria-label="서체 미리보기 문구"
          value={sample}
          maxLength={72}
          onChange={(e) => change(e.target.value)}
          placeholder="직접 입력해 비교하기 · Bumang 0123"
        />
        <div className="divide-y rounded-xl border px-4 sm:px-6">
          {roles.map(([key, title, value]) => (
            <div
              key={key}
              className="grid items-center gap-3 py-5 md:grid-cols-[11rem_1fr]"
            >
              <div>
                <b className="text-sm">{title}</b>
                <div className="mb-1 text-xs text-tertiary">{value}</div>
                <CopyValue label={key} value={typography[key]} />
              </div>
              <div className="min-w-0 break-words [overflow-wrap:anywhere]">
                <div className={typography[key]}>
                  {sample.trim() ||
                    (key === "articleBody" ? (
                      <>
                        본문은 16px로 쓰고 줄 높이는 28px로 뒀다.
                        <br />두 줄을 나란히 읽어 보면 간격을 가늠할 수 있다.
                      </>
                    ) : key.endsWith("Meta") ? (
                      "2027. 01. 02.　·　조회 128회"
                    ) : (
                      text
                    ))}
                </div>
              </div>
            </div>
          ))}
        </div>
        <p className="text-sm leading-6 text-tertiary">
          Wanted Sans Variable을 우선 사용합니다. 글 제목은 768px부터 36px,
          1024px부터 48px입니다. 관리자 제목은 640px부터 커집니다. 썸네일형
          제목은 줄 높이를 1.25배(20px)로 줄이고 목록형은 24px를 유지합니다.
        </p>
        <details className="rounded-xl border p-4 text-sm leading-6">
          <summary className="cursor-pointer font-medium">
            본문과 특수 글자 규칙
          </summary>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              읽기 화면과 편집기의 일반 문단과 목록은 16px에 줄 높이 1.75를
              적용합니다. 코드 블록과 표는 기존 스타일을 유지합니다. 제목
              1~6단계는 3 / 2 / 1.3 / 1 / 0.9 / 0.8em, 굵기 700입니다. 편집기
              스타일·상속·글 안의 직접 서식에 따라 최종 표시가 달라집니다.
            </li>
            <li>
              카드 배지는 기본 12px·650에 자간 −0.025em입니다. 폭이 168px
              이하이면 글자 크기는 min(10px, 8.5cqi)로 줄어듭니다.
            </li>
            <li>
              기본 글꼴은 외부에서 불러옵니다. Poppins는 .en-text에 선언된
              서체이며 실제 로드 여부는 별개입니다. 캔버스와 코드용 서체도
              아래에 따로 표시합니다.
            </li>
          </ul>
        </details>
      </Section>
      <Section
        title="타이포그래피 전체 목록"
        description="1rem은 16px로 환산했습니다. 같은 크기여도 클래스와 CSS 직접 선언을 구분합니다. 항목명은 복사할 수 있습니다."
      >
        <Filters
          {...{ selection, query }}
          options={groups}
          setSelection={select}
          setQuery={search}
          count={rows.length}
          placeholder="text-sm, 600, 14px, 파일 검색"
        />
        {Object.keys(groups)
          .slice(1)
          .map((kind) => {
            const items = rows.filter((r) => r.kind === kind);
            if (!items.length) return null;
            if (kind === "size" || kind === "weight")
              items.sort(
                (a, b) =>
                  (parseFloat(a.value) || 0) - (parseFloat(b.value) || 0),
              );
            return (
              <div key={kind} className="pt-3">
                <h3 className="mb-2 font-semibold">
                  {groups[kind]} · {items.length}
                </h3>
                <div className="divide-y rounded-xl border px-4">
                  {items.map((r) => (
                    <div
                      key={r.name}
                      className="grid min-w-0 items-center gap-3 py-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
                    >
                      <div>
                        <CopyValue value={r.name} />
                        <div className="break-all text-xs leading-5 text-tertiary">
                          {r.value} · {r.count}회
                        </div>
                        <Files files={r.files} />
                      </div>
                      <div className="min-w-0 overflow-x-auto py-1 [container-type:inline-size]">
                        <div
                          className="w-max whitespace-nowrap"
                          style={previewStyle(r)}
                        >
                          {sample || "한글 Aa 123"}
                          {kind === "leading" && (
                            <>
                              <br />두 번째 줄의 간격
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
      </Section>
    </div>
  );
}
