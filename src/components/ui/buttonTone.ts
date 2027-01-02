// Button과 FillButton에서 같은 역할의 색을 공유한다. 크기와 눌림 효과는 각각 정한다.
export const buttonTone = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/90",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
} as const;
