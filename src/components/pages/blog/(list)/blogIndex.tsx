"use client";

import { ButtonBase } from "@/components/common";
import type { BlogHeadingComponentType } from "@/types";
import { cn } from "@/utils/cn";
import { type RefObject, useEffect, useRef, useState } from "react";

interface BlogIndexProps {
  visibilityClass: string;
  articleRef: RefObject<HTMLDivElement>;
}

/**
 * @포스팅_옆_목차_컴포넌트
 */
const BlogIndex = ({ articleRef, visibilityClass }: BlogIndexProps) => {
  const [headings, setHeadings] = useState<BlogHeadingComponentType[]>([]);
  const [activeId, setActiveId] = useState<string>();
  const targets = useRef(new Map<string, HTMLElement>());
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        const id = visible?.target.getAttribute("data-id");
        if (id) setActiveId(id);
      },
      { rootMargin: "-50px 0px -60% 0px", threshold: 0.1 },
    );

    // BlockNote는 첫 렌더 이후 마운트되고 같은 id의 DOM 노드를 교체할 수 있다.
    const syncHeadings = () => {
      const next = new Map<string, HTMLElement>();
      const items: BlogHeadingComponentType[] = [];
      article
        .querySelectorAll<HTMLElement>('[data-content-type="heading"]')
        .forEach((heading) => {
          const level = Number(heading.dataset.level);
          const block = heading.closest<HTMLElement>("[data-id]");
          const id = block?.dataset.id;
          if (!block || !id || ![1, 2, 3].includes(level) || next.has(id))
            return;
          next.set(id, block);
          items.push({ id, level, text: heading.textContent ?? "" });
        });

      targets.current.forEach((node, id) => {
        if (next.get(id) !== node) observer.unobserve(node);
      });
      next.forEach((node, id) => {
        if (targets.current.get(id) !== node) observer.observe(node);
      });
      targets.current = next;
      setActiveId((id) => (id && next.has(id) ? id : undefined));
      setHeadings((prev) =>
        prev.length === items.length &&
        prev.every(
          ({ id, level, text }, i) =>
            items[i].id === id &&
            items[i].level === level &&
            items[i].text === text,
        )
          ? prev
          : items,
      );
    };

    const mutations = new MutationObserver(syncHeadings);
    mutations.observe(article, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ["data-id", "data-level", "data-content-type"],
    });
    syncHeadings();
    return () => {
      mutations.disconnect();
      observer.disconnect();
      targets.current.clear();
    };
  }, [articleRef]);

  // activeId가 변경되면 해당 항목을 스크롤하여 보이게 함
  useEffect(() => {
    if (!activeId || !containerRef.current) {
      return;
    }

    const activeElement = containerRef.current.querySelector(
      `[data-heading-id="${activeId}"]`,
    ) as HTMLElement;

    if (activeElement) {
      const container = containerRef.current;
      const elementRect = activeElement.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();

      // 요소의 컨테이너 내 상대 위치 계산
      const elementTopRelativeToContainer =
        elementRect.top - containerRect.top + container.scrollTop;

      // 컨테이너 중앙에 요소를 위치시키기 위한 스크롤 위치
      const targetScroll =
        elementTopRelativeToContainer -
        container.clientHeight / 2 +
        activeElement.clientHeight / 2;

      container.scrollTo({
        top: targetScroll,
        behavior: "smooth",
      });
    }
  }, [activeId]);

  const handleScrollTo = (id: string) => {
    const element = targets.current.get(id);
    if (!element) return;

    const elementPosition = element.getBoundingClientRect().top;
    const offsetPosition = elementPosition + window.pageYOffset - 120;

    window.scrollTo({
      top: offsetPosition,
      behavior: "smooth",
    });
  };

  // heading이 하나도 없으면 목차 영역(세로선·그라데이션 등) 자체를 숨긴다.
  if (headings.length === 0) return null;

  return (
    <div
      className={cn("hidden h-fit max-h-80 w-full lg:block", visibilityClass)}
    >
      {/* Top gradient fade - fixed to parent, won't scroll */}
      <div className="pointer-events-none absolute left-0 right-0 top-0 z-10 h-14 bg-gradient-to-b from-background to-transparent" />

      <div className="absolute left-0 top-0 h-full w-[2px] bg-gray-50" />

      {/* Scrollable content */}
      <div
        ref={containerRef}
        className="blog-index-scroll h-full max-h-80 overflow-y-auto py-8"
      >
        <div className="flex flex-col gap-2.5">
          {headings.map((heading) => (
            <ButtonBase
              key={heading.id}
              data-heading-id={heading.id}
              className={cn(
                "flex justify-start text-start text-sm text-gray-200 transition-all hover:text-gray-700 hover:underline",
                activeId === heading.id ? "text-foreground" : "text-gray-400",
              )}
              style={{
                paddingLeft: heading.level * 10,
                scale: activeId === heading.id ? 1.01 : 1,
              }}
              onClick={() => handleScrollTo(heading.id)}
            >
              {heading.text}
            </ButtonBase>
          ))}
        </div>
      </div>

      {/* Bottom gradient fade - fixed to parent, won't scroll */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 h-14 bg-gradient-to-t from-background to-transparent" />
    </div>
  );
};

export default BlogIndex;
