import type { PostListItemType } from "@/types/dto/blog/(list)";
import type { DraftStatus } from "@/services/api/blog/drafts";
import type { PostDetailResponseDto } from "@/types/dto/blog/[id]";
import type { Revision } from "@/utils/postRevisions";

export const accessLevels = ["public", "guest", "member", "host"] as const;
export const visibilityPresets = [
  "public",
  "info",
  "masked",
  "hidden",
] as const;
export const visibilityFields = [
  "preview",
  "title",
  "thumbnail",
  "tags",
  "category",
  "date",
  "views",
  "listed",
] as const;
export const accessRows = ["body", ...visibilityFields] as const;

type Preset = (typeof visibilityPresets)[number];
type Field = (typeof visibilityFields)[number];
export type AccessRow = (typeof accessRows)[number];
export type AccessLevel = (typeof accessLevels)[number];
export type PostAccess = Record<AccessRow, AccessLevel>;
export type PostVisibilityFlags = Record<Field, boolean>;

function uniformAccess(level: AccessLevel): PostAccess {
  return {
    listed: level,
    body: level,
    title: level,
    preview: level,
    thumbnail: level,
    tags: level,
    category: level,
    date: level,
    views: level,
  };
}

const presets: Record<Preset, PostAccess> = {
  public: uniformAccess("public"),
  info: { ...uniformAccess("public"), body: "guest" },
  masked: {
    ...uniformAccess("public"),
    body: "member",
    title: "member",
    preview: "member",
  },
  hidden: uniformAccess("host"),
};

export function visibilityPreset(preset: Preset) {
  return { ...presets[preset] };
}

export function currentPreset(value: PostAccess) {
  return (
    visibilityPresets.find((preset) =>
      accessRows.every((key) => presets[preset][key] === value[key]),
    ) ?? "custom"
  );
}

export function isAccessLevel(value: unknown): value is AccessLevel {
  return accessLevels.some((level) => level === value);
}

export function canReadLevel(viewer: AccessLevel, minimum: AccessLevel) {
  return accessLevels.indexOf(viewer) >= accessLevels.indexOf(minimum);
}

export function effectiveLevel(value: PostAccess, field: AccessRow) {
  return canReadLevel(value[field], value.listed) ? value[field] : value.listed;
}

export function canSetLevel(
  role: string | null,
  field: AccessRow,
  level: AccessLevel,
) {
  if (role === "guest")
    return level === "guest" || (field !== "body" && level === "public");
  if (role === "member") return level !== "host";
  return role === "host";
}

export function canAssignAccess(
  role: string | null,
  value: PostAccess,
  original?: PostAccess,
) {
  return accessRows.every((field) => {
    // 과거 게스트가 전체 공개로 발행한 글은 그 범위를 유지한 채 수정할 수 있다.
    if (
      role === "guest" &&
      field === "body" &&
      value.body === "public" &&
      original?.body === "public" &&
      canReadLevel(
        effectiveLevel(value, field),
        effectiveLevel(original, field),
      )
    )
      return true;
    return canSetLevel(role, field, value[field]);
  });
}

export function widerThanBody(
  value: PostAccess,
  field: "preview" | "thumbnail",
) {
  return !canReadLevel(
    effectiveLevel(value, field),
    effectiveLevel(value, "body"),
  );
}

export function needsExcerptReview(
  value: PostAccess,
  field: "preview" | "thumbnail",
  original: PostAccess | undefined,
  contentChanged: boolean,
) {
  if (!widerThanBody(value, field)) return false;
  if (!original || contentChanged) return true;
  return !canReadLevel(
    effectiveLevel(value, field),
    effectiveLevel(original, field),
  );
}

// API·임시저장·발행 파일 경계. 잘못된 값이나 형식 혼용은 권한 기본값으로 덮지 않는다.
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function isPostAccess(value: unknown): value is PostAccess {
  return (
    record(value) &&
    Object.keys(value).length === accessRows.length &&
    accessRows.every((field) => isAccessLevel(value[field]))
  );
}

function legacyBody(value: unknown): AccessLevel | undefined {
  if (value === null) return "public";
  return value !== "public" && isAccessLevel(value) ? value : undefined;
}

function legacyAccess(
  body: AccessLevel,
  settings: unknown,
): PostAccess | undefined {
  const next = uniformAccess(body);
  if (settings === undefined) {
    // 항목별 권한 도입 전에는 본문을 못 읽는 독자에게 제목과 소개만 가렸다.
    return { ...presets.public, body, title: body, preview: body };
  }
  if (
    !record(settings) ||
    Object.keys(settings).length !== visibilityFields.length + 1
  )
    return;
  if ("version" in settings) {
    if (settings.version !== 2) return;
    for (const key of visibilityFields) {
      const level = settings[key];
      if (!isAccessLevel(level)) return;
      next[key] = level;
    }
    return next;
  }
  const preset = settings.preset;
  if (
    preset !== "custom" &&
    preset !== "info" &&
    preset !== "masked" &&
    preset !== "hidden"
  )
    return;
  for (const key of visibilityFields) {
    const flag = settings[key];
    if (
      typeof flag !== "boolean" ||
      (preset !== "custom" && flag !== (presets[preset][key] === "public"))
    )
      return;
    // v1은 본문 열람자에게 모든 정보를 보여줬고 목록을 숨기면 다른 플래그도 무효였다.
    if (settings.listed && flag) next[key] = "public";
  }
  return next;
}

export function restorePostAccess(
  source: unknown,
  fallback?: PostAccess,
): PostAccess | undefined {
  if (!record(source) || "readPermisson" in source) return;
  if ("postAccess" in source) {
    if (
      "readPermission" in source ||
      "postVisibility" in source ||
      !isPostAccess(source.postAccess)
    )
      return;
    if (
      "bodyLevel" in source &&
      source.bodyLevel !== effectiveLevel(source.postAccess, "body")
    )
      return;
    return { ...source.postAccess };
  }
  if ("bodyLevel" in source) return;
  if (!("readPermission" in source) && !("postVisibility" in source))
    return fallback;
  const body = legacyBody(source.readPermission);
  if (body) return legacyAccess(body, source.postVisibility);
}

// 발행 파일에는 편집기의 선택값만 담는다. 블록 ID는 마크다운을 읽을 때 새로 생긴다.
function readDraftAccess(source: unknown) {
  if (
    !record(source) ||
    "preset" in source ||
    "visibilityPreset" in source ||
    Object.keys(source).some((key) => key.endsWith("Level")) ||
    ("blockAudienceMap" in source &&
      (!record(source.blockAudienceMap) ||
        Object.keys(source.blockAudienceMap).length))
  )
    return;
  // 구형 본문이 공개여도 항목별 숨김을 명시했다면 자동 발행하지 않는다.
  const old = source.postVisibility;
  if (
    "postVisibility" in source &&
    (!record(old) || visibilityFields.some((key) => old[key] === false))
  )
    return;
  return restorePostAccess(source);
}

// 구형 원고 호환용으로 명시적인 전체 공개만 허용한다.
export function publicDraftAccess(source: unknown) {
  const access = readDraftAccess(source);
  if (access && currentPreset(access) === "public") return access;
}

// 제한 등급은 아홉 항목을 직접 지정한 새 원고에서만 받는다.
export function draftPostAccess(source: unknown): PostAccess | undefined {
  return record(source) && "postAccess" in source
    ? readDraftAccess(source)
    : publicDraftAccess(source);
}

interface WireAccess {
  readPermission?: unknown;
  readPermisson?: unknown;
  bodyLevel?: unknown;
  postVisibility?: unknown;
  postAccess?: unknown;
}

interface WirePost extends WireAccess {
  draftStatus?: unknown;
}

// 편집용 원본 값은 유지하고 독자 화면에서만 진행 중인 두 상태를 표시한다.
export function readerDraftBadge(
  status: DraftStatus | null | undefined,
  ko: boolean,
) {
  if (status === "DRAFT") return ko ? "작성 중" : "Draft";
  if (status === "READY") return ko ? "발행 대기" : "Ready";
  return null;
}

export type WireListPost = Omit<PostListItemType, "bodyLevel" | "draftStatus"> &
  WirePost;
export type WireDetailPost = Omit<
  PostDetailResponseDto,
  "bodyLevel" | "postAccess" | "draftStatus"
> &
  WirePost;
export type WireRevision = Omit<Revision, "postAccess"> & WireAccess;

function validFlags(flags: unknown): flags is PostVisibilityFlags {
  return (
    record(flags) &&
    visibilityFields.every((key) => typeof flags[key] === "boolean")
  );
}

function readerBody(source: WireAccess) {
  if ("bodyLevel" in source) {
    // 전환 중 서버는 구 클라이언트용 필드도 보낸다. 최종 등급과 일치할 때만 허용한다.
    if (
      !isAccessLevel(source.bodyLevel) ||
      "postVisibility" in source ||
      ("readPermission" in source &&
        legacyBody(source.readPermission) !== source.bodyLevel) ||
      ("readPermisson" in source &&
        legacyBody(source.readPermisson) !== source.bodyLevel)
    )
      return;
    return source.bodyLevel;
  }
  if (
    "postAccess" in source ||
    ("readPermisson" in source && "readPermission" in source)
  )
    return;
  return legacyBody(
    "readPermisson" in source ? source.readPermisson : source.readPermission,
  );
}

function stripAccess<T extends WireAccess>(source: T) {
  const {
    readPermission,
    readPermisson,
    postVisibility,
    postAccess,
    bodyLevel,
    ...content
  } = source;
  return content;
}

// 글 표시가 없는 구형 응답과 모르는 배지 값도 기존 읽기 권한을 그대로 적용한다.
function postContent<T extends WirePost>(source: T) {
  const { draftStatus, ...content } = stripAccess(source);
  if (draftStatus === undefined) return content;
  const value: unknown = draftStatus;
  const badge: DraftStatus | null =
    value === "DRAFT" || value === "READY" || value === "PUBLISHED"
      ? value
      : null;
  return { ...content, draftStatus: badge };
}

const publicFields: PostVisibilityFlags = {
  listed: true,
  title: true,
  preview: true,
  thumbnail: true,
  tags: true,
  category: true,
  date: true,
  views: true,
};

export function listPost(source: WireListPost): PostListItemType {
  const bodyLevel = readerBody(source);
  if (
    !bodyLevel ||
    "postAccess" in source ||
    "postVisibility" in source ||
    (("bodyLevel" in source || source.visibility !== undefined) &&
      !validFlags(source.visibility))
  )
    throw Error("Invalid list access");
  const visibility =
    source.visibility ?? (bodyLevel === "public" ? publicFields : undefined);
  return { ...postContent(source), bodyLevel, visibility };
}

export function detailPost(source: WireDetailPost): PostDetailResponseDto {
  const bodyLevel = readerBody(source);
  const legacy = !("bodyLevel" in source);
  if (
    !bodyLevel ||
    ((!legacy || source.visibility !== undefined) &&
      !validFlags(source.visibility)) ||
    source.visibility?.listed === false
  )
    throw Error("Invalid detail access");
  // 익명 판정이 없던 구형 응답 중 본문과 메타데이터를 항상 함께 공개하던 글만 예외로 둔다.
  const publicVisibility = validFlags(source.publicVisibility)
    ? source.publicVisibility
    : legacy &&
        !source.visibility &&
        bodyLevel === "public" &&
        !(record(source.postVisibility) && "version" in source.postVisibility)
      ? publicFields
      : undefined;
  const post = { ...postContent(source), bodyLevel, publicVisibility };
  if (!source.blockAudienceMap || !source.editVersion) return post;
  const postAccess = restorePostAccess(
    legacy ? source : { postAccess: source.postAccess, bodyLevel },
  );
  if (!postAccess) throw Error("Invalid editor access");
  return { ...post, postAccess };
}

export function revisionPost(source: WireRevision): Revision {
  const postAccess = restorePostAccess(source);
  if (!postAccess || !source.blockAudienceMap)
    throw Error("Invalid revision access");
  return { ...stripAccess(source), postAccess };
}
