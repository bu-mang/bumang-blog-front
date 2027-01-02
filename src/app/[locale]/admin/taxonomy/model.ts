import type { Kind, Taxonomy, Change, Move } from "@/services/api/taxonomy";

export const labels = { group: "그룹", category: "카테고리", tag: "태그" };
export type Item = {
  kind: Kind;
  id: number;
  groupId: number | null;
  name: string;
  slug: string;
  posts: Taxonomy["posts"];
  drafts: Taxonomy["drafts"];
  revisions: number;
  checkpoints: number;
};

export type Catalog = Record<Kind, Item[]>;

export function indexTaxonomy(data: Taxonomy): Catalog {
  const entries = new Map<string, Item>();
  function item(
    kind: Kind,
    id: number,
    name: string,
    slug: string,
    groupId: number | null = null,
  ) {
    const entry: Item = {
      kind,
      id,
      name,
      slug,
      groupId,
      posts: [],
      drafts: [],
      revisions: 0,
      checkpoints: 0,
    };
    entries.set(kind + id, entry);
    return entry;
  }
  const byOrder = (a: { order: number }, b: { order: number }) =>
    a.order - b.order;
  const group = [...data.groups]
    .sort(byOrder)
    .map((g) => item("group", g.id, g.label, g.slug));
  const category = [...data.categories]
    .sort(byOrder)
    .map((c) => item("category", c.id, c.label, c.slug, c.groupId));
  const tag = data.tags.map((t) =>
    item("tag", t.id, t.title, t.slug, t.groupId),
  );

  // 하나의 글에 같은 그룹의 카테고리와 여러 태그가 함께 달려도 한 번만 센다.
  for (const row of [...data.posts, ...data.drafts]) {
    const used = new Set<Item | undefined>();
    if ("groupId" in row) used.add(entries.get("group" + row.groupId));
    used.add(entries.get("category" + row.categoryId));
    for (const id of row.tagIds) used.add(entries.get("tag" + id));
    for (const child of used) {
      if (!child) continue;
      if (child.groupId !== null)
        used.add(entries.get("group" + child.groupId));
      if ("groupId" in row) child.drafts.push(row);
      else child.posts.push(row);
    }
  }
  for (const ref of data.references) {
    const entry = entries.get(ref.kind + ref.id);
    if (entry) {
      entry.revisions = ref.revisions;
      entry.checkpoints = ref.checkpoints;
    }
  }
  return { group, category, tag };
}

export function usage(item: Item) {
  return `글 ${item.posts.length}개 · 원고 ${item.drafts.length}개`;
}

export function reorder(
  items: Item[],
  from: number,
  to: number,
): Change | null {
  const source = items[from];
  if (!source || !items[to] || from === to || source.kind === "tag")
    return null;
  if (items.some((i) => i.kind !== source.kind || i.groupId !== source.groupId))
    return null;
  if (source.kind === "category" && source.groupId === null) return null;
  const orderedIds = items.map((i) => i.id);
  orderedIds.splice(from, 1);
  orderedIds.splice(to, 0, source.id);
  return {
    action: "reorder",
    kind: source.kind,
    ...(source.groupId !== null && { groupId: source.groupId }),
    orderedIds,
  };
}

// 그룹 삭제 시 같은 숫자 ID를 가진 카테고리와 태그의 결정을 따로 보관한다.
export function keyOf(item: Item) {
  return item.kind + item.id;
}

export function childrenOf(catalog: Catalog, group: Item) {
  return [...catalog.category, ...catalog.tag].filter(
    (item) => item.groupId === group.id,
  );
}

export function unassignedDrafts(group: Item) {
  return group.drafts.filter(
    (d) => d.groupId === group.id && d.categoryId === null,
  );
}

export function mergeTargets(catalog: Catalog, source: Item, group?: Item) {
  return catalog[source.kind].filter(
    (t) =>
      t.id !== source.id &&
      (t.kind === "tag" || t.groupId !== null) &&
      (!group || t.groupId !== group.id),
  );
}

export function groupDeletion(
  catalog: Catalog,
  group: Item,
  selections: Record<string, string>,
): Change | null {
  const groupId = catalog.group.find(
    (g) => g.id !== group.id && keyOf(g) === selections.drafts,
  )?.id;
  if (unassignedDrafts(group).length > 0 && groupId === undefined) return null;
  const moves: Move[] = [];
  for (const child of childrenOf(catalog, group)) {
    const { kind, id } = child;
    if (kind === "group") return null;
    const value = selections[keyOf(child)];
    if (kind === "tag" && value === "remove") {
      moves.push({ kind, id, targetId: null });
      continue;
    }
    const toGroup = catalog.group.find(
      (g) => g.id !== group.id && keyOf(g) === value,
    );
    if (toGroup) {
      moves.push({ kind, id, groupId: toGroup.id });
      continue;
    }
    const merge = mergeTargets(catalog, child, group).find(
      (t) => keyOf(t) === value,
    );
    if (!merge) return null;
    moves.push({ kind, id, targetId: merge.id });
  }
  return {
    action: "delete",
    kind: "group",
    id: group.id,
    moves,
    ...(groupId !== undefined && { groupId }),
  };
}

export function deleteItem(
  catalog: Catalog,
  source: Item,
  target: string,
): Change | null {
  const { kind, id } = source;
  if (kind === "group") return null;
  if (kind === "tag" && target === "remove")
    return { action: "delete", kind, id, targetId: null };
  if (
    kind === "category" &&
    !source.posts.length &&
    !source.drafts.length &&
    target === "remove"
  )
    return { action: "delete", kind, id };
  const merge = mergeTargets(catalog, source).find((t) => keyOf(t) === target);
  if (!merge) return null;
  return { action: "delete", kind, id, targetId: merge.id };
}
