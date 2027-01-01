// Node 22.18+. node scripts/blog.mjs draft.md [categoryId] [thumbnail.png] [--publish] [--reviewed-excerpts]
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { prepareDraft } from "./blog-draft.mjs";
import { publish } from "./blog-publish.mjs";

const args = process.argv.slice(2);
const flags = args.filter((x) => x.startsWith("--"));
if (
  flags.some(
    (x) => !["--publish", "--reviewed-excerpts", "--dry-run"].includes(x),
  ) ||
  new Set(flags).size !== flags.length ||
  (flags.includes("--publish") && flags.includes("--dry-run"))
)
  throw Error("발행 옵션을 확인하세요.");
const files = args.filter((x) => !x.startsWith("--"));
const file = files.shift();
const categoryId = /^[1-9]\d*$/.test(files[0])
  ? Number(files.shift())
  : undefined;
const image = files.shift();
if (
  !file ||
  files.length ||
  (image && !image.endsWith(".png")) ||
  (categoryId !== undefined && !Number.isSafeInteger(categoryId))
)
  throw Error(
    "node scripts/blog.mjs draft.md [categoryId] [thumbnail.png] [--publish]",
  );
const { summary, review, ...draft } = await prepareDraft(
  readFileSync(file, "utf8"),
  { categoryId, hasImage: !!image },
);
const png = image ? readFileSync(image) : null;
if (png && png.toString("hex", 0, 8) !== "89504e470d0a1a0a")
  throw Error("Expected PNG");
const { group, category, tags, series } = draft.taxonomy;
console.log(
  JSON.stringify(
    {
      group,
      category,
      categoryId,
      tagCount: tags.length,
      episode: series?.episode,
      ...summary,
      review,
    },
    null,
    2,
  ),
);
if (flags.includes("--publish")) {
  if (review.length && !flags.includes("--reviewed-excerpts"))
    throw Error(
      "본문보다 넓게 보이는 항목과 제한 문단의 노출을 검토한 뒤 --reviewed-excerpts를 지정하세요.",
    );
  const space = process.env.BLOG_EGO_SPACE;
  if (!space)
    throw Error(
      "Set BLOG_EGO_SPACE to an active logged-in Ego space with bumang.xyz open in p1",
    );
  const script = [
    "const task=await useTaskSpace(" + JSON.stringify(space) + ")",
    'const page=task.page("p1")',
    'if(new URL(await page.url()).origin!=="https://bumang.xyz") throw Error("Wrong origin")',
    "const result=await page.evaluate(" +
      publish.toString() +
      "," +
      JSON.stringify({ ...draft, png: png?.toString("base64") }) +
      ")",
    'console.log("BLOG_VERIFIED "+result.id)',
  ].join("\n");
  const result = spawnSync("ego-browser", ["nodejs"], {
    input: script,
    encoding: "utf8",
  });
  if (result.error) throw result.error;
  // Ego의 원본 오류에 원고/서명 URL이 포함될 수 있으므로 정해진 메시지만 노출한다.
  const receipt = result.stdout?.match(/^BLOG_VERIFIED (\d+)$/m);
  if (result.status !== 0 || !receipt) {
    const error = (result.stderr || "").match(
      /Error: ([가-힣a-zA-Z0-9 .\/]+)$/m,
    );
    throw Error(
      "발행 확인 실패. 재시도 전 게시 목록과 권한을 확인하세요. " +
        (error?.[1] ?? ""),
    );
  }
  console.log("발행 및 권한 대조 완료", receipt[1]);
}
