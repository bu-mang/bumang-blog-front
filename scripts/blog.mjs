// Node 22.18+. node scripts/blog.mjs draft.md categoryId [thumbnail.png] [--publish]
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { JSDOM } from "jsdom";
import { parse } from "yaml";
import { publicDraftAccess } from "../src/utils/postVisibility.ts";
import {
  splitLinesIntoParagraphs,
  isEmptyParagraphMarker,
} from "../src/utils/markdownParagraphs.ts";

const args = process.argv.slice(2);
const [file, category, image] = args.filter((x) => x !== "--publish");
const [, header, body] =
  readFileSync(file, "utf8")
    .replaceAll("\r\n", "\n")
    .match(/^---\n([\s\S]*?)\n---\n([\s\S]+)$/) || [];
const frontmatter = parse(header);
const postAccess = publicDraftAccess(frontmatter);
const {
  title,
  previewText,
  thumbnailUrl,
  editSource = "unknown",
  agents = [],
  changeNote,
} = frontmatter;
if (
  !["manual", "ai_assisted", "ai_generated", "unknown"].includes(editSource) ||
  !Array.isArray(agents) ||
  agents.length > 10 ||
  agents.some((a) => typeof a !== "string" || !a.trim() || a.length > 50) ||
  (changeNote !== undefined &&
    (typeof changeNote !== "string" || changeNote.length > 500))
)
  throw Error("Invalid revision metadata");
if (!title || !previewText || !postAccess || !/^[1-9]\d*$/.test(category))
  throw Error("Expected a fully public draft and category ID");
const { window } = new JSDOM();
for (const key of [
  "window",
  "document",
  "DOMParser",
  "Node",
  "HTMLElement",
  "Element",
  "DocumentFragment",
  "MutationObserver",
  "getComputedStyle",
])
  globalThis[key] = window[key];
const { BlockNoteEditor, BlockNoteSchema, createCodeBlockSpec } = await import(
  "@blocknote/core"
);
const { codeBlockOptions } = await import("@blocknote/code-block");
const schema = BlockNoteSchema.create().extend({
  blockSpecs: {
    codeBlock: createCodeBlockSpec({
      ...codeBlockOptions,
      defaultLanguage: "typescript",
    }),
  },
});
const editor = BlockNoteEditor.create({ schema });
const blocks = editor.tryParseMarkdownToBlocks(
  splitLinesIntoParagraphs(body.trim()),
);
for (const b of blocks) {
  if (
    b.type === "paragraph" &&
    b.content.length === 1 &&
    isEmptyParagraphMarker(b.content[0].text ?? "")
  )
    b.content = [];
}
const count = (type) => blocks.filter((b) => b.type === type).length;
if (
  !blocks.length ||
  count("codeBlock") * 2 !== (body.match(/^```/gm) || []).length ||
  count("table") !== (body.match(/^\|\s*:?-{3}/gm) || []).length
)
  throw Error("Check code blocks and tables");
const hash = createHash("sha256").update(title).digest("hex");
const dto = {
  title,
  editSource,
  agents,
  changeNote,
  previewText,
  categoryId: Number(category),
  tagIds: [],
  postAccess,
  blockAudienceMap: {},
  thumbnailUrl: thumbnailUrl || undefined,
  content: JSON.stringify(blocks),
  clientRequestId: hash.replace(
    /^(.{8})(.{4}).(.{3}).(.{3})(.{12}).*$/,
    "$1-$2-5$3-8$4-$5",
  ),
};
console.log(
  title,
  blocks.length,
  count("heading"),
  count("table"),
  blocks.filter((b) => b.type === "codeBlock").map((b) => b.props.language),
);
if (args.includes("--publish")) {
  const png = image ? readFileSync(image) : null;
  if (png && png.toString("hex", 0, 8) !== "89504e470d0a1a0a")
    throw Error("Expected PNG");
  const space = process.env.BLOG_EGO_SPACE;
  if (!space)
    throw Error(
      "Set BLOG_EGO_SPACE to an active logged-in Ego space with bumang.xyz open in p1",
    );
  const script = `
 const task=await useTaskSpace(${JSON.stringify(space)})
 const page=task.page("p1")
 if(new URL(await page.url()).origin!=="https://bumang.xyz") throw Error("Wrong origin")
 console.log(await page.evaluate(${publish.toString()},${JSON.stringify({ dto, png: png?.toString("base64") })}))
 `;
  const result = spawnSync("ego-browser", ["nodejs"], {
    input: script,
    encoding: "utf8",
  });
  if (result.error) throw result.error;
  console.log(result.stdout, result.stderr);
  process.exitCode = result.status ?? 1;
}

async function publish({ dto, png }) {
  async function api(path, data) {
    const res = await fetch("https://api.bumang.xyz/" + path, {
      credentials: "include",
      ...(data
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          }
        : {}),
    });
    if (!res.ok) throw Error(path + " " + res.status);
    return res.json();
  }
  const menu = await api("categories/groups/menu");
  if (!menu.some((g) => g.categories.some((c) => c.id === dto.categoryId)))
    throw Error("Invalid category");
  const recent = await api("posts");
  if (recent.data.some((p) => p.title === dto.title))
    throw Error("Already published");
  if (png) {
    const { url, publicUrl } = await api("s3/presigned-url", {
      filename: dto.clientRequestId + ".png",
      mimetype: "image/png",
    });
    const upload = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "image/png" },
      body: Uint8Array.from(atob(png), (c) => c.charCodeAt(0)),
    });
    if (!upload.ok) throw Error("Thumbnail upload " + upload.status);
    dto.thumbnailUrl = publicUrl;
  }
  const post = await api("posts", dto);
  return { id: post.id, title: post.title };
}
