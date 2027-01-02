import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

const easing = "cubic-bezier(0.42, 0, 0.25, 1)";
const fillDuration = 220;
const moves = new WeakMap<Element, Animation>();

function motionAllowed(element: HTMLElement) {
  return (
    !!element.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// 처음 불러올 때만 스켈레톤을 잠시 겹친다. 캐시 재조회는 기존 목록을 유지한다.
export function useSeriesLoading(
  loading: boolean,
  open: boolean,
  inline: boolean,
  list: RefObject<HTMLOListElement>,
) {
  const placeholder = useRef<HTMLDivElement>(null);
  const [retain, setRetain] = useState(false);
  useLayoutEffect(() => {
    const layer = placeholder.current;
    const content = list.current;
    if (!open || !layer || !motionAllowed(layer)) {
      setRetain(false);
      return;
    }
    if (loading) {
      setRetain(true);
      return;
    }
    if (!retain || !content) return;

    const options = { duration: fillDuration, easing };
    const exit = layer.animate([{ opacity: 1 }, { opacity: 0 }], {
      ...options,
      fill: "forwards",
    });
    // 아코디언은 회차별로 이미 페이드인한다.
    const enter = inline
      ? content.animate([{ opacity: 0 }, { opacity: 1 }], options)
      : undefined;
    exit.onfinish = () => setRetain(false);
    return () => {
      exit.onfinish = null;
      exit.cancel();
      enter?.cancel();
    };
  }, [loading, open, inline, list, retain]);
  return { placeholder, fading: retain && !loading };
}

// 4.5행짜리 스크롤 영역에서 일부만 보이는 첫 행과 끝 행까지 포함한다.
function animateRows(
  list: HTMLOListElement,
  open: boolean,
  reversing: boolean,
) {
  const height = list.firstElementChild?.clientHeight;
  const top = Math.max(0, list.scrollTop);
  const first = height ? Math.floor(top / height) : 0;
  const end = height
    ? Math.ceil((top + list.clientHeight) / height)
    : list.children.length;
  const rows: Element[] = [];
  for (let i = first; i < Math.min(end, list.children.length, first + 6); i++) {
    rows.push(list.children[i]);
  }
  const frame = (opacity: number) => ({
    opacity,
    translate: `0 ${(opacity - 1) * 10}px`,
  });
  // 연타 시 이전 모션의 현재 위치를 모두 읽은 뒤 새 모션을 시작한다.
  const from = rows.map((row) =>
    reversing ? Number(getComputedStyle(row).opacity) : Number(!open),
  );
  const animations = rows.map((row, i) =>
    row.animate([frame(from[i]), frame(Number(open))], {
      delay: open ? i * 40 : (rows.length - 1 - i) * 30,
      duration: open ? 200 : Math.min(120, 240 - (rows.length - 1) * 30),
      easing,
      fill: open ? "backwards" : "both",
    }),
  );
  return { list, open, cancel: () => animations.forEach((a) => a.cancel()) };
}

// inline 카드가 한 열과 전체 너비를 오갈 때 주변 카드의 줄바꿈도 이어서 보여 준다.
function measureFeed(card: HTMLElement) {
  const cells = Array.from(card.parentElement!.children).filter(
    (cell) => cell !== card,
  );
  const before = cells.map((cell) => cell.getBoundingClientRect());
  return () => {
    cells.forEach((cell) => moves.get(cell)?.cancel());
    const after = cells.map((cell) => cell.getBoundingClientRect());
    cells.forEach((cell, i) => {
      const dx = before[i].left - after[i].left;
      const dy = before[i].top - after[i].top;
      if (!dx && !dy) return;
      const origin = `${dx}px ${dy}px`;
      // 줄바꿈 때 대각선으로 이동하면 펼치는 회차의 제목을 가로지른다.
      const changesRow = dx !== 0 || Math.abs(dy) > before[i].height / 2;
      const frames = changesRow
        ? [
            { translate: origin, opacity: 1 },
            { translate: origin, opacity: 0, offset: 0.2 },
            {
              translate: `0 ${Math.sign(dy) * 12}px`,
              opacity: 0,
              offset: 0.24,
            },
            { translate: "0 0", opacity: 1 },
          ]
        : [{ translate: origin }, { translate: "0 0" }];
      const move = cell.animate(frames, { duration: 320, easing });
      moves.set(cell, move);
    });
  };
}

export function useSeriesMotion(inline: boolean, initiallyOpen = false) {
  const [phase, setPhase] = useState<"closed" | "open" | "closing">(
    initiallyOpen ? "open" : "closed",
  );
  const card = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const syncHeight = useRef<() => void>();
  const moveFeed = useRef<() => void>();
  const rows = useRef<ReturnType<typeof animateRows>>();
  const start = useRef<{ height: number; opacity: number }>();
  const collapsed = useRef<number>();
  const open = phase === "open";

  // 뒤로 가기는 목록과 회차의 스크롤 위치를 바로 복원한다.
  const restore = useCallback(() => {
    collapsed.current = card.current?.getBoundingClientRect().height;
    setPhase("open");
  }, []);

  function toggleOpen() {
    const el = card.current;
    if (!el) return;
    const height = el.getBoundingClientRect().height;
    if (phase === "closed") collapsed.current = height;
    if (!motionAllowed(el)) {
      start.current = undefined;
      setPhase(open ? "closed" : "open");
      return;
    }
    start.current = {
      height,
      opacity:
        phase === "closed"
          ? 0
          : Number(getComputedStyle(panel.current!).opacity),
    };
    if (phase === "closed" && inline) moveFeed.current = measureFeed(el);
    setPhase(open ? "closing" : "open");
  }

  useLayoutEffect(() => {
    const el = card.current;
    const body = panel.current;
    if (!el || !body) return;
    body.inert = !open;
    const first = start.current;
    if (!first) return;

    const cover = moveFeed.current
      ? el.animate([{ opacity: 0.25 }, { opacity: 1 }], {
          duration: 200,
          easing,
        })
      : undefined;
    if (phase === "closed") {
      start.current = undefined;
      moveFeed.current?.();
      moveFeed.current = undefined;
      return () => cover?.cancel();
    }

    const options: KeyframeAnimationOptions = {
      duration: open ? 360 : 240,
      easing,
      fill: open ? "none" : "forwards",
    };
    const offset = (opacity: number) => ({
      opacity,
      translate: `0 ${(opacity - 1) * 8}px`,
    });
    const fade = body.animate(
      [offset(first.opacity), offset(open ? 1 : 0)],
      options,
    );
    let target = el.getBoundingClientRect().height;
    if (!open)
      target =
        inline && collapsed.current !== undefined
          ? collapsed.current
          : target - body.offsetHeight;
    const resize = (from: number, duration = options.duration) =>
      el.animate(
        [
          { height: `${from}px`, overflow: "clip" },
          { height: `${target}px`, overflow: "clip" },
        ],
        { ...options, duration },
      );
    let size = resize(first.height);
    moveFeed.current?.();
    moveFeed.current = undefined;

    // 스켈레톤이 실제 회차로 바뀌면 현재 프레임 높이에서 다시 시작한다.
    let previous = body.offsetHeight;
    const retarget = () => {
      if (previous === body.offsetHeight) return;
      previous = body.offsetHeight;
      const from =
        size.playState === "finished"
          ? target
          : el.getBoundingClientRect().height;
      size.cancel();
      target = el.getBoundingClientRect().height;
      if (motionAllowed(el)) size = resize(from, fillDuration);
    };
    const observer = new ResizeObserver(retarget);
    if (open) {
      syncHeight.current = retarget;
      observer.observe(body);
    } else {
      size.onfinish = () => {
        if (inline) moveFeed.current = measureFeed(el);
        setPhase("closed");
      };
    }
    return () => {
      syncHeight.current = undefined;
      observer.disconnect();
      cover?.cancel();
      fade.cancel();
      size.onfinish = null;
      size.cancel();
    };
  }, [phase, open, inline]);

  // 비동기 응답이 같은 높이의 스켈레톤을 교체해도 새 목록을 한 번만 펼친다.
  useLayoutEffect(() => {
    // 응답을 반영한 프레임부터 이전 높이를 유지한다. 이후 줄바꿈은 관찰자가 맡는다.
    syncHeight.current?.();
    const list =
      start.current &&
      panel.current?.querySelector<HTMLOListElement>(
        "ol[data-series-accordion]",
      );
    const previous = rows.current;
    if (list && previous?.list === list && previous.open === open) return;
    rows.current =
      list && motionAllowed(list)
        ? animateRows(list, open, previous?.list === list)
        : undefined;
    previous?.cancel();
  });
  useLayoutEffect(() => () => rows.current?.cancel(), []);

  return {
    card,
    panel,
    open,
    visible: phase !== "closed",
    restore,
    toggleOpen,
  };
}
