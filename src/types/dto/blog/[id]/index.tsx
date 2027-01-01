import type { DraftStatus } from "@/services/api/blog/drafts";
import type {
  AccessLevel,
  PostAccess,
  PostVisibilityFlags,
} from "@/utils/postVisibility";

export interface PostDetailResponseDto {
  id: number;
  draftStatus?: DraftStatus | null;
  currentEdition: number;
  currentRevision?: number;
  editVersion?: number;
  seriesId?: number | null;
  seriesTitle?: string | null;
  seriesSlug?: string | null;
  episode?: number | null;
  title: string;
  content: string;
  previewText: string;
  contentUpdatedAt?: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  authorNickname: string;
  bodyLevel: AccessLevel;
  visibility?: PostVisibilityFlags;
  /** 로그인 여부와 무관하게 공유 카드와 검색에 허용되는 항목. */
  publicVisibility?: PostVisibilityFlags;
  postAccess?: PostAccess;
  /** block.id → groupId[]. 작성자/owner에게만 응답에 포함된다 (편집용). */
  blockAudienceMap?: Record<string, number[]>;
  /** block.id → group name[]. 모든 viewer에게 옴 (블러 옆 자물쇠 라벨용).
   *  owner: 전체 블록. 비-owner: 본인이 마스킹당한 블록만. */
  blockAudienceLabels?: Record<string, string[]>;
  /** 마스킹된 블록의 BlockNote id 목록 (프론트에서 블러 적용용) */
  maskedBlockIds: string[];
  thumbnailUrl: string | null;
  views: number | null;
  likes: number;
  category: {
    id: number;
    label: string;
    slug: string;
  } | null;
  group: {
    id: number;
    label: string;
    slug: string;
  } | null;
  tags: {
    id: number;
    label: string;
    slug: string;
  }[];
}
