import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { ChevronLeft } from "lucide-react";
import { getCurrentUser } from "@/services/api/auth/server";
import { getCardAppearance } from "@/services/api/appearance.server";
import AppearanceEditor from "./AppearanceEditor";

export const metadata = { title: "외관 설정" };

export default async function AppearancePage() {
  if ((await getCurrentUser())?.role !== "host") notFound();
  const current = await getCardAppearance();

  return (
    <main className="mx-auto max-w-4xl px-5 pb-24 pt-24 sm:px-8">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft size={15} /> 관리자
      </Link>
      <h1 className="mb-2 mt-4 text-2xl font-bold">외관 설정</h1>
      <p className="mb-8 text-sm leading-6 text-muted-foreground">
        블로그 목록과 시리즈 대표 글, 연관 글에 표시할 배지를 선택하세요.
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
    </main>
  );
}
