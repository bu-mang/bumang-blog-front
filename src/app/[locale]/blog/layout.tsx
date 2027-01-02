import { defaultCardAppearance } from "@/constants/appearance";
import { getCardAppearance } from "@/services/api/appearance.server";
import { BlogAppearance } from "@/contexts/BlogAppearance";

export default async function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const appearance = (await getCardAppearance()) ?? defaultCardAppearance;
  return <BlogAppearance value={appearance}>{children}</BlogAppearance>;
}
