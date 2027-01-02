import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  useSeriesLoading,
  useSeriesMotion,
} from "../src/components/pages/blog/(list)/useSeriesMotion.ts";

// 실제 React 커밋 순서를 쓰고, 레이아웃 치수와 애니메이션 시계만 대체한다.
function mount(t, inline, reduced = false) {
  const { window } = new JSDOM("<main></main>");
  const animations = [];
  let current, resize;
  Object.assign(globalThis, {
    window,
    document: window.document,
    IS_REACT_ACT_ENVIRONMENT: true,
    matchMedia: () => ({ matches: reduced }),
    getComputedStyle: () => ({ opacity: "0.4" }),
    ResizeObserver: class {
      constructor(callback) {
        resize = callback;
      }
      observe() {}
      disconnect() {}
    },
  });
  window.Element.prototype.animate = function (frames, options) {
    const motion = {
      target: this,
      frames,
      options,
      cancel() {
        this.cancelled = true;
      },
    };
    animations.push(motion);
    return motion;
  };
  function Fixture({ count = 0 }) {
    current = useSeriesMotion(inline);
    const list = useRef(null);
    const loading = current.visible && count === 0;
    const { placeholder, fading } = useSeriesLoading(
      loading,
      current.open,
      inline,
      list,
    );
    return createElement(
      "section",
      { ref: current.card },
      createElement(
        "div",
        { ref: current.panel, hidden: !current.visible },
        (loading || (fading && current.visible && count > 0)) &&
          createElement("div", { ref: placeholder, role: "status" }),
        current.visible &&
          count > 0 &&
          createElement(
            "ol",
            { ref: list, "data-series-accordion": inline ? undefined : "" },
            Array.from({ length: count }, (_, i) =>
              createElement("li", { key: i }, i + 1),
            ),
          ),
      ),
    );
  }
  const root = createRoot(document.querySelector("main"));
  act(() => root.render(createElement(Fixture)));
  t.after(() => {
    act(() => root.unmount());
    window.close();
  });
  return {
    get state() {
      return current;
    },
    get size() {
      return animations.findLast((a) => a.frames[0].height);
    },
    get rows() {
      return animations.filter(
        (a) => a.target.tagName === "LI" && !a.cancelled,
      );
    },
    motionOf: (element) => animations.findLast((a) => a.target === element),
    load: (count) => act(() => root.render(createElement(Fixture, { count }))),
    toggle: () => act(current.toggleOpen),
    resize: () => resize(),
  };
}

for (const inline of [false, true]) {
  test(`${inline ? "전체 너비" : "아코디언"} 같은 높이의 응답도 스켈레톤과 교차 전환한다`, (t) => {
    const ui = mount(t, inline);
    ui.toggle();
    const panel = ui.state.panel.current;
    const skeleton = panel.querySelector('[role="status"]');
    const size = ui.size;
    assert.ok(skeleton);
    ui.load(3);
    const list = panel.querySelector("ol");
    assert.ok(list && skeleton.isConnected);
    assert.equal(ui.size, size);
    const fadeOut = ui.motionOf(skeleton);
    assert.deepEqual(fadeOut.frames, [{ opacity: 1 }, { opacity: 0 }]);
    assert.equal(fadeOut.options.duration, 220);
    const fadeIn = ui.motionOf(list);
    if (inline) {
      assert.deepEqual(fadeIn.frames, [{ opacity: 0 }, { opacity: 1 }]);
    } else {
      assert.equal(fadeIn, undefined);
      assert.equal(ui.rows.length, 3);
    }
    act(() => fadeOut.onfinish());
    assert.equal(skeleton.isConnected, false);
    ui.load(6);
    assert.equal(panel.querySelector("ol"), list);
    assert.equal(panel.querySelector('[role="status"]'), null);
    assert.equal(ui.motionOf(list), fadeIn);
  });
}

test("응답을 반영한 첫 프레임부터 이전 높이를 사용하고 관찰자가 중복 재생하지 않는다", (t) => {
  const ui = mount(t, true);
  let height = 340;
  const { card, panel } = ui.state;
  card.current.getBoundingClientRect = () => ({ height });
  Object.defineProperty(panel.current, "offsetHeight", {
    get: () => height - 80,
  });
  ui.toggle();
  ui.size.playState = "finished";
  height = 640;
  ui.load(6);
  const continuation = ui.size;
  assert.deepEqual(
    continuation.frames.map((f) => f.height),
    ["340px", "640px"],
  );
  assert.equal(continuation.options.duration, 220);
  ui.resize();
  assert.equal(ui.size, continuation);
});

test("모션 줄이기와 캐시가 있는 목록에서는 로딩 화면을 남기지 않는다", (t) => {
  const reduced = mount(t, true, true);
  reduced.toggle();
  reduced.load(3);
  assert.equal(
    reduced.state.panel.current.querySelector('[role="status"]'),
    null,
  );
  assert.equal(
    reduced.motionOf(reduced.state.panel.current.querySelector("ol")),
    undefined,
  );
  const cached = mount(t, true);
  cached.load(3);
  cached.toggle();
  assert.equal(
    cached.state.panel.current.querySelector('[role="status"]'),
    null,
  );
  assert.equal(
    cached.motionOf(cached.state.panel.current.querySelector("ol")),
    undefined,
  );
});

test("교차 전환 중 접으면 진행 중인 두 애니메이션을 정리한다", (t) => {
  const ui = mount(t, true);
  ui.toggle();
  ui.load(3);
  const panel = ui.state.panel.current;
  const exit = ui.motionOf(panel.querySelector('[role="status"]'));
  const enter = ui.motionOf(panel.querySelector("ol"));
  ui.toggle();
  assert.equal(exit.onfinish, null);
  assert.ok(exit.cancelled && enter.cancelled);
  act(() => ui.size.onfinish());
  assert.equal(panel.hidden, true);
});

test("전체 너비에서 줄을 바꾸는 이웃 카드는 투명할 때만 다른 열로 옮긴다", (t) => {
  const ui = mount(t, true);
  const neighbor = document.createElement("section");
  ui.state.card.current.after(neighbor);
  neighbor.getBoundingClientRect = () =>
    ui.state.open
      ? { left: 0, top: 400, height: 320 }
      : { left: 360, top: 0, height: 320 };
  ui.toggle();
  const { frames } = ui.motionOf(neighbor);
  assert.equal(frames[0].translate, "360px -400px");
  assert.deepEqual(
    frames.map((frame) => frame.opacity),
    [1, 0, 0, 1],
  );
  assert.equal(frames[1].translate, frames[0].translate);
  assert.equal(frames[2].translate, "0 -12px");
  assert.equal(frames[3].translate, "0 0");
});

test("아코디언은 응답이 도착하면 위에서부터 열고 아래에서부터 닫는다", (t) => {
  const ui = mount(t, false);
  ui.toggle();
  assert.equal(ui.rows.length, 0);
  ui.load(3);
  const opening = ui.rows;
  assert.deepEqual(
    opening.map((a) => a.options.delay),
    [0, 40, 80],
  );
  assert.deepEqual(opening[0].frames, [
    { opacity: 0, translate: "0 -10px" },
    { opacity: 1, translate: "0 0px" },
  ]);
  ui.load(3);
  assert.equal(ui.rows[0], opening[0]);
  ui.toggle();
  assert.ok(opening.every((a) => a.cancelled));
  const closing = ui.rows;
  assert.deepEqual(
    closing.map((a) => a.options.delay),
    [60, 30, 0],
  );
  assert.equal(closing[0].frames[1].opacity, 0);
  ui.toggle();
  assert.ok(closing.every((a) => a.cancelled));
  assert.equal(ui.rows[0].frames[0].opacity, 0.4);
});

test("방문 복원·모션 줄이기·전체 너비 카드에서는 회차별 시차를 주지 않는다", (t) => {
  for (const [inline, reduced] of [
    [false, true],
    [true, false],
  ]) {
    const ui = mount(t, inline, reduced);
    ui.load(3);
    ui.toggle();
    assert.equal(ui.rows.length, 0);
  }
  const restored = mount(t, false);
  act(restored.state.restore);
  restored.load(3);
  assert.equal(restored.rows.length, 0);
});

test("긴 목차를 스크롤하면 현재 보이는 회차만 패널과 함께 접는다", (t) => {
  const ui = mount(t, false);
  ui.load(30);
  ui.toggle();
  const list = ui.state.panel.current.querySelector("ol");
  Object.defineProperty(list, "clientHeight", { value: 198 });
  Object.defineProperty(list.children[0], "clientHeight", { value: 44 });
  list.scrollTop = 44 * 10 + 30;
  ui.toggle();
  assert.deepEqual(
    ui.rows.map((a) => Number(a.target.textContent)),
    [11, 12, 13, 14, 15, 16],
  );
  assert.ok(
    ui.rows.every(
      ({ options }) =>
        options.delay + options.duration <= ui.size.options.duration,
    ),
  );
});

for (const inline of [false, true]) {
  test(`${inline ? "inline" : "accordion"} 닫는 중 재열기와 마지막 닫기`, (t) => {
    const ui = mount(t, inline);
    ui.toggle();
    assert.equal(ui.state.open, true);
    ui.toggle();
    const closing = ui.size;
    assert.equal(ui.state.open, false);
    assert.equal(ui.state.visible, true);
    assert.equal(ui.state.panel.current.inert, true);
    ui.toggle();
    assert.ok(closing.cancelled);
    assert.equal(closing.onfinish, null);
    assert.equal(ui.state.panel.current.inert, false);
    ui.toggle();
    act(() => ui.size.onfinish());
    assert.equal(ui.state.visible, false);
  });
}

test("모션 줄이기와 방문 기록 복원은 즉시 표시한다", (t) => {
  const ui = mount(t, true, true);
  act(ui.state.restore);
  assert.equal(ui.state.open, true);
  ui.toggle();
  assert.equal(ui.state.visible, false);
  ui.toggle();
  assert.equal(ui.state.visible, true);
  assert.equal(ui.size, undefined);
});

test("첫 애니메이션 종료 후 회차가 도착해도 이전 높이부터 이어 간다", (t) => {
  const ui = mount(t, false);
  let height = 210;
  ui.state.card.current.getBoundingClientRect = () => ({ height });
  ui.toggle();
  ui.size.playState = "finished";
  height = 384;
  Object.defineProperty(ui.state.panel.current, "offsetHeight", { value: 174 });
  ui.resize();
  assert.deepEqual(
    ui.size.frames.map((frame) => frame.height),
    ["210px", "384px"],
  );
});
