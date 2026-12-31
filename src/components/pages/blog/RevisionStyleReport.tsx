"use client";

import { useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { compareRevisionStyle, type RevisionText } from "@/utils/revisionStyle";

type Props = {
  before: string;
  after: string;
  beforeAudience?: RevisionText["blockAudienceMap"];
  afterAudience?: RevisionText["blockAudienceMap"];
};

function common(pairs: [string, number][]) {
  return (
    pairs
      .slice(0, 3)
      .map(([text, n]) => text + " × " + n)
      .join(", ") || "—"
  );
}

export default function RevisionStyleReport({
  before,
  after,
  beforeAudience,
  afterAudience,
}: Props) {
  const ko = useLocale() === "ko";
  const [open, setOpen] = useState(false);
  const result = useMemo(() => {
    if (!open) return null;
    try {
      return compareRevisionStyle(
        { content: before, blockAudienceMap: beforeAudience },
        { content: after, blockAudienceMap: afterAudience },
      );
    } catch {
      return null;
    }
  }, [open, before, after, beforeAudience, afterAudience]);

  const columns = result && [result.before, result.after];
  type Stats = NonNullable<typeof result>["before"];
  const rows: [string, (s: Stats) => string | number][] = [
    [ko ? "문장 수" : "Sentences", (s) => s.sentences],
    [
      ko ? "문장 길이 중앙값(자)" : "Median characters",
      (s) => s.sentenceCharacters?.median ?? "—",
    ],
    [
      ko ? "묶음당 줄 수 중앙값" : "Median lines per group",
      (s) => s.linesPerGroup?.median ?? "—",
    ],
    [ko ? "연속 단문 구간" : "Short runs", (s) => s.shortRuns],
    [
      ko ? "의문문 비율" : "Questions",
      (s) => (s.questionPercent === null ? "—" : s.questionPercent + "%"),
    ],
    [ko ? "1인칭 표현" : "First person", (s) => s.firstPerson],
    [ko ? "자주 쓴 말끝" : "Common endings", (s) => common(s.endings)],
    [
      ko ? "문장 첫 접속어" : "Opening connectives",
      (s) => common(s.connectors),
    ],
    [
      ko ? "반복한 어절" : "Repeated Korean words",
      (s) => common(s.repeatedWords),
    ],
    [ko ? "상투어 후보" : "Stock phrases", (s) => common(s.stockPhrases)],
    [ko ? "제외한 블록·셀" : "Omitted blocks or cells", (s) => s.excluded],
  ];
  const changes: [string, string[]][] = result
    ? [
        [ko ? "빠진 수치" : "Removed numbers", result.numbers.removed],
        [ko ? "추가한 수치" : "Added numbers", result.numbers.added],
        [ko ? "빠진 영문 용어" : "Removed Latin terms", result.terms.removed],
        [ko ? "추가한 영문 용어" : "Added Latin terms", result.terms.added],
      ]
    : [];
  return (
    <details
      className="min-w-0 rounded-lg border text-sm"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer p-3 font-medium">
        {ko ? "문체와 수치·용어 비교" : "Style, numbers and terms"}
      </summary>
      {open &&
        (!result || !columns ? (
          <p className="px-3 pb-3" role="alert">
            {ko
              ? "이 형식의 본문은 비교할 수 없어요."
              : "These blocks could not be compared."}
          </p>
        ) : (
          <div className="space-y-3 px-3 pb-3">
            <table className="w-full table-fixed text-left text-xs tabular-nums leading-relaxed [overflow-wrap:anywhere]">
              <thead>
                <tr>
                  <th scope="col" className="w-2/5">
                    {ko ? "항목" : "Measure"}
                  </th>
                  <th scope="col">{ko ? "앞 원고" : "Before"}</th>
                  <th scope="col">{ko ? "뒤 원고" : "After"}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, read]) => (
                  <tr className="border-t" key={label}>
                    <th
                      scope="row"
                      className="py-1 pr-2 font-normal text-muted-foreground"
                    >
                      {label}
                    </th>
                    {columns.map((s, i) => (
                      <td key={i} className="py-1 pr-1">
                        {read(s)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {ko
                ? "빈 줄 사이를 한 묶음으로 읽고 15자 이하 문장이 연달아 나오면 한 구간으로 세요. 한국어 표현은 항목별로 자주 나온 세 개까지 표시해요."
                : "A blank line separates groups. Two or more consecutive sentences of ≤15 characters count as one run. Phrase counts use Korean patterns and show the top three."}
            </p>
            <div className="space-y-1 text-xs leading-relaxed">
              {changes
                .filter(([, items]) => items.length)
                .map(([label, items]) => (
                  <div
                    key={label}
                    className="max-h-28 overflow-y-auto [overflow-wrap:anywhere]"
                  >
                    <span className="mr-2 font-medium">{label}</span>
                    <span className="text-muted-foreground">
                      {items.join(", ")}
                    </span>
                  </div>
                ))}
              {result.codeChanged && (
                <p>
                  {ko
                    ? "코드 블록의 내용, 언어 또는 순서가 달라졌어요."
                    : "Code content, language or order changed."}
                </p>
              )}
              <p className="text-muted-foreground">
                {ko
                  ? "표와 본문에서 한쪽에만 나온 표기를 찾아요. 같은 숫자도 조건과 단위가 맞는지는 원문에서 확인하세요."
                  : "Only tokens unique to one draft are shown. Check units and conditions in the text."}
              </p>
            </div>
          </div>
        ))}
    </details>
  );
}
