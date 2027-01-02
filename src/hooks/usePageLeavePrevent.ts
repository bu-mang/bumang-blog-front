import { useEffect, useRef } from "react";
import { useRouter } from "@/i18n/navigation";
import { useLocale } from "next-intl";
import { PATHNAME } from "@/constants/routes/pathnameRoutes";

export function editorReturnPath() {
  if (/\/blog\/demo\/?$/.test(window.location.pathname)) return PATHNAME.BLOG;
  const id = new URLSearchParams(window.location.search).get("id");
  return id && /^[1-9]\d*$/.test(id) ? PATHNAME.BLOG + "/" + id : PATHNAME.BLOG;
}

interface UsePageLeavePreventOptions {
  /** 페이지 이탈 방지 활성화 여부 */
  enabled: boolean;
  shouldWarn?: () => boolean;
  /** 확인 메시지 (기본값 제공) */
  title?: string;
  /** 확인 메시지 (기본값 제공) */
  desc?: string;
  /** 이탈을 허용할 경로들 (예: ['/login', '/logout']) */
  allowedPaths?: string[];
}

/**
 * 페이지 이탈 방지 훅
 * - 브라우저 뒤로가기/앞으로가기 방지
 * - 새로고침 방지
 * - 탭 닫기 방지
 * - Next.js 라우팅 방지
 */
export function usePageLeavePrevent({
  enabled,
  shouldWarn,
  title,
  desc,
  allowedPaths,
}: UsePageLeavePreventOptions) {
  const router = useRouter();
  const isPreventingRef = useRef(false);

  const locale = useLocale();

  useEffect(() => {
    if (!enabled) return;

    isPreventingRef.current = true;

    // 1. 브라우저 새로고침, 탭 닫기 방지
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isPreventingRef.current || shouldWarn?.() === false) return;
      e.preventDefault();
      e.returnValue = true;
    };

    const armGuard = () => {
      if (window.history.state?.blogEditGuard) return;
      window.history.pushState(
        { blogEditGuard: true },
        "",
        window.location.href,
      );
    };

    // 2. 브라우저 뒤로가기/앞으로가기 방지
    const handlePopState = () => {
      if (!isPreventingRef.current) return;

      const confirmLeave =
        shouldWarn?.() === false ||
        window.confirm(
          desc ??
            (locale === "ko"
              ? "정말 페이지를 벗어나시겠습니까? 저장하지 않은 수정 내역은 사라집니다."
              : "Are you sure you want to leave? Unsaved changes will be lost."),
        );

      if (!confirmLeave) {
        armGuard();
        return;
      }

      isPreventingRef.current = false;
      router.replace(editorReturnPath());
    };

    // 이벤트 리스너 등록
    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("popstate", handlePopState);

    armGuard();

    // cleanup
    return () => {
      isPreventingRef.current = false;
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("popstate", handlePopState);
    };
  }, [enabled, shouldWarn, title, desc, allowedPaths, router, locale]);

  // 수동으로 이탈 방지 해제하는 함수
  const disablePrevent = () => {
    isPreventingRef.current = false;
  };

  // 수동으로 이탈 방지 활성화하는 함수
  const enablePrevent = () => {
    isPreventingRef.current = true;
  };

  return {
    disablePrevent,
    enablePrevent,
    isEnabled: enabled && isPreventingRef.current,
  };
}

// 이탈 경고용으로 복제한 항목을 먼저 빠져나온 뒤 원래 편집 주소를 교체한다.
export function leaveSavedEditor(replace: () => void) {
  if (!window.history.state?.blogEditGuard) {
    replace();
    return;
  }
  window.addEventListener("popstate", () => window.setTimeout(replace, 0), {
    once: true,
  });
  window.history.back();
}
