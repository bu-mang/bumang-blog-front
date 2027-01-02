import { test } from "node:test";
import assert from "node:assert/strict";
import { inventory, readSources } from "./designInventory.mjs";

test("일러스트와 시각 효과 외의 UI에서는 직접 지정 색을 쓰지 않는다", () => {
  const sources = readSources();
  for (const file of sources.keys()) {
    if (
      file.startsWith("src/components/layout/interactiveBackground/") ||
      file === "src/components/pages/login/letterGlitch.tsx" ||
      file === "src/components/pages/work/workItem.tsx"
    )
      sources.delete(file);
  }
  const { colors } = inventory(sources);
  assert.deepEqual(
    colors.filter(
      (c) => c.count && (c.kind === "palette" || c.kind === "literal"),
    ),
    [],
  );
});

const theme = `
:root { --background: 0 0% 100%; --radius: 0.5rem; }
.dark { /* --background: 240 10% 3.9%; */ --background: 240 10% 10%; }
`;
const collect = (extra = {}, css = theme) =>
  inventory(
    new Map([["src/app/[locale]/globals.css", css], ...Object.entries(extra)]),
  );
function row(list, name) {
  return list.find((item) => item.name === name);
}

test("원색 정의, 테마 별칭, 실제 UI의 직접 참조를 분리한다", () => {
  const css = `
    :root {
      --palette-gray-900: 240 10% 3.9%;
      --palette-gray-50: 0 0% 98%;
      --foreground: var(--palette-gray-900);
      --scrim: var(--palette-gray-900);
    }
    .dark { --foreground: var(--palette-gray-50); }
    .test { color: hsl(var(--palette-gray-900)); }
    .body { @apply text-primary bg-transparent; }
  `;
  const { theme, primitives, colors } = collect({}, css);
  assert.equal(primitives.length, 2);
  assert.equal(row(theme, "foreground").darkPrimitive, "gray-50");
  assert.equal(row(theme, "scrim").dark, row(theme, "foreground").light);
  assert.equal(row(colors, "foreground").count, 1);
  assert.equal(row(colors, "palette-gray-900").count, 1);
  assert.equal(row(colors, "palette-gray-50"), undefined);
  assert.equal(row(colors, "transparent").kind, "keyword");
  assert.throws(
    () =>
      collect(
        {},
        css.replace("var(--palette-gray-50)", "var(--palette-missing)"),
      ),
    /--foreground/,
  );
  assert.throws(
    () => collect({}, css + ".dark { --palette-gray-50: 0 0% 50%; }"),
    /--palette-gray-50/,
  );
});

test("같은 이름의 버튼 배경과 글자 역할을 실제 CSS 변수별로 센다", () => {
  const { colors } = collect({
    "src/roles.tsx":
      'const c = "bg-primary text-primary text-primary-foreground bg-destructive text-destructive text-destructive-foreground text-secondary text-tertiary text-on-muted disabled:text-disabled";',
  });
  for (const key of [
    "primary",
    "foreground",
    "primary-foreground",
    "destructive",
    "text-destructive",
    "destructive-foreground",
    "text-secondary",
    "muted-foreground",
    "on-muted",
    "disabled",
  ]) {
    assert.equal(row(colors, key)?.count, 1, key);
  }
  assert.equal(row(colors, "secondary").count, 0);
});

test("밝은 테마와 어두운 테마를 짝지으며 주석과 반경을 제외한다", () => {
  const { theme: values, colors } = collect();
  assert.deepEqual(values, [
    { name: "background", light: "hsl(0 0% 100%)", dark: "hsl(240 10% 10%)" },
  ]);
  assert.equal(row(colors, "background").count, 0);
  assert.equal(row(colors, "gray-1"), undefined);
  assert.equal(row(colors, "primary-foreground").count, 0);
  assert.equal(
    row(colors, "primary-foreground").value,
    "hsl(var(--primary-foreground))",
  );
  assert.throws(() => collect({}, ":root {--brand: 0 0% 50%;}"), /--brand/);
});

test("정적 클래스, CSS와 토큰을 세고 불투명도 및 상태 변형은 원색에 합친다", () => {
  const { colors, type } = collect({
    "src/one.tsx":
      'const el=<span className="bg-background/10 hover:text-gray-100 dark:!text-gray-100/40 text-sm/6 font-medium" />;',
    "src/two.module.css":
      '.x { @apply text-gray-100; color: hsl(var(--background)); --color: theme("colors.gray.100"); }',
    "src/three.ts": 'export const card = "text-gray-100";',
    "src/four.ts": 'const style = "text-gray-100";',
  });
  assert.equal(row(colors, "gray-100").count, 6);
  assert.deepEqual(row(colors, "gray-100").files, [
    "src/one.tsx:1",
    "src/two.module.css:1",
    "src/three.ts:1",
  ]);
  assert.equal(row(colors, "background").count, 2);
  assert.equal(row(colors, "background").kind, "token");
  assert.equal(row(type, "text-sm").value, "14px / 20px");
  assert.equal(row(type, "leading-6").value, "24px");
  assert.equal(row(type, "font-medium").value, "500");
});
test("크기와 임의 색상을 구분하고 인라인 서식과 CSS 직접값도 남긴다", () => {
  const { colors, type } = collect({
    "src/card.tsx":
      'const el=<div className="text-[#AF23aa] text-[13px] tracking-tight" style={{fontSize: 15, lineHeight:1.45}}/>;',
    "src/font.css":
      '.label { font-size: min(10px, 8.5cqi); font-weight: 650; letter-spacing: -0.025em; font-family: "Wanted Sans", sans-serif; background: linear-gradient(#af23aa, rgba(1,2,3,0.1)); }',
  });
  assert.equal(row(colors, "#af23aa").count, 2);
  assert.equal(row(colors, "rgba(1, 2, 3, 0.1)").count, 1);
  assert.equal(row(type, "text-[#AF23aa]"), undefined);
  assert.equal(row(type, "text-[13px]").value, "13px");
  assert.equal(row(type, "font-size: 15px").kind, "size");
  assert.equal(row(type, "line-height: 1.45").kind, "leading");
  assert.equal(row(type, "font-size: min(10px, 8.5cqi)").kind, "size");
  assert.equal(row(type, "font-weight: 650").kind, "weight");
  assert.equal(row(type, "letter-spacing: -0.025em").kind, "tracking");
  assert.equal(
    row(type, "font-family: Wanted Sans").value,
    '"Wanted Sans", sans-serif',
  );
});
test("주석, 입력 예제, URL과 동적 값은 사용처가 아니며 본문을 출력하지 않는다", () => {
  const input = {
    "src/fixture.tsx": [
      "// text-sm #FF0000",
      'const message = "비공개 테스트 본문";',
      'const icon = <input title="text-sm" placeholder="#EEDDBB" />;',
      "const userColor = `rgb(${r},2,3)`;",
      'const url = "https://example.test/#abc";',
      'const size = "text-2xs";',
    ].join("\n"),
  };
  const result = collect(input);
  assert.deepEqual(row(result.type, "text-2xs").files, ["src/fixture.tsx:6"]);
  assert.equal(row(result.type, "text-sm"), undefined);
  assert.equal(result.colors.filter((c) => c.kind === "literal").length, 0);
  assert.doesNotMatch(JSON.stringify(result), /비공개|example\.test/);
  assert.deepEqual(result, collect(input));
});
