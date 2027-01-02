import { notFound } from "next/navigation";
import { getCurrentUser } from "@/services/api/auth/server";
import { typography } from "@/components/ui/typography";
import DesignSystem from "./DesignSystem";
import inventory from "./inventory.json";
import modules from "./modules.json";

export const metadata = {
  title: "디자인 시스템",
  robots: { index: false, follow: false },
};

export default async function DesignSystemPage() {
  if ((await getCurrentUser())?.role !== "host") notFound();
  return (
    <>
      <h1 className={typography.adminTitle}>디자인 시스템</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-tertiary">
        블로그의 실제 컴포넌트와 스타일을 살펴봅니다. 여기서 바꾼 예시는
        블로그에 저장되지 않습니다.
      </p>
      <DesignSystem inventory={inventory} modules={modules} />
    </>
  );
}
