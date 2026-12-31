import { useTranslations } from "next-intl";

// 원제목은 서버에서 치환한다. 화면과 스크린 리더에도 안내 문구만 제공한다.
export default function MaskedPostTitle() {
  const t = useTranslations("alert.noPermission");
  return (
    <span className="audience-blocked inline-block">{t("maskedTitle")}</span>
  );
}
