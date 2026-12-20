"use client";

import { useRouter } from "@/i18n/navigation";
import { PATHNAME } from "@/constants/routes/pathnameRoutes";

export function useBlogBack() {
  const router = useRouter();
  return () => {
    // Navigation API는 같은 출처에서 접근할 수 있는 이전 항목만 허용한다.
    const navigation = (
      window as Window & {
        navigation?: { canGoBack: boolean };
      }
    ).navigation;
    const initial = performance.getEntriesByType("navigation")[0]?.name;
    const internal =
      navigation?.canGoBack ??
      (history.length > 1 &&
        ((!!initial && new URL(initial).pathname !== location.pathname) ||
          document.referrer.startsWith(location.origin + "/")));
    if (internal) router.back();
    else router.replace(PATHNAME.BLOG);
  };
}
