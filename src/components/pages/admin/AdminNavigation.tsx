"use client";

import { ArrowUpRight, PanelsTopLeft, ScrollText, Users } from "lucide-react";
import { Bumang, Route53 } from "@/assets";
import { PATHNAME } from "@/constants/routes/pathnameRoutes";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/utils/cn";

const sections = [
  { href: "/admin/appearance", title: "외관 설정", icon: PanelsTopLeft },
  { href: "/admin/groups", title: "유저 그룹", icon: Users },
  { href: "/admin/audit-logs", title: "감사 로그", icon: ScrollText },
];

export default function AdminNavigation({ nickname }: { nickname: string }) {
  const pathname = usePathname();

  return (
    <>
      <header className="flex items-center justify-between bg-muted/40 p-4 lg:absolute lg:right-10 lg:top-[60px] lg:bg-transparent lg:p-0 xl:right-14">
        <span className="text-sm font-semibold lg:hidden">관리자</span>
        <Link
          href={PATHNAME.BLOG}
          prefetch={false}
          aria-label="Bumang Route53 블로그로 이동"
          title="블로그로 이동"
          className="group flex w-fit items-center gap-1.5 rounded py-1.5 focus-visible:outline focus-visible:outline-2"
        >
          <Bumang
            color="currentColor"
            aria-hidden
            className="h-auto w-[70px] lg:w-[78px]"
          />
          <Route53
            color="currentColor"
            aria-hidden
            className="h-auto w-[70px] lg:w-[78px]"
          />
          <ArrowUpRight
            aria-hidden
            size={16}
            className="ml-1 text-muted-foreground transition-colors group-hover:text-foreground"
          />
        </Link>
      </header>
      <aside className="flex flex-col border-b bg-muted/40 px-4 pb-2 lg:fixed lg:inset-y-0 lg:left-0 lg:w-[244px] lg:overflow-y-auto lg:border-b-0 lg:border-r lg:pb-5">
        <div className="hidden border-b px-3 py-7 text-lg font-semibold tracking-tight lg:block">
          관리자
        </div>
        <nav
          aria-label="관리자 메뉴"
          className="grid grid-cols-3 gap-1 lg:mt-5 lg:grid-cols-1"
        >
          {sections.map(({ href, title, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-[13px] transition-colors focus-visible:outline focus-visible:outline-2 lg:justify-start lg:gap-3 lg:px-3 lg:text-sm",
                  active
                    ? "bg-foreground/[0.07] font-semibold text-foreground"
                    : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                )}
              >
                <Icon
                  aria-hidden
                  size={17}
                  strokeWidth={1.8}
                  className="hidden min-[360px]:block"
                />
                {title}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden items-center gap-3 border-t px-2 pt-5 lg:flex">
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-sm font-semibold text-background"
          >
            {Array.from(nickname)[0]}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{nickname}</p>
            <p className="text-xs text-muted-foreground">Host</p>
          </div>
        </div>
      </aside>
    </>
  );
}
