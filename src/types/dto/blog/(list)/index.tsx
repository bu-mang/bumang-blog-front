import { TagCompactType } from "@/types/tag";
import { RoleType } from "@/types/user";
import type { DraftStatus } from "@/services/api/blog/drafts";
import type { AccessLevel, PostVisibilityFlags } from "@/utils/postVisibility";

export interface PaginatedResponseDto<T> {
  totalCount: number;
  pageSize: number;
  currentPage: number;
  totalPages: number;
  data: T[];

  subject?: string;
}

/** 글 목록 필터. 전부 slug다 (예전 id 필터는 쓰지 않는다). */
export interface PostListFilter {
  group?: string;
  category?: string;
  tag?: string | string[];
  type?: string;
}

export interface PostListItemType {
  id: number;
  draftStatus?: DraftStatus | null;
  /** 서버가 이번 독자에게 허용한 항목. 이전 응답은 제목·미리보기 마스킹을 유지한다. */
  visibility?: PostVisibilityFlags;
  seriesCount?: number | null;
  seriesId?: number | null;
  seriesTitle?: string | null;
  seriesSlug?: string | null;
  episode?: number | null;
  title: string;
  previewText: string;
  contentUpdatedAt?: string | null;
  createdAt: string | null;
  categoryLabel: string | null;
  categoryId: number | null;
  /** 필터 링크용 (?category=) */
  categorySlug: string | null;
  groupLabel: string | null;
  groupId: number | null;
  /** 필터 링크·기본 썸네일용 (?group=) */
  groupSlug: string | null;
  tags: TagCompactType[];
  author: string;
  authorRole: RoleType | null;
  thumbnailUrl: string | null;
  bodyLevel: AccessLevel;
  score?: number;
  view?: number | null;
}
