import { getTranslations } from "next-intl/server";
import DemoEditor from "@/components/pages/blog/demo/DemoEditor";

export async function generateMetadata() {
  const t = await getTranslations("blogEdit.demo");
  return {
    title: t("open") + " | Bumang Route53",
    robots: { index: false, follow: false },
  };
}

export default function BlogDemoPage() {
  return <DemoEditor />;
}
