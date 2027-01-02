import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/services/api/auth/server";
import AdminNavigation from "@/components/pages/admin/AdminNavigation";

export const metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getCurrentUser();
  if (user?.role !== "host") notFound();

  return (
    <div className="min-h-dvh bg-background lg:pl-[244px]">
      <div className="relative mx-auto max-w-[1180px]">
        <AdminNavigation nickname={user.nickname} />
        <main className="min-w-0 px-5 pb-16 pt-8 sm:px-10 lg:pt-14 xl:px-14">
          {children}
        </main>
      </div>
    </div>
  );
}
