import type { RoleType } from "@/types/user";

export const visibilityPresets = ["info", "masked", "hidden"] as const;
export const visibilityFields = [
  "listed",
  "thumbnail",
  "title",
  "preview",
  "tags",
  "category",
  "date",
  "views",
] as const;

type Preset = (typeof visibilityPresets)[number];
type Field = (typeof visibilityFields)[number];
export type PostVisibility = Record<Field, boolean> & {
  preset: Preset | "custom";
};

export interface PostAccess {
  readPermission: RoleType;
  postVisibility: PostVisibility;
}

export function visibilityPreset(preset: Preset): PostVisibility {
  const listed = preset !== "hidden";
  return {
    preset,
    listed,
    thumbnail: listed,
    title: preset === "info",
    preview: preset === "info",
    tags: listed,
    category: listed,
    date: listed,
    views: listed,
  };
}

// 새 글과 작성자가 직접 읽기 권한을 바꾼 경우에만 등급별 기본값을 쓴다.
export function defaultPostAccess(readPermission: RoleType): PostAccess {
  const preset =
    readPermission === "host"
      ? "hidden"
      : readPermission === "member"
        ? "masked"
        : "info";
  return { readPermission, postVisibility: visibilityPreset(preset) };
}

// 기존 제한 글에 노출 설정이 없으면 이전 정책(제목과 미리보기만 가림)을 유지한다.
export function restorePostAccess(
  { readPermission, postVisibility }: Partial<PostAccess>,
  fallback: PostAccess = defaultPostAccess(null),
): PostAccess {
  if (readPermission === undefined) return fallback;
  if (readPermission === null) return defaultPostAccess(null);
  return {
    readPermission,
    postVisibility: postVisibility ?? visibilityPreset("masked"),
  };
}

export function toggleVisibilityField(
  current: PostVisibility,
  field: Field,
): PostVisibility {
  if (field !== "listed" && !current.listed) return current;
  if (field === "listed" && current.listed) {
    return { ...visibilityPreset("hidden"), preset: "custom" };
  }
  return { ...current, preset: "custom", [field]: !current[field] };
}
