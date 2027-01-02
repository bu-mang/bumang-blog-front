import type { GroupType, TagType } from "@/types";

export function demoData(ko: boolean) {
  const samples = [
    { label: "Frontend", slug: "frontend", categories: ["React", "CSS"] },
    { label: "Backend", slug: "backend", categories: ["API", "PostgreSQL"] },
    {
      label: ko ? "일상" : "Life",
      slug: "life",
      categories: ko ? ["여행", "기록"] : ["Travel", "Journal"],
    },
  ];
  const groupLists: GroupType[] = samples.map(
    ({ label, slug, categories }, i) => ({
      id: i + 1,
      label,
      slug,
      totalPostsCount: 0,
      categories: categories.map((name, k) => ({
        id: i * 10 + k + 1,
        label: name,
        slug: slug + "-" + k,
        order: String(k),
      })),
    }),
  );
  const tagLists: TagType[] = groupLists.flatMap(
    ({ id, label, slug, categories }) =>
      categories.map((c) => ({
        id: c.id,
        title: c.label,
        slug: c.slug,
        group: { id, label, slug },
      })),
  );
  const audience = {
    isLoading: false,
    groups: (ko ? ["친구", "동료"] : ["Friends", "Colleagues"]).map(
      (name, i) => ({
        id: i + 1,
        name,
        isActive: true,
      }),
    ),
  };
  return { groupLists, tagLists, audience };
}

// 체험 화면이 만든 이미지 주소만 허용한다. 복사된 외부 URL도 조회하지 않는다.
export function demoImages() {
  const urls = new Set<string>();
  return {
    add(file: File) {
      if (
        !/^image\/(png|jpeg|gif|webp|avif)$/i.test(file.type) ||
        !file.size ||
        file.size > 10 * 1024 * 1024
      )
        return;
      const url = URL.createObjectURL(file);
      urls.add(url);
      return url;
    },
    owns(url: string) {
      return urls.has(url);
    },
    clear() {
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    },
  };
}
