import { defaultCardAppearance } from "@/constants/appearance";
import { getCardAppearance } from "@/services/api/appearance.server";

export default async function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { badgeStyle, badgePosition } =
    (await getCardAppearance()) ?? defaultCardAppearance;
  return (
    <div
      className="contents"
      data-badge-style={badgeStyle}
      data-badge-position={badgePosition}
    >
      {children}
    </div>
  );
}
