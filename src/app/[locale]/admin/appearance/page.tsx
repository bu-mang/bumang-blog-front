import { notFound } from "next/navigation";
import { getCurrentUser } from "@/services/api/auth/server";
import { typography } from "@/components/ui/typography";
import { getCardAppearance } from "@/services/api/appearance.server";
import AppearanceEditor from "./AppearanceEditor";

export const metadata = { title: "외관 설정" };

export default async function AppearancePage() {
  if ((await getCurrentUser())?.role !== "host") notFound();
  const current = await getCardAppearance();

  return (
    <>
      <h1 className={typography.adminTitle}>외관 설정</h1>
      <p className="mb-8 mt-2 text-sm leading-6 text-tertiary">
        글 카드의 배지와 시리즈를 펼치는 방식을 설정합니다.
      </p>
      {current ? (
        <AppearanceEditor initial={current} />
      ) : (
        <p role="alert" className="text-sm">
          저장된 설정을 불러오지 못했어요.{" "}
          <a className="underline" href="">
            다시 불러오기
          </a>
        </p>
      )}
    </>
  );
}
