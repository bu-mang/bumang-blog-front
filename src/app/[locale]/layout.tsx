import Providers from "@/components/providers";
import { Footer, Header } from "@/components/layout";
import { ToastContainer } from "react-toastify";
import "./globals.css";
import InteractiveBackground from "@/components/layout/interactiveBackground";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import OpenedModals from "@/components/modal/openedModals";
import { Metadata } from "next";
import { getCurrentUser } from "@/services/api/auth/server";
import { AuthProvider } from "@/contexts/AuthContext";

export const metadata: Metadata = {
  title: {
    template: "%s | Bumang Route53",
    default: "Bumang Route53",
  },
  description: "Bumang's Portfolio & Blog",
  metadataBase: new URL("https://www.bumang.xyz"),

  // Open Graph
  openGraph: {
    title: "Bumang Route53",
    description: "Bumang's Portfolio & Blog",
    url: "https://www.bumang.xyz",
    siteName: "Bumang Route53",
    images: [
      {
        url: "/bumangRoute53.png",
        width: 1200,
        height: 630,
        alt: "Thumbnail Image",
      },
    ],
    type: "website",
  },

  // Twitter
  twitter: {
    card: "summary_large_image",
    title: "Bumang Route53",
    description: "Bumang's Portfolio & Blog",
    creator: "@bumang",
    images: ["/bumangRoute53.png"],
  },

  // 파비콘
  icons: {
    icon: "/favicon.ico",
  },

  // 기타
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
};

interface Props {
  children: React.ReactNode;
  params: { locale: string };
}

export default async function RootLayout({
  children,
  params,
}: Readonly<Props>) {
  const isGridOn = false;

  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  // 로그인 여부를 여기서 확정해 내려준다 — 첫 화면부터 로그인 상태가 맞게 그려진다.
  const user = await getCurrentUser();

  return (
    <html suppressHydrationWarning lang={locale}>
      <head>
        <link
          rel="preconnect"
          href="https://cdn.jsdelivr.net"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/wanteddev/wanted-sans@v1.0.3/packages/wanted-sans/fonts/webfonts/variable/split/WantedSansVariable.min.css"
        />
      </head>
      <body className="flex-1">
        <NextIntlClientProvider>
          <Providers>
            <AuthProvider user={user}>
              <Header />
              <div className="w-full overflow-x-hidden has-[.blog-detail-grid]:overflow-x-clip">
                {children}
              </div>
              <InteractiveBackground />
              <Footer />
              <OpenedModals />
              <ToastContainer
                position="top-right"
                autoClose={3000}
                hideProgressBar={false}
                closeOnClick
                pauseOnHover
              />
            </AuthProvider>
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
