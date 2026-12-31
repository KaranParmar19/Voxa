import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";

const mockLenisInstances = [];

vi.mock("lenis", () => {
  return {
    default: class MockLenis {
      constructor(options) {
        this.options = options;
        this.progress = 0;
        this.animatedScroll = 0;
        this.listeners = {};
        this.raf = vi.fn();
        this.scrollTo = vi.fn();
        this.stop = vi.fn();
        this.start = vi.fn();
        this.destroy = vi.fn();
        mockLenisInstances.push(this);
      }
      on(event, cb) {
        if (!this.listeners[event]) this.listeners[event] = [];
        this.listeners[event].push(cb);
      }
      off(event, cb) {
        if (!this.listeners[event]) return;
        this.listeners[event] = this.listeners[event].filter((fn) => fn !== cb);
      }
      emit(event, payload) {
        (this.listeners[event] || []).forEach((cb) => cb(payload));
      }
    },
  };
});

import NextSmoothScroll from "../../components/NextSmoothScroll";
import { useSmoothScroll } from "../../context/SmoothScrollContext";

function ScrollTriggerChild({ targetId }) {
  const { scrollTo } = useSmoothScroll();
  return (
    <button
      type="button"
      onClick={() => {
        const el = document.getElementById(targetId);
        if (el) scrollTo(el, { offset: -20 });
      }}
    >
      Trigger Scroll
    </button>
  );
}

describe("NextSmoothScroll", () => {
  let originalMatchMedia;
  let originalInnerWidth;

  beforeEach(() => {
    mockLenisInstances.length = 0;
    document.body.style.overflow = "";
    document.documentElement.style.overflow = "";
    originalMatchMedia = window.matchMedia;
    originalInnerWidth = window.innerWidth;

    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      writable: true,
      value: 1280,
    });

    window.scrollTo = vi.fn();
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      writable: true,
      value: originalInnerWidth,
    });
    document.getElementById("__lenis-css__")?.remove();
  });

  it("initializes Lenis with mapped duration/easing and injects/cleans up ref-counted CSS", () => {
    const { unmount } = render(
      <NextSmoothScroll intensity={12} easing="snappy" preventSelectors=".monaco-editor">
        <div>Page content</div>
      </NextSmoothScroll>
    );

    expect(mockLenisInstances).toHaveLength(1);
    const instance = mockLenisInstances[0];
    expect(instance.options.duration).toBeCloseTo(1.2);
    expect(instance.options.smoothWheel).toBe(true);
    expect(typeof instance.options.easing).toBe("function");
    expect(document.getElementById("__lenis-css__")).toBeInTheDocument();

    const matchedEl = document.createElement("div");
    matchedEl.className = "monaco-editor";
    expect(instance.options.prevent(matchedEl)).toBe(true);

    unmount();
    expect(instance.destroy).toHaveBeenCalledTimes(1);
    expect(document.getElementById("__lenis-css__")).toBeNull();
  });

  it("renders progress bar and scroll-to-top button overlays and drives them via Lenis scroll events", () => {
    render(
      <NextSmoothScroll
        showProgress={true}
        progressColor="#F23B13"
        showScrollTop={true}
        scrollTopThreshold={300}
      >
        <div>Long page</div>
      </NextSmoothScroll>
    );

    const progress = screen.getByTestId("smooth-scroll-progress");
    const topBtn = screen.getByTestId("smooth-scroll-top-btn");
    expect(progress).toBeInTheDocument();
    expect(progress.style.background).toBe("rgb(242, 59, 19)");
    expect(topBtn.style.opacity).toBe("0");

    const instance = mockLenisInstances[0];
    act(() => {
      instance.emit("scroll", { progress: 0.5, animatedScroll: 450 });
    });

    expect(progress.style.transform).toBe("scaleX(0.5)");
    expect(topBtn.style.opacity).toBe("1");

    fireEvent.click(topBtn);
    expect(instance.scrollTo).toHaveBeenCalledWith(0);
  });

  it("smoothly scrolls same-page anchor links when smoothAnchors is enabled", () => {
    render(
      <NextSmoothScroll smoothAnchors={true} anchorOffset={16}>
        <a href="#workbench">Jump</a>
        <a href="#workbench" data-lenis-prevent>Native</a>
        <div id="workbench">Target</div>
      </NextSmoothScroll>
    );

    const instance = mockLenisInstances[0];
    const targetEl = document.getElementById("workbench");

    fireEvent.click(screen.getByText("Jump"));
    expect(instance.scrollTo).toHaveBeenCalledWith(targetEl, { offset: -16 });

    instance.scrollTo.mockClear();
    fireEvent.click(screen.getByText("Native"));
    expect(instance.scrollTo).not.toHaveBeenCalled();
  });

  it("exposes useSmoothScroll context for programmatic scrollTo", () => {
    render(
      <NextSmoothScroll anchorOffset={10}>
        <ScrollTriggerChild targetId="section-a" />
        <section id="section-a">Section A</section>
      </NextSmoothScroll>
    );

    const instance = mockLenisInstances[0];
    const targetEl = document.getElementById("section-a");
    fireEvent.click(screen.getByRole("button", { name: "Trigger Scroll" }));
    expect(instance.scrollTo).toHaveBeenCalledWith(targetEl, { offset: -20 });
  });

  it("respects prefers-reduced-motion and disableBelow width breakpoint", () => {
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    const { rerender } = render(
      <NextSmoothScroll respectReducedMotion={true} showProgress={true}>
        <div>Content</div>
      </NextSmoothScroll>
    );

    expect(mockLenisInstances).toHaveLength(0);
    expect(screen.getByTestId("smooth-scroll-progress")).toBeInTheDocument();

    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      writable: true,
      value: 600,
    });

    rerender(
      <NextSmoothScroll respectReducedMotion={true} disableBelow={768}>
        <div>Content</div>
      </NextSmoothScroll>
    );

    expect(mockLenisInstances).toHaveLength(0);
  });

  it("pauses Lenis when body overflow is hidden and resumes when restored", async () => {
    render(
      <NextSmoothScroll>
        <div>Modal test</div>
      </NextSmoothScroll>
    );

    const instance = mockLenisInstances[0];
    instance.stop.mockClear();
    instance.start.mockClear();

    await act(async () => {
      document.body.style.overflow = "hidden";
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(instance.stop).toHaveBeenCalled();

    await act(async () => {
      document.body.style.overflow = "";
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(instance.start).toHaveBeenCalled();
  });

  it("resets scroll to top on client-side history.pushState route change", async () => {
    render(
      <NextSmoothScroll resetScrollOnPageChange={true}>
        <div>Router content</div>
      </NextSmoothScroll>
    );

    const instance = mockLenisInstances[0];
    instance.scrollTo.mockClear();

    act(() => {
      window.history.pushState({}, "", "/docs");
    });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });

    expect(instance.scrollTo).toHaveBeenCalledWith(0, { immediate: true });
  });

  it("disables Lenis, CSS injection, and overlays when disabled={true}", () => {
    render(
      <NextSmoothScroll disabled={true} showProgress={true} showScrollTop={true}>
        <div>Room Workspace</div>
      </NextSmoothScroll>
    );

    expect(mockLenisInstances).toHaveLength(0);
    expect(document.getElementById("__lenis-css__")).toBeNull();
    expect(screen.queryByTestId("smooth-scroll-progress")).toBeNull();
    expect(screen.queryByTestId("smooth-scroll-top-btn")).toBeNull();
  });
});
