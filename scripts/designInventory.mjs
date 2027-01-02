// node scripts/designInventory.mjs [--check]
// 정적 선언/참조 1곳을 1회로 센다. 렌더링 횟수나 화면 점유율을 추정하지 않는다.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import loadConfig from "tailwindcss/loadConfig.js";
import resolveConfig from "tailwindcss/resolveConfig.js";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const globalCss = "src/app/[locale]/globals.css";
const out = "src/app/[locale]/admin/design-system/inventory.json";
const config = loadConfig(join(root, "tailwind.config.ts"));
const tw = resolveConfig(config).theme;

function flatten(tree, prefix = "") {
  return Object.entries(tree).flatMap(([key, value]) => {
    const name = [prefix, key === "DEFAULT" ? "" : key]
      .filter(Boolean)
      .join("-");
    return typeof value === "object" ? flatten(value, name) : [[name, value]];
  });
}
const palette = new Map(flatten(tw.colors));
const textColors = new Map(flatten(tw.textColor));
const tokenName = /^hsl\(var\(--([a-z0-9-]+)\)\)$/;
const scale = {
  size: ["text", tw.fontSize],
  weight: ["font", tw.fontWeight],
  family: ["font", tw.fontFamily],
  leading: ["leading", tw.lineHeight],
  tracking: ["tracking", tw.letterSpacing],
};
const props = {
  "font-size": "size",
  "font-weight": "weight",
  "font-family": "family",
  "line-height": "leading",
  "letter-spacing": "tracking",
};

function px(v) {
  return String(v).replace(/^(-?[\d.]+)rem$/, (_, n) => Number(n) * 16 + "px");
}
function formatType(kind, raw) {
  if (kind === "family") return Array.isArray(raw) ? raw.join(", ") : raw;
  if (!Array.isArray(raw)) return px(raw);
  const [size, options] = raw;
  const height = options?.lineHeight ?? options;
  return height ? px(size) + " / " + px(height) : px(size);
}
const typeClasses = new Map();
for (const [kind, [prefix, values]] of Object.entries(scale)) {
  for (const [key, v] of Object.entries(values)) {
    typeClasses.set(prefix + "-" + key, [kind, formatType(kind, v)]);
  }
}

function findTheme(css) {
  const primitives = new Map();
  const modes = { ":root": new Map(), ".dark": new Map() };
  css.walkRules((rule) => {
    if (!Object.hasOwn(modes, rule.selector)) return;
    rule.each((node) => {
      if (node.type !== "decl" || !node.prop.startsWith("--")) return;
      const name = node.prop.slice(2);
      const channels = /^[\d.]+ [\d.]+% [\d.]+%$/.test(node.value);
      if (name.startsWith("palette-")) {
        const key = name.slice(8);
        if (!channels || rule.selector !== ":root" || primitives.has(key))
          throw new Error("잘못되거나 중복된 원색 " + node.prop);
        primitives.set(key, "hsl(" + node.value + ")");
        return;
      }
      const key = /^var\(--palette-([\w-]+)\)$/.exec(node.value)?.[1];
      if (key || channels)
        modes[rule.selector].set(
          name,
          key ? { key } : { value: "hsl(" + node.value + ")" },
        );
    });
  });
  const names = new Set([...modes[":root"].keys(), ...modes[".dark"].keys()]);
  const theme = [...names].map((name) => {
    const base = modes[":root"].get(name);
    const override = modes[".dark"].get(name);
    // 오버레이처럼 테마와 무관한 역할은 :root의 원색을 그대로 상속한다.
    const dark = override ?? (base?.key ? base : undefined);
    if (!base || !dark) throw new Error("테마에 색상 짝이 없습니다. --" + name);
    if (base.value && dark.value && !primitives.size)
      return { name, light: base.value, dark: dark.value };
    if (!primitives.has(base.key) || !primitives.has(dark.key))
      throw new Error("정의되지 않은 원색을 참조합니다. --" + name);
    return {
      name,
      light: primitives.get(base.key),
      dark: primitives.get(dark.key),
      lightPrimitive: base.key,
      darkPrimitive: dark.key,
    };
  });
  return { theme, primitives };
}

function table() {
  const records = new Map();
  function add(kind, name, value, file, line) {
    if (["transparent", "current", "currentColor", "inherit"].includes(name))
      kind = "keyword";
    const key = kind + ":" + name;
    if (!records.has(key))
      records.set(key, { kind, name, value, count: 0, files: [] });
    if (!file) return;
    const row = records.get(key);
    row.count++;
    if (
      row.files.length < 3 &&
      !row.files.some((ref) => ref.startsWith(file + ":"))
    )
      row.files.push(file + ":" + line);
  }
  return {
    add,
    rows: () =>
      [...records.values()].sort(
        (a, b) =>
          b.count - a.count || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
      ),
  };
}

// CSS 숫자, 단위와 min/max/clamp만 허용. 소스나 템플릿 표현식을 결과에 포함하지 않는다.
const numeric = /^-?(?:\d+|\d*\.\d+)(?:px|r?em|%|vw|vh|cqi)?$/;
function validType(kind, value) {
  if (kind === "family") return /^[\w\s"',-]{1,300}$/.test(value);
  return (
    numeric.test(value) ||
    /^(?:min|max|clamp)\([-\d., %a-z]+\)$/.test(value) ||
    /^(normal|bold|inherit)$/.test(value)
  );
}
const literalPattern =
  /(?<![\w/#])#(?:[a-f\d]{8}|[a-f\d]{6}|[a-f\d]{4}|[a-f\d]{3})\b|(?:rgb|hsl)a?\(\s*[-+.,%\d\s/]+\)/gi;
const colorPrefix =
  /^(?:bg|text|border(?:-[tblrsxye])?|divide|fill|stroke|outline|ring(?:-offset)?|shadow|from|via|to|placeholder|caret|accent|decoration)-(.+)$/;
const namedColors = /^(?:black|white|transparent|currentColor)$/i;

export function inventory(sources) {
  const colors = table(),
    type = table();
  const { theme, primitives } = findTheme(
    postcss.parse(sources.get(globalCss)),
  );
  const paletteUse = (name, file, line) => {
    const value = palette.get(name);
    if (typeof value === "string")
      colors.add(
        tokenName.test(value) ? "token" : "palette",
        name,
        value,
        file,
        line,
      );
  };
  for (const [name] of flatten(config.theme.extend.colors)) paletteUse(name);
  for (const { name } of theme) {
    if (!palette.has(name))
      colors.add("token", name, "hsl(var(--" + name + "))");
  }
  function scan(file, text, line) {
    for (const m of text.matchAll(literalPattern)) {
      const color = m[0].toLowerCase().replace(/\s*,\s*/g, ", ");
      colors.add("literal", color, color, file, line);
    }
    for (const [, name] of text.matchAll(/theme\(["']colors\.([\w.-]+)["']\)/g))
      paletteUse(name.replaceAll(".", "-"), file, line);
    for (const [, name] of text.matchAll(/var\(--([\w-]+)/g)) {
      if (name.startsWith("palette-")) {
        const value = primitives.get(name.slice(8));
        if (!value)
          throw new Error(
            "정의되지 않은 원색 " + name + " · " + file + ":" + line,
          );
        colors.add("palette", name, value, file, line);
      } else if (theme.some((t) => t.name === name))
        colors.add("token", name, "hsl(var(--" + name + "))", file, line);
    }
    for (const raw of text.split(/\s+/)) {
      const cls = raw.slice(raw.lastIndexOf(":") + 1).replace(/^!/, "");
      const [base, modifier] = cls.split("/");
      const color = base.match(colorPrefix)?.[1];
      // text-primary와 bg-primary는 서로 다른 CSS 변수를 참조할 수 있다.
      const textToken = base.startsWith("text-")
        ? textColors.get(color)?.match(tokenName)?.[1]
        : undefined;
      if (textToken) {
        colors.add("token", textToken, textColors.get(color), file, line);
      } else if (color && palette.has(color)) paletteUse(color, file, line);
      const registered = typeClasses.get(base);
      if (registered) type.add(registered[0], base, registered[1], file, line);
      const custom = base.match(/^(text|font|tracking|leading)-\[(.+)\]$/);
      if (custom) {
        const [, prefix, value] = custom;
        const kind =
          prefix === "font" ? "weight" : prefix === "text" ? "size" : prefix;
        if (validType(kind, value)) type.add(kind, base, px(value), file, line);
      }
      if (modifier && (registered?.[0] === "size" || custom?.[1] === "text")) {
        const key = "leading-" + modifier;
        const leading = typeClasses.get(key);
        if (leading) type.add("leading", key, leading[1], file, line);
      }
    }
  }
  for (const [file, source] of sources) {
    const direct = (prop, raw, line) => {
      const value = raw.replace(/\s+/g, " ").trim();
      const kind = props[prop];
      if (kind && validType(kind, value)) {
        const label =
          kind === "family" ? value.split(",")[0].replace(/["']/g, "") : value;
        type.add(kind, prop + ": " + label, px(value), file, line);
      }
      if (
        /(?:color|background|stroke|fill|^--)/i.test(prop) &&
        namedColors.test(value)
      )
        colors.add("literal", value, value, file, line);
    };
    if (file.endsWith(".css")) {
      const css = postcss.parse(source);
      css.walkAtRules("apply", (at) =>
        scan(file, at.params, at.source.start.line),
      );
      css.walkDecls((decl) => {
        // 정의한 역할을 화면 사용처로 잘못 집계하지 않는다.
        if (
          file === globalCss &&
          [":root", ".dark"].includes(decl.parent.selector) &&
          decl.prop.startsWith("--")
        )
          return;
        const line = decl.source.start.line;
        direct(decl.prop, decl.value, line);
        decl.value.split("\n").forEach((part, i) => scan(file, part, line + i));
      });
      continue;
    }
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
    function visit(node) {
      const owner = node.parent;
      if (
        ts.isStringLiteralLike(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node) ||
        ts.isNumericLiteral(node)
      ) {
        const line =
          ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
        const prop =
          ts.isPropertyAssignment(owner) ||
          ts.isJsxAttribute(owner) ||
          ts.isVariableDeclaration(owner)
            ? owner.name.getText(ast)
            : ts.isBinaryExpression(owner) &&
                ts.isPropertyAccessExpression(owner.left)
              ? owner.left.name.text
              : "";
        if (
          ts.isJsxAttribute(owner) &&
          /^(?:placeholder|title|alt|href|src|aria-label)$/.test(prop)
        )
          return;
        if (ts.isNumericLiteral(node)) {
          if (
            /^0x[\da-fA-F]{6}$/.test(node.getText(ast)) &&
            ts.isNewExpression(owner) &&
            /(?:Color|Light)$/.test(owner.expression.getText(ast))
          )
            scan(file, "#" + node.getText(ast).slice(2), line);
          else if (prop)
            direct(
              prop.replace(/[A-Z]/g, (s) => "-" + s.toLowerCase()),
              prop === "fontSize" || prop === "letterSpacing"
                ? node.text + "px"
                : node.text,
              line,
            );
        } else {
          node.text
            .split("\n")
            .forEach((part, i) => scan(file, part, line + i));
          if (prop)
            direct(
              prop.replace(/[A-Z]/g, (s) => "-" + s.toLowerCase()),
              node.text,
              line,
            );
        }
        const source = ts.isConditionalExpression(owner) ? owner.parent : owner;
        if (
          ts.isConditionalExpression(owner) &&
          ts.isVariableDeclaration(source) &&
          /color/i.test(source.name.getText(ast)) &&
          namedColors.test(node.text)
        )
          direct("color", node.text, line);
        if (ts.isTemplateTail(node)) {
          const target = owner.parent.parent;
          const family = node.text.match(
            /^(?:px|rem|em)\s+([\w\s",'-]+)$/,
          )?.[1];
          if (
            family &&
            ts.isBinaryExpression(target) &&
            ts.isPropertyAccessExpression(target.left) &&
            target.left.name.text === "font"
          )
            direct("font-family", family, line);
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(ast);
  }
  return {
    files: sources.size,
    primitives: Array.from(primitives, ([name, value]) => ({ name, value })),
    theme,
    colors: colors.rows(),
    type: type.rows(),
  };
}

export function readSources(dir = "src", sources = new Map()) {
  const entries = readdirSync(join(root, dir), { withFileTypes: true }).sort(
    (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
  );
  for (const entry of entries) {
    const file = dir + "/" + entry.name;
    if (file.endsWith("/admin/design-system") || entry.name === "generated")
      continue;
    if (entry.isDirectory()) readSources(file, sources);
    else if (
      entry.isFile() &&
      /\.(?:tsx?|css)$/.test(file) &&
      !/\.(?:generated|d)\.ts$/.test(file)
    ) {
      sources.set(file, readFileSync(join(root, file), "utf8"));
    }
  }
  return sources;
}

if (resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  const result = inventory(readSources());
  const json = JSON.stringify(result) + "\n";
  const path = join(root, out);
  if (process.argv.includes("--check")) {
    if (!existsSync(path) || readFileSync(path, "utf8") !== json) {
      console.error(
        "색상 및 글자 집계가 달라졌습니다. node scripts/designInventory.mjs 를 실행하세요.",
      );
      process.exitCode = 1;
    }
  } else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, json);
  }
  console.log({
    files: result.files,
    theme: result.theme.length,
    colors: result.colors.length,
    type: result.type.length,
  });
}
