// 브라우저와 로컬 퇴고 도구에서 같은 기준을 쓴다. 결과는 작성자 추정이나 품질 점수가 아니다.
export type RevisionText = {
  content: string;
  blockAudienceMap?: Record<string, number[]>;
  maskedBlockIds?: string[];
};

type Row = Record<string, unknown>;
const isRow = (v: unknown): v is Row =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function requireShape(ok: unknown): asserts ok {
  if (!ok) throw new Error("Invalid BlockNote snapshot");
}

// 부분 가림이 있으면 단어가 붙거나 문장이 잘리지 않도록 그 블록을 통째로 제외한다.
function inline(runs: unknown, proseOnly = false): string | null {
  if (typeof runs === "string") return runs;
  requireShape(Array.isArray(runs));
  let text = "";
  for (const run of runs) {
    if (typeof run === "string") {
      text += run;
      continue;
    }
    requireShape(isRow(run));
    if (isRow(run.styles) && run.styles.masked) return null;
    if (run.type === "link") {
      const label = inline(run.content, proseOnly);
      if (label === null) return null;
      text += label;
    } else if (run.type === "text") {
      requireShape(typeof run.text === "string");
      text +=
        proseOnly && isRow(run.styles) && run.styles.code ? " " : run.text;
    } else return null;
  }
  return text;
}

function extract({
  content,
  blockAudienceMap = {},
  maskedBlockIds = [],
}: RevisionText) {
  const blocks: unknown = JSON.parse(content);
  requireShape(
    Array.isArray(blocks) &&
      isRow(blockAudienceMap) &&
      Array.isArray(maskedBlockIds),
  );
  const excluded = new Set(maskedBlockIds);
  for (const [id, groups] of Object.entries(blockAudienceMap)) {
    requireShape(Array.isArray(groups));
    if (groups.length) excluded.add(id);
  }
  const groups: string[][] = [];
  const facts: string[] = [];
  const code: string[] = [];
  let skipped = 0;
  let group: string[] = [];
  // 이 블로그는 한 문장을 여러 문단 블록에 나눠 쓰며 빈 블록이 묶음의 경계다.
  for (const block of blocks) {
    requireShape(isRow(block) && typeof block.type === "string");
    if (block.type !== "paragraph") group = [];
    if (
      excluded.size &&
      (typeof block.id !== "string" || excluded.has(block.id))
    ) {
      skipped++;
      group = [];
      continue;
    }
    if (block.type === "table") {
      requireShape(isRow(block.content) && Array.isArray(block.content.rows));
      for (const row of block.content.rows) {
        requireShape(isRow(row) && Array.isArray(row.cells));
        for (const cell of row.cells) {
          // BlockNote 구판은 셀에 인라인 배열을 직접 저장했다.
          const value = inline(isRow(cell) ? cell.content : cell);
          if (value !== null) facts.push(value);
          else skipped++;
        }
      }
      continue;
    }
    if (!["paragraph", "heading", "codeBlock"].includes(block.type)) continue;
    const text = inline(block.content);
    if (text === null) {
      skipped++;
      group = [];
      continue;
    }
    if (block.type === "codeBlock") {
      code.push(
        JSON.stringify([isRow(block.props) && block.props.language, text]),
      );
      continue;
    }
    const line = text.replace(/https?:\/\/\S+/gu, " ").trim();
    facts.push(line);
    if (block.type !== "paragraph") continue;
    const prose = (inline(block.content, true) ?? "")
      .replace(/https?:\/\/\S+/gu, " ")
      .replace(/“[^”]*”|‘[^’]*’|"[^"]*"|'[^']*'/gu, " ")
      .trim();
    if (
      !prose ||
      /^(?:[QA문답]\s*[.:：)]|(?:질문|답변)\s*[:：]|>)/iu.test(prose)
    ) {
      group = [];
      continue;
    }
    if (!group.length) groups.push(group);
    group.push(prose);
  }
  return { groups, facts, code, skipped };
}

function frequencies(words: string[]) {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}

function distribution(values: number[]) {
  if (!values.length) return null;
  values.sort((a, b) => a - b);
  const quantile = (p: number) => {
    const i = p * (values.length - 1);
    const lo = Math.floor(i);
    return values[lo] + (values[Math.ceil(i)] - values[lo]) * (i - lo);
  };
  return { p25: quantile(0.25), median: quantile(0.5), p75: quantile(0.75) };
}

const ending =
  /(?:습니다|입니다|했다|였다|었다|았다|한다|된다|있다|없다|이다|니다|다|까|나|요)[.!?。！？]*$/u;
const connector =
  /^(?:그런데|하지만|그래서|그리고|그러나|다만|오히려|그러면|결국|그럼)(?=[\s,])/u;
const stock =
  /좋은 질문입니다|물론이죠|도움이 되셨기를|(?:대해|를|을)\s*(?:알아|살펴|정리해|짚어)\s*보겠|결론적으로|요약하자면|정리하자면|종합해 보면|혁신적|압도적|획기적|무조건|성능을 보장|연구에 따르면|전문가들에 따르면|업계에서는 흔히/gu;

function summarize(samples: ReturnType<typeof extract>[]) {
  const groups = samples.flatMap((sample) => sample.groups);
  const lengths: number[] = [];
  const endings: string[] = [];
  const connectors: string[] = [];
  let questions = 0;
  let shortRuns = 0;
  for (const group of groups) {
    let run = 0;
    const paragraph = group.join(" ").replace(/\s+/gu, " ");
    // 공백 앞의 문장부호만 경계로 삼아 소수점과 Next.js 같은 용어를 보존한다.
    for (const sentence of paragraph.split(/(?<=[.!?。！？]) /u)) {
      const length = [...sentence].length;
      lengths.push(length);
      if (/[?？][!?！？]*$/u.test(sentence)) questions++;
      run = length <= 15 ? run + 1 : 0;
      if (run === 2) shortRuns++;
      const suffix = sentence.match(ending)?.[0].replace(/[.!?。！？]/gu, "");
      if (suffix) endings.push(suffix);
      const prefix = sentence.match(connector)?.[0];
      if (prefix) connectors.push(prefix);
    }
  }
  const text = groups.map((g) => g.join(" ")).join("\n");
  return {
    sentences: lengths.length,
    sentenceCharacters: distribution(lengths),
    linesPerGroup: distribution(groups.map((g) => g.length)),
    shortRuns,
    questions,
    questionPercent: lengths.length
      ? Math.round((questions * 1000) / lengths.length) / 10
      : null,
    firstPerson: (
      text.match(
        /(?:^|\s)(?:나는|내가|나도|난|나를|나의|내|저는|제가|저도|제|우리(?:가|는|의|도)?)(?=[,\s.!?]|$)/gu,
      ) ?? []
    ).length,
    endings: frequencies(endings),
    connectors: frequencies(connectors),
    stockPhrases: frequencies(text.match(stock) ?? []),
    repeatedWords: frequencies(text.match(/[가-힣]{2,}/gu) ?? [])
      .filter(([, n]) => n > 1)
      .slice(0, 10),
    excluded: samples.reduce((n, sample) => n + sample.skipped, 0),
  };
}

export function revisionStyleProfile(samples: RevisionText[]) {
  return summarize(samples.map(extract));
}

const numbers =
  /(?<![A-Za-z0-9])[+-]?\d+(?:,\d{3})*(?:\.\d+)?(?:\s*(?:%|ms|[KMGT]i?B|초|분|시간|일|개월|년|회|배|건|명|개|번))?/gu;
const terms = /[A-Za-z_][A-Za-z0-9_]*(?:[.-][A-Za-z0-9_]+)*/gu;

function difference(left: string[], right: string[], pattern: RegExp) {
  const tokens = (lines: string[]) =>
    new Set(
      (lines.join("\n").match(pattern) ?? []).map((s) => s.replace(/\s/g, "")),
    );
  const a = tokens(left);
  const b = tokens(right);
  return {
    removed: [...a].filter((x) => !b.has(x)),
    added: [...b].filter((x) => !a.has(x)),
  };
}

export function compareRevisionStyle(
  before: RevisionText,
  after: RevisionText,
) {
  const a = extract(before);
  const b = extract(after);
  return {
    before: summarize([a]),
    after: summarize([b]),
    numbers: difference(a.facts, b.facts, numbers),
    terms: difference(a.facts, b.facts, terms),
    codeChanged:
      a.code.length !== b.code.length ||
      a.code.some((content, i) => content !== b.code[i]),
  };
}
