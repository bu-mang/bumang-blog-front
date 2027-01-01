export const badgePositions = [
  "TOP_LEFT",
  "TOP_CENTER",
  "TOP_RIGHT",
  "BOTTOM_LEFT",
  "BOTTOM_CENTER",
  "BOTTOM_RIGHT",
] as const;

export type BadgePosition = (typeof badgePositions)[number];

export type CardAppearance = {
  badgeStyle: "COMBINED" | "NOTCH";
  badgePosition: BadgePosition;
};

export const defaultCardAppearance: CardAppearance = {
  badgeStyle: "NOTCH",
  badgePosition: "TOP_RIGHT",
};
