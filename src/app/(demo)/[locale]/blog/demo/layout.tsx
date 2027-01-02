import type { ReactNode } from "react";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { notFound } from "next/navigation";
import { ToastContainer } from "react-toastify";
import { ThemeProvider } from "next-themes";
import { routing } from "@/i18n/routing";
import "@/app/[locale]/globals.css";

// 실제 글 목록의 레이아웃은 계정과 사이트 설정을 조회한다.
// 체험 화면은 그 레이아웃과 쿼리 캐시를 공유하지 않는다.
export default function DemoLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: { locale: string };
}) {
  if (!hasLocale(routing.locales, params.locale)) notFound();
  return (
    <html lang={params.locale} suppressHydrationWarning>
      <head>
        <link
          rel="stylesheet"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/wanteddev/wanted-sans@v1.0.3/packages/wanted-sans/fonts/webfonts/variable/split/WantedSansVariable.min.css"
        />
      </head>
      <body>
        <NextIntlClientProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            {children}
            <ToastContainer autoClose={3000} hideProgressBar />
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
