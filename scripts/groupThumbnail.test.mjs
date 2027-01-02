import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { publicMetadataPost } from "../src/utils/blogSeo.ts";
import {
  groupThumbnailKey,
  postShareImage,
} from "../src/utils/groupThumbnail.ts";

const groups = [
  ["frontend", "frontend"],
  ["backend", "backend"],
  ["database", "database"],
  ["devops", "devops"],
  ["programming-language", "programmingLanguage"],
  ["ai", "ai"],
  ["computer-science", "computerScience"],
  ["game-dev", "gameDev"],
  ["life", "life"],
];

const post = {
  title: "글 제목",
  bodyLevel: "public",
  group: { slug: "database", label: "다른 이름" },
  thumbnailUrl: null,
  publicVisibility: {
    listed: true,
    title: true,
    category: true,
    thumbnail: true,
  },
};

test("분류가 없거나 미등록이면 특정 그룹을 표시하지 않는다", () => {
  for (const slug of [null, undefined, "", "constructor", "project", "new"]) {
    assert.equal(groupThumbnailKey(slug), "blog");
  }
});

test("공유 미리보기는 지정 이미지와 공개 범위를 우선한다", () => {
  const thumbnailUrl = "https://example.com/custom.png";
  const share = (fields, visibility) =>
    postShareImage(
      publicMetadataPost({
        ...post,
        ...fields,
        publicVisibility: { ...post.publicVisibility, ...visibility },
      }),
    );
  assert.deepEqual(share({ thumbnailUrl }), {
    url: thumbnailUrl,
    alt: post.title,
  });
  assert.equal(share({}, { category: false }).url, "/bumangRoute53.png");
  assert.equal(
    share({ thumbnailUrl }, { thumbnail: false }).url,
    "/bumangRoute53.png",
  );
  assert.equal(share({ thumbnailUrl }, { category: false }).url, thumbnailUrl);
  assert.equal(share().url, "/og/database.jpg");
});

for (const [slug, key] of [...groups, ["new-group", "blog"]]) {
  test(`${slug} 목록·본문·공유 이미지의 키와 규격`, async () => {
    assert.equal(groupThumbnailKey(slug), key);
    const share = postShareImage(
      publicMetadataPost({ ...post, group: { slug } }),
    );
    assert.deepEqual(share, {
      url: `/og/${key}.jpg`,
      width: 1200,
      height: 675,
      alt: post.title,
    });
    for (const [path, format, width, height] of [
      [`src/assets/thumbnails/asBlogItem/${key}.webp`, "webp", 960, 540],
      [`src/assets/thumbnails/compressed/${key}.webp`, "webp", 1440, 810],
      [`public${share.url}`, "jpeg", 1200, 675],
    ]) {
      const file = fileURLToPath(new URL(`../${path}`, import.meta.url));
      const meta = await sharp(file).metadata();
      assert.deepEqual(
        [meta.format, meta.width, meta.height],
        [format, width, height],
      );
    }
  });
}
