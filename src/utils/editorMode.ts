// 편집 화면과 체험 화면을 구분한다. 독자 등급별 열람 정책과는 별개다.
export function canWritePost(role?: string | null) {
  return role === "host";
}

export function editorPath(role?: string | null) {
  return canWritePost(role) ? "/blog/edit" : "/blog/demo";
}
