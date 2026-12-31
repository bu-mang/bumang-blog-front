import type { UserGroup } from "@/types/userGroup";

// 비활성 그룹은 기존 연결을 해제할 때만 표시한다. 목록에서 찾지 못한 ID는
// 서버 응답이 누락됐을 수도 있으므로 선택한 상태로 두고 수정을 막는다.
export function audienceOptions(
  groups: Pick<UserGroup, "id" | "name" | "color" | "isActive">[],
  selected: number[],
) {
  const known = new Set(groups.map((group) => group.id));
  const options = groups
    .filter((group) => group.isActive !== false || selected.includes(group.id))
    .map((group) => ({
      id: group.id,
      name: group.isActive === false ? group.name + " (비활성)" : group.name,
      color: group.color,
      unavailable: false,
    }));
  for (const id of new Set(selected)) {
    if (!known.has(id))
      options.push({
        id,
        name: "#" + id + " (확인 불가)",
        color: null,
        unavailable: true,
      });
  }
  return options;
}
