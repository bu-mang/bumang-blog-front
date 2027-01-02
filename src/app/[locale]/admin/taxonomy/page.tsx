import { notFound } from "next/navigation";
import { getCurrentUser } from "@/services/api/auth/server";
import { typography } from "@/components/ui/typography";
import TaxonomyManager from "./TaxonomyManager";

export const metadata = {
  title: "글 분류",
  robots: { index: false, follow: false },
};

export default async function TaxonomyPage() {
  if ((await getCurrentUser())?.role !== "host") notFound();
  return (
    <>
      <h1 className={typography.adminTitle}>글 분류</h1>
      <p className="mb-6 mt-2 text-sm leading-6 text-tertiary">
        블로그 메뉴 순서와 글에 붙는 분류를 관리합니다. 글과 원고에 미칠 영향을
        먼저 확인할 수 있습니다.
      </p>
      <TaxonomyManager />
    </>
  );
}
