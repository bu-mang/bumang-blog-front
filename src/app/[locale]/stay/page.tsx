import { Metadata } from "next";
import { camfit, getCamfitUser } from "@/services/camfit/server";
import CamfitWidgets from "./CamfitWidgets";

export const metadata: Metadata = {
  title: "Stay",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const NOTICE: Record<string, string> = {
  cancelled: "캠핏 로그인을 취소했어요",
  failed: "캠핏 로그인에 실패했어요. 다시 시도해 주세요",
};

export default async function StayPage({
  searchParams,
}: {
  searchParams: { login?: string };
}) {
  const user = await getCamfitUser();
  const notice = NOTICE[searchParams.login ?? ""];
  const button = "rounded-md border border-foreground px-4 py-2 text-sm";
  return (
    <main className="mx-[6vw] pb-24 pt-[22vw] md:pt-[18vw] lg:pt-[14vw]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-bold">Stay</h1>
        {camfit &&
          (user ? (
            <form action="/api/camfit/logout" method="post">
              <span className="mr-3 text-sm">{user.nickname ?? "캠퍼"}님</span>
              <button className={button}>로그아웃</button>
            </form>
          ) : (
            // Link 는 미리 불러오면서 로그인을 시작해 버린다
            // eslint-disable-next-line @next/next/no-html-link-for-pages
            <a className={button} href="/api/camfit/login">
              캠핏으로 로그인
            </a>
          ))}
      </div>
      {notice && (
        <p role="status" className="mt-4 text-sm">
          {notice}
        </p>
      )}
      <CamfitWidgets />
    </main>
  );
}
