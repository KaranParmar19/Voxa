import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Link } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import NextSmoothScroll from "../../components/NextSmoothScroll";
import { useSmoothScroll } from "../../context/SmoothScrollContext";

function ScrollActions({ listener }) {
  const { scrollTo, subscribe } = useSmoothScroll();
  return (
    <>
      <button onClick={() => scrollTo(document.getElementById("workbench"), { offset: -20 })}>Go to demo</button>
      <button onClick={() => subscribe(listener)}>Subscribe</button>
      <Link to="/docs">Read docs</Link>
      <a href="#workbench">Workbench</a>
      <section id="workbench" />
    </>
  );
}

function renderPage(children, props = {}) {
  return render(<MemoryRouter><NextSmoothScroll {...props}>{children}</NextSmoothScroll></MemoryRouter>);
}

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: false });
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(1900);
  vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(900);
  vi.stubGlobal("scrollY", 0);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("reports native scroll and updates the progress and scroll-to-top controls", () => {
  const listener = vi.fn();
  renderPage(<ScrollActions listener={listener} />);
  const progress = screen.getByTestId("smooth-scroll-progress");
  const button = screen.getByTestId("smooth-scroll-top-btn");
  expect(button).toHaveAttribute("tabindex", "-1");

  fireEvent.click(screen.getByText("Subscribe"));
  window.scrollY = 500;
  fireEvent.scroll(window);
  expect(progress.style.transform).toBe("scaleX(0.5)");
  expect(button).toHaveAttribute("tabindex", "0");
  expect(listener).toHaveBeenLastCalledWith({ progress: 0.5, scroll: 500 });

  fireEvent.click(button);
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "smooth" });
});

it("leaves wheel input and fragment links to the browser", () => {
  renderPage(<ScrollActions />);
  const link = screen.getByText("Workbench");
  expect(fireEvent.wheel(link, { deltaY: 120, cancelable: true })).toBe(true);
  expect(fireEvent.click(link)).toBe(true);
  expect(link).toHaveAttribute("href", "#workbench");
});

it("honors explicit offsets and reads the current reduced-motion preference", () => {
  renderPage(<ScrollActions />);
  vi.spyOn(document.getElementById("workbench"), "getBoundingClientRect").mockReturnValue({ top: 400 });
  window.scrollY = 100;
  window.matchMedia.mockReturnValue({ matches: true });

  fireEvent.click(screen.getByText("Go to demo"));
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 480, behavior: "instant" });
});

it("resets on a committed router navigation without patching browser history", () => {
  const originalPushState = history.pushState;
  renderPage(<ScrollActions />);
  window.scrollTo.mockClear();
  act(() => screen.getByText("Read docs").click());

  expect(history.pushState).toBe(originalPushState);
  expect(window.scrollTo).toHaveBeenCalledTimes(1);
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "instant" });
});

it("keeps page scroll controls out of room routes", () => {
  renderPage(<p>Room workspace</p>, { disabled: true });
  expect(screen.getByText("Room workspace")).toBeInTheDocument();
  expect(screen.queryByTestId("smooth-scroll-progress")).toBeNull();
  expect(screen.queryByTestId("smooth-scroll-top-btn")).toBeNull();
});
