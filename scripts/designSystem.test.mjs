import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import loadConfig from "tailwindcss/loadConfig.js";
import resolveConfig from "tailwindcss/resolveConfig.js";
import {
  composite,
  contrast,
  hex,
} from "../src/app/[locale]/admin/design-system/color.ts";
import { typography } from "../src/components/ui/typography.ts";
import { textRoles } from "../src/components/ui/textRoles.ts";
import { cn } from "../src/utils/cn.ts";

const read = (file) =>
  JSON.parse(
    readFileSync(
      new URL(
        "../src/app/[locale]/admin/design-system/" + file,
        import.meta.url,
      ),
      "utf8",
    ),
  );
const inventory = read("inventory.json");
const modules = read("modules.json");

test("모든 역할이 원색을 참조하며 글자 역할과 버튼 색을 분리한다", () => {
  const palette = new Map(inventory.primitives.map((p) => [p.name, p.value]));
  const theme = new Map(inventory.theme.map((t) => [t.name, t]));
  assert.deepEqual(
    inventory.colors.filter((c) => c.kind === "palette" && c.count),
    [],
  );
  const used = new Set();
  for (const t of inventory.theme) {
    for (const mode of ["light", "dark"]) {
      const name = t[mode + "Primitive"];
      assert.equal(t[mode], palette.get(name), t.name);
      used.add(name);
    }
  }
  assert.deepEqual(used, new Set(palette.keys()));
  const expected = {
    primary: ["gray-900", "gray-50"],
    secondary: ["gray-600", "gray-250"],
    tertiary: ["gray-500", "gray-350"],
    "on-muted": ["gray-550", "gray-350"],
    disabled: ["gray-450", "gray-425"],
    destructive: ["red-700", "red-300"],
  };
  for (const [role, tokens] of Object.entries(expected)) {
    const t = theme.get(textRoles[role]);
    assert.deepEqual([t.lightPrimitive, t.darkPrimitive], tokens);
    assert.equal(
      cn("text-sm text-tertiary", "text-" + role),
      "text-sm text-" + role,
    );
  }
  // 서로 다른 역할이 한 테마에서는 같은 원색을 공유할 수 있다.
  const config = loadConfig(
    fileURLToPath(new URL("../tailwind.config.ts", import.meta.url)),
  );
  const tw = resolveConfig(config).theme;
  for (const [role, token] of Object.entries(textRoles)) {
    assert.equal(tw.textColor[role].DEFAULT, "hsl(var(--" + token + "))");
  }
  for (const name of ["primary", "secondary", "destructive"]) {
    assert.equal(tw.backgroundColor[name].DEFAULT, "hsl(var(--" + name + "))");
    assert.equal(
      tw.textColor[name].foreground,
      "hsl(var(--" + name + "-foreground))",
    );
  }
});

test("상태 배지와 피드백 문구는 라이트·다크에서 바탕과 4.5 이상 대비된다", () => {
  for (const mode of ["light", "dark"]) {
    const get = (name) => inventory.theme.find((t) => t.name === name)[mode];
    for (const [fg, bg] of [
      ["success-foreground", "success"],
      ["warning-foreground", "warning"],
      ["text-destructive", "error"],
      ["ready-foreground", "ready"],
      ["draft-foreground", "muted"],
      ["badge-ready", "badge-overlay"],
      ["badge-draft", "badge-overlay"],
      ...inventory.theme
        .filter((t) => t.name.startsWith("tag-") && t.name !== "tag-foreground")
        .map((t) => ["tag-foreground", t.name]),
    ])
      assert.ok(contrast(get(fg), get(bg)) >= 4.5, mode + " " + fg + "/" + bg);
  }
});

test("불투명한 두 색의 대비와 4.5 경계는 반올림 전에 비교한다", () => {
  assert.equal(contrast("#000000", "#ffffff"), 21);
  assert.equal(contrast("hsl(0 0% 100%)", "#ffffff"), 1);
  assert.equal(contrast("#fafafa", "#ef4444").toFixed(2), "3.61");
  assert.ok(contrast("#fafafa", "#b91c1c") > 4.5);
  assert.ok(contrast("#767676", "#ffffff") > 4.5);
  assert.ok(contrast("#777777", "#ffffff") < 4.5);
  assert.throws(() => hex("rgba(255, 0, 0, 0.5)"));
});

test("글 메타데이터는 기존 색을 유지하고 모든 테마 색에 두 모드가 있다", () => {
  const meta = inventory.theme.find((x) => x.name === "post-meta");
  assert.equal(hex(meta.light), "#757579");
  assert.equal(hex(meta.dark), "#92929C");
  for (const t of inventory.theme) {
    for (const mode of ["light", "dark"])
      assert.match(hex(t[mode]), /^#[A-F0-9]{6}$/);
    assert.ok(
      inventory.colors.some((c) => c.kind === "token" && c.name === t.name),
    );
  }
});

test("목록과 썸네일 줄 높이를 구별하고 글 제목은 3단계 모두 1.4배로 표시한다", () => {
  const title = cn("flex-1 flex-wrap", typography.thumbnailTitle).split(" ");
  assert.ok(title.includes("leading-tight"));
  assert.ok(title.includes("text-base"));
  assert.ok(!typography.cardTitle.includes("leading-tight"));
  assert.ok(cn(typography.postTitle).includes("md:leading-[1.4]"));
  assert.ok(cn(typography.postTitle).split(" ").includes("leading-[1.4]"));
  const classes = cn(typography.postTitle).split(" ");
  for (const value of [
    "text-2xl",
    "md:text-4xl",
    "lg:text-5xl",
    "lg:leading-[1.4]",
  ]) {
    assert.ok(classes.includes(value), value);
  }
  assert.ok(!classes.includes("md:text-5xl"));
  assert.match(typography.articleBody, /text-base .*leading-7/);
});

test("실제 테마 값과 삭제 버튼 호버를 밝은 배경과 어두운 배경에서 검사한다", () => {
  for (const mode of ["light", "dark"]) {
    const color = (name) =>
      hex(inventory.theme.find((t) => t.name === name)[mode]);
    const page = color("background");
    const button = color("destructive");
    const onButton = color("destructive-foreground");
    if (mode === "light") {
      assert.equal(button, "#B91C1C");
      assert.equal(color(textRoles.tertiary), "#71717A");
      assert.equal(color(textRoles["on-muted"]), "#616169");
      assert.equal(composite(button, page, 0.9), "#C03333");
    }
    for (const role of ["primary", "secondary", "tertiary", "destructive"]) {
      assert.ok(
        contrast(color(textRoles[role]), page) >= 4.5,
        mode + " " + role,
      );
    }
    assert.ok(contrast(color(textRoles["on-muted"]), color("muted")) >= 4.5);
    assert.ok(contrast(onButton, button) >= 4.5);
    assert.ok(contrast(onButton, composite(button, page, 0.9)) >= 4.5);
    assert.ok(contrast(onButton, composite(button, color("card"), 0.9)) >= 4.5);
  }
});

test("사용처는 공통 색인을 통과한 참조를 세고 관리자 견본과 절대 경로를 제외한다", () => {
  const tag = modules.find((x) => x.path === "common/tag/variants/tag.tsx");
  assert.ok(tag.count > 0);
  assert.ok(!modules.some((x) => x.path === "common/index.tsx"));
  for (const entry of [...modules, ...inventory.type, ...inventory.colors]) {
    assert.equal(entry.files.length, new Set(entry.files).size);
    assert.ok(entry.files.length <= Math.min(3, entry.count));
    for (const ref of entry.files) {
      assert.ok(ref.startsWith("src/"));
      assert.doesNotMatch(ref, /admin\/design-system\//);
    }
  }
});
