import LetterGlitch from "@/components/pages/login/letterGlitch";
import LoginForm from "@/components/pages/login/loginForm";
import { LoginInfoAccordion } from "@/components/pages/login/loginInfoAccordion";
import { LAYOUT_PADDING_TOP } from "@/constants/layouts/layout";
import { cn } from "@/utils/cn";
import { Metadata } from "next";
import { useTranslations } from "next-intl";

export const metadata: Metadata = {
  title: "Login", // 최종 결과: "회사소개 | 사이트명"
};

export default function Blog() {
  const loginPageClass = cn(
    "flex flex-1 gap-[1.5vw] justify-center w-full",
    LAYOUT_PADDING_TOP,
    "px-[2vw] md:px-[6vw]",
  );

  const t = useTranslations("login");

  return (
    <main className={loginPageClass}>
      <div className="flex w-1/2 flex-col rounded-xl border px-12 py-8 shadow-md">
        {/* TITLE & DESC */}
        <span className="mb-2 text-4xl font-bold">{t("title")}</span>
        <span className="mb-8 text-tertiary">{t("desc")}</span>

        {/* FORM */}
        <LoginForm />

        {/* DIVIDER */}
        <div className="mb-4 h-[1px] w-full bg-border" />

        {/* TOOLTIPS */}
        <LoginInfoAccordion />
      </div>

      {/* RIGHT SECTION */}
      <section className="flex w-1/2 flex-col items-center justify-center overflow-hidden rounded-xl bg-muted text-on-muted">
        <LetterGlitch
          glitchSpeed={10}
          centerVignette={true}
          outerVignette={false}
          smooth={true}
          centerText="Hello from Bumang"
        />
      </section>
    </main>
  );
}
