import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { act, render, screen, fireEvent } from "@testing-library/react";
import TetrisScrollEffect from "../../components/TetrisScrollEffect";

describe("TetrisScrollEffect component", () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders the sticky scroll canvas and quiet top chapter controls", () => {
    const { container } = render(<TetrisScrollEffect />);
    expect(container.querySelector(".vx-tetris-track")).not.toBeNull();
    expect(container.querySelector("canvas.vx-tetris-canvas")).not.toBeNull();

    const beforeBtn = screen.getByRole("button", { name: /^Before$/i });
    const togetherBtn = screen.getByRole("button", { name: /^Together$/i });
    const readyBtn = screen.getByRole("button", { name: /^Ready$/i });

    expect(beforeBtn).toHaveAttribute("aria-pressed", "true");
    expect(togetherBtn).toHaveAttribute("aria-pressed", "false");
    expect(readyBtn).toHaveAttribute("aria-pressed", "false");

    const scrollSpy = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    fireEvent.click(togetherBtn);
    expect(scrollSpy).toHaveBeenCalled();
  });

  it("renders the accessible static summary fallback under prefers-reduced-motion", () => {
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    const { container } = render(<TetrisScrollEffect />);
    expect(container.querySelector(".vx-tetris-static")).not.toBeNull();
    expect(container.querySelector("canvas.vx-tetris-canvas")).toBeNull();
    expect(screen.getByText(/One shared room/i)).toBeInTheDocument();
  });

  it("cleans up scroll listeners and animation frames cleanly on unmount", () => {
    const removeSpy = vi.spyOn(window, "removeEventListener");
    const { unmount } = render(<TetrisScrollEffect />);
    unmount();
    expect(removeSpy).toHaveBeenCalledWith("scroll", expect.any(Function));
    expect(removeSpy).toHaveBeenCalledWith("resize", expect.any(Function));
  });

  it("uses the latest scroll position on re-entry and moves the rail between identical canvas frames", () => {
    let onIntersection;
    let frame;
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback) { onIntersection = callback; }
      observe() {}
      disconnect() {}
    });
    const requestFrame = vi.fn(callback => { frame = callback; return 1; });
    vi.stubGlobal("requestAnimationFrame", requestFrame);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(1900);
    const { container } = render(<TetrisScrollEffect />);
    const track = container.querySelector(".vx-tetris-track");
    const stage = container.querySelector(".vx-tetris-sticky");
    const fill = container.querySelector(".vx-tetris-progress-fill");
    Object.defineProperty(stage, "clientHeight", { value: 900 });
    track.getBoundingClientRect = () => ({ top: -980 });

    fireEvent.scroll(window);
    expect(requestFrame).not.toHaveBeenCalled();
    act(() => {
      onIntersection([{ isIntersecting: true }]);
      frame();
    });
    expect(screen.getByRole("button", { name: /^Ready$/i })).toHaveAttribute("aria-pressed", "true");

    act(() => onIntersection([{ isIntersecting: false }]));
    track.getBoundingClientRect = () => ({ top: -530 });
    act(() => {
      onIntersection([{ isIntersecting: true }]);
      frame();
    });
    expect(screen.getByRole("button", { name: /^Together$/i })).toHaveAttribute("aria-pressed", "true");
    expect(fill.style.transform).toBe("scaleX(0.5300)");
    track.getBoundingClientRect = () => ({ top: -510 });
    fireEvent.scroll(window);
    act(() => frame());
    expect(fill.style.transform).toBe("scaleX(0.5100)");
  });
});
