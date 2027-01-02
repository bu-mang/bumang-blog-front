// components/login-info-accordion.tsx
"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

export function LoginInfoAccordion() {
  const t = useTranslations("login");
  return (
    <Accordion type="single" collapsible className="w-full">
      <AccordionItem value="perks">
        <AccordionTrigger>{t("tooltips.perk.title")}</AccordionTrigger>
        <AccordionContent>
          <p className="mb-3 text-sm text-tertiary">
            {t("tooltips.perk.desc")}
          </p>
          <div className="rounded-md bg-muted px-5 py-3 text-on-muted">
            <Link
              className="font-semibold text-primary underline underline-offset-4"
              href="/blog/demo"
              prefetch={false}
            >
              {t("tooltips.perk.demo")}
            </Link>
            <p className="mt-1">{t("tooltips.perk.hint")}</p>
          </div>
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="signup">
        <AccordionTrigger> {t("tooltips.signUp.title")}</AccordionTrigger>
        <AccordionContent>
          <p className="text-sm text-tertiary">
            {t("tooltips.signUp.1")}
            <br />
            {t("tooltips.signUp.2")}
          </p>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
