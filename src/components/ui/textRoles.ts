// text-* 유틸리티만 연결한다. bg-primary 등 버튼 배경과 글자색은 별개다.
export const textRoles = {
  primary: "foreground",
  secondary: "text-secondary",
  tertiary: "muted-foreground",
  "on-muted": "on-muted",
  disabled: "disabled",
  destructive: "text-destructive",
} as const;
