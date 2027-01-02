"use client";

import { createContext } from "react";
import type { UserGroup } from "@/types/userGroup";

export interface GroupOptions {
  groups: Pick<UserGroup, "id" | "name" | "color" | "isActive">[];
  isLoading: boolean;
}

// 실 편집기에는 호스트가 조회한 그룹, 체험 화면에는 예제만 전달된다.
export const EditorGroups = createContext<GroupOptions>({
  groups: [],
  isLoading: false,
});
