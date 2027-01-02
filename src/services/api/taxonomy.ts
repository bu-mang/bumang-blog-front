import { END_POINTS } from "@/constants/api/endpoints";
import ClientInstance from "@/services/lib/axios";

export type Kind = "group" | "category" | "tag";

type OrderedLabel = { id: number; label: string; slug: string; order: number };
type Usage = { title: string; categoryId: number | null; tagIds: number[] };

export type Taxonomy = {
  version: string;
  groups: OrderedLabel[];
  categories: (OrderedLabel & { groupId: number | null })[];
  tags: { id: number; title: string; slug: string; groupId: number | null }[];
  posts: (Usage & { id: number; deleted: boolean })[];
  drafts: (Usage & { id: string; groupId: number | null })[];
  references: {
    kind: Kind;
    id: number;
    revisions: number;
    checkpoints: number;
  }[];
};

export type Move = {
  kind: "category" | "tag";
  id: number;
} & ({ groupId: number } | { targetId: number | null });

export type Change =
  | {
      action: "create" | "update";
      kind: Kind;
      id?: number;
      name: string;
      slug?: string;
      groupId?: number | null;
    }
  | {
      action: "reorder";
      kind: "group" | "category";
      groupId?: number;
      orderedIds: number[];
    }
  | {
      action: "delete";
      kind: Kind;
      id: number;
      targetId?: number | null;
      moves?: Move[];
      groupId?: number;
    };

export async function getTaxonomy(signal: AbortSignal) {
  const { data } = await ClientInstance.get<Taxonomy>(
    END_POINTS.ADMIN_TAXONOMY,
    { signal },
  );
  return data;
}

export async function changeTaxonomy(change: Change & { version: string }) {
  const { data } = await ClientInstance.post<Taxonomy>(
    END_POINTS.ADMIN_TAXONOMY,
    change,
  );
  return data;
}
