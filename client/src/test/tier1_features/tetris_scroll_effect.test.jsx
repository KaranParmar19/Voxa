import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import TetrisScrollEffect from "../../components/TetrisScrollEffect";

describe("TetrisScrollEffect component", () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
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
});
