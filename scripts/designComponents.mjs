// 컴포넌트 모듈의 사용처를 집계한다. 배럴 재수출은 원 선언으로 따라간다.
import ts from "typescript";
import { readFileSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const dest = resolve(root, "src/app/[locale]/admin/design-system/modules.json");
const paths = ts.sys
  .readDirectory(resolve(root, "src"), [".ts", ".tsx"])
  .filter((f) => !f.includes("/admin/design-system/") && !f.endsWith(".d.ts"));
const program = ts.createProgram(paths, {
  baseUrl: root,
  paths: { "@/*": ["src/*"] },
  jsx: ts.JsxEmit.Preserve,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  noLib: true,
  types: [],
  skipLibCheck: true,
  // 소스의 자체 import만 필요하다.
  noResolve: true,
});
const checker = program.getTypeChecker();
const modules = new Map();
for (const path of paths) {
  const src = program.getSourceFile(path);
  if (!src || !path.includes("/src/components/") || !path.endsWith(".tsx"))
    continue;
  // import 후 그대로 내보내는 색인은 부품 수에 포함하지 않는다.
  if (
    !src.statements.some(
      (n) =>
        ts.isFunctionDeclaration(n) ||
        ts.isVariableStatement(n) ||
        ts.isClassDeclaration(n) ||
        ts.isExportAssignment(n),
    )
  )
    continue;
  modules.set(path, new Set());
}

for (const path of paths) {
  const file = program.getSourceFile(path);
  if (
    !file ||
    (!modules.has(path) &&
      path.includes("/src/components/") &&
      /\/index\.tsx?$/.test(path))
  )
    continue;
  for (const stmt of file.statements) {
    if (
      !ts.isImportDeclaration(stmt) ||
      !stmt.importClause ||
      stmt.importClause.isTypeOnly
    )
      continue;
    const { name, namedBindings } = stmt.importClause;
    const locals = name ? [name] : [];
    if (namedBindings && ts.isNamedImports(namedBindings))
      for (const entry of namedBindings.elements)
        if (!entry.isTypeOnly) locals.push(entry.name);
    if (namedBindings && ts.isNamespaceImport(namedBindings))
      locals.push(namedBindings.name);
    for (const local of locals) {
      const symbol = checker.getSymbolAtLocation(local);
      if (!symbol || !(symbol.flags & ts.SymbolFlags.Alias)) continue;
      const source = checker
        .getAliasedSymbol(symbol)
        .valueDeclaration?.getSourceFile().fileName;
      if (source && source !== path)
        modules.get(source)?.add(relative(root, path));
    }
  }
}
const output = Array.from(modules, ([path, refs]) => ({
  path: relative(resolve(root, "src/components"), path),
  count: refs.size,
  files: [...refs].sort().slice(0, 3),
})).sort((a, b) => b.count - a.count || (a.path < b.path ? -1 : 1));
if (!output.some((x) => x.path === "ui/button.tsx" && x.count > 0))
  throw Error("버튼 사용처를 확인하지 못했습니다.");
const text = JSON.stringify(output, null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (readFileSync(dest, "utf8") !== text)
    throw Error(
      "컴포넌트 목록이 달라졌습니다. npm run design:inventory 실행 후 확인하세요.",
    );
} else writeFileSync(dest, text);
console.log("컴포넌트 모듈", output.length, "개");
