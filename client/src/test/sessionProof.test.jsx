import { afterEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import SessionProof from "../components/SessionProof";
import { SmoothScrollContext } from "../context/SmoothScrollContext";

const chapter = name => screen.getByRole("button", { name });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("keeps all three chapters reachable without motion or a scroll track", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const onTryBoard = vi.fn();
  const { container } = render(<SessionProof onTryBoard={onTryBoard} />);
  expect(container.firstChild).not.toHaveAttribute("data-pinned");
  expect(chapter("Before")).toHaveAttribute("aria-pressed", "true");
  fireEvent.keyDown(chapter("Before"), { key: "ArrowRight" });
  expect(chapter("Together")).toHaveFocus();
  expect(screen.getByRole("heading", { name: /one shared room/i })).toBeVisible();
  fireEvent.keyDown(chapter("Together"), { key: "End" });
  expect(chapter("Ready")).toHaveAttribute("aria-pressed", "true");
  expect(container.querySelector("[data-stamp]").style.opacity).toBe("1");
  fireEvent.click(chapter("Try the shared board"));
  expect(onTryBoard).toHaveBeenCalledOnce();
  fireEvent.click(chapter("Before"));
  expect(container.querySelector("[data-version]")).toHaveTextContent("v2");
});

it("tracks both scroll directions, jumps to a chapter and releases the page if text outgrows it", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("IntersectionObserver", undefined);
  vi.stubGlobal("ResizeObserver", undefined);
  const scrollTo = vi.fn();
  let nextFrame;
  vi.stubGlobal("requestAnimationFrame", callback => { nextFrame = callback; return 42; });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function () {
    return this.id === "room-assembly" ? 1600 : 600;
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top: 0, height: 600 });
  const { container, unmount } = render(
    <SmoothScrollContext.Provider value={{ scrollTo }}><SessionProof /></SmoothScrollContext.Provider>
  );
  const section = container.firstChild;
  const version = section.querySelector("[data-version]");
  expect(section).toHaveAttribute("data-pinned");
  Object.defineProperty(section.firstChild, "scrollHeight", { value: window.innerHeight + 1 });
  fireEvent.resize(window);
  expect(section).toHaveAttribute("data-pinned");
  fireEvent.click(chapter("Together"));
  expect(scrollTo).toHaveBeenCalledWith(500, { immediate: true });
  expect(chapter("Together")).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(chapter("See the handoff"));
  expect(chapter("Ready")).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(chapter("Before"));
  fireEvent.click(chapter("See how Voxa helps"));
  expect(chapter("Together")).toHaveAttribute("aria-pressed", "true");
  const scroll = y => {
    section.getBoundingClientRect = () => ({ top: -y });
    fireEvent.scroll(window);
    act(() => nextFrame());
  };
  scroll(500);
  expect(version).toHaveTextContent("v3");
  expect(chapter("Together")).toHaveAttribute("aria-pressed", "true");
  scroll(980);
  expect(chapter("Ready")).toHaveAttribute("aria-pressed", "true");
  scroll(20);
  expect(version).toHaveTextContent("v2");
  section.firstChild.firstElementChild.getBoundingClientRect = () => ({ height: window.innerHeight + 100 });
  fireEvent.resize(window);
  expect(section).not.toHaveAttribute("data-pinned");
  fireEvent.click(chapter("Ready"));
  expect(chapter("Ready")).toHaveAttribute("aria-pressed", "true");
  const remove = vi.spyOn(window, "removeEventListener");
  unmount();
  expect(remove).toHaveBeenCalledWith("scroll", expect.any(Function));
});
