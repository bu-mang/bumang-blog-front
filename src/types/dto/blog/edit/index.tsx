import type { EditSource } from "@/utils/postRevisions";
import { RoleType } from "@/types/user";
import type { PostVisibility } from "@/utils/postVisibility";

export type SeriesEntry = {
  seriesId: number;
  seriesTitle: string;
  seriesSlug: string;
} & (
  | { id: number; title: string; episode: number }
  | { id: null; title: null; episode: null }
);

export interface CreatePostDto {
  /** 생략하면 기존 소속 유지. null은 명시적 해제. */
  seriesSlug?: string | null;
  seriesTitle?: string;
  seriesOrder?: number[];
  seriesBaseOrder?: number[];
  title: string;
  content: string;
  previewText: string;
  categoryId: number;
  tagIds: number[];
  thumbnailUrl?: string | null;
  editVersion?: number;
  newEdition?: boolean;
  restoredFromId?: number;
  restoreReviewed?: boolean;
  changeNote?: string;
  editSource?: EditSource;
  agents?: string[];
  readPermission: RoleType | null;
  postVisibility: PostVisibility;
  /** 생성 요청 멱등 키(UUID). 재시도 시 중복 생성을 막기 위해 사용 */
  clientRequestId?: string;
  /** BlockNote block.id → groupId[] 매핑. 키 없거나 빈 배열이면 공개. */
  blockAudienceMap?: Record<string, number[]>;
}

export interface CreatePreSignedUrlResponseDto {
  key: string;
  publicUrl: string;
  url: string;
}

export interface UploadExternalImageDto {
  imageUrl: string;
  filename?: string;
}

export interface UploadExternalImageResponseDto {
  publicUrl: string;
  key: string;
  originalUrl: string;
}
