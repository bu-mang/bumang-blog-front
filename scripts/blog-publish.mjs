// Ego의 page.evaluate에 넘기는 함수라 외부 모듈을 참조하지 않는다.
export async function publish({ dto, taxonomy, audiences, png }) {
  async function api(path, data) {
    const res = await fetch("https://api.bumang.xyz/" + path, {
      credentials: "include",
      cache: "no-store",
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
  function one(rows, what) {
    if (
      rows.length !== 1 ||
      !Number.isSafeInteger(rows[0].id) ||
      rows[0].id < 1
    )
      throw Error(what + " 선택이 없거나 모호합니다.");
    return rows[0];
  }
  const matches = (row, value) => row.slug === value || row.label === value;
  const menu = await api("categories/groups/menu");
  const choices = menu
    .filter((g) => !taxonomy.group || matches(g, taxonomy.group))
    .flatMap((g) =>
      g.categories
        .filter(
          (c) =>
            matches(c, taxonomy.category) &&
            (taxonomy.categoryId === undefined || c.id === taxonomy.categoryId),
        )
        .map((c) => ({ id: c.id, type: g.slug === "life" ? "life" : "dev" })),
    );
  const category = one(choices, "카테고리");
  if (taxonomy.type && category.type !== taxonomy.type)
    throw Error("글 유형과 분류가 다릅니다.");
  dto.categoryId = category.id;
  const tags = taxonomy.tags.length ? await api("tags") : [];
  dto.tagIds = taxonomy.tags.map(
    (name) =>
      one(
        tags.filter((t) => t.title === name || t.slug === name),
        "태그",
      ).id,
  );
  if (new Set(dto.tagIds).size !== dto.tagIds.length)
    throw Error("태그가 중복됩니다.");

  const groups = Object.keys(audiences).length ? await api("user-groups") : [];
  dto.blockAudienceMap = Object.fromEntries(
    Object.entries(audiences).map(([id, slugs]) => [
      id,
      slugs.map((slug) => {
        const group = one(
          groups.filter((g) => g.slug === slug),
          "열람 그룹",
        );
        if (group.isActive !== true) throw Error("비활성 열람 그룹입니다.");
        return group.id;
      }),
    ]),
  );

  const series = taxonomy.series;
  if (series) {
    const list = (await api("posts/series")).filter(
      (row) => row.seriesSlug === series.slug,
    );
    if (list.some((row) => row.seriesTitle !== series.title))
      throw Error("기존 시리즈의 제목이 다릅니다.");
    const rows = list.filter((row) => row.id !== null);
    if (
      rows.length + 1 !== series.episode ||
      rows.some((r, i) => r.episode !== i + 1 || r.title === dto.title)
    )
      throw Error("시리즈의 다음 회차와 중복 여부를 확인하세요.");
    dto.seriesSlug = series.slug;
    if (!list.length) dto.seriesTitle = series.title;
    dto.seriesBaseOrder = rows.map((row) => row.id);
    dto.seriesOrder = [...dto.seriesBaseOrder, 0];
  }
  const recent = await api("posts");
  if (recent.data.some((p) => p.title === dto.title))
    throw Error("이미 발행한 제목입니다.");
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
  if (!Number.isSafeInteger(post.id))
    throw Error("발행 응답의 글 ID를 확인하세요.");
  // 멱등 재요청은 이미 있던 원고를 반환할 수 있어 저장된 권한까지 확인한다.
  const saved = await api("posts/" + post.id);
  const map = saved.blockAudienceMap;
  const sameIds = (a, b) =>
    Array.isArray(b) &&
    a.length === b.length &&
    a.every((id) => b.includes(id));
  if (
    !Object.entries(dto.postAccess).every(
      ([field, value]) => saved.postAccess?.[field] === value,
    ) ||
    !map ||
    Object.keys(map).length !== Object.keys(dto.blockAudienceMap).length ||
    !Object.entries(dto.blockAudienceMap).every(([id, ids]) =>
      sameIds(ids, map[id]),
    ) ||
    saved.category?.id !== dto.categoryId ||
    !sameIds(
      dto.tagIds,
      saved.tags?.map((t) => t.id),
    ) ||
    (saved.seriesSlug ?? null) !== (series?.slug ?? null) ||
    (series && saved.episode !== series.episode)
  )
    throw Error(
      "발행 응답과 저장된 권한 또는 분류가 다릅니다. 재시도 전에 글 " +
        post.id +
        "을 확인하세요.",
    );
  return { id: post.id, verified: true };
}
