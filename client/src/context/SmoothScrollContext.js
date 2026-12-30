import { createContext, useContext } from "react";

export const SmoothScrollContext = createContext({
  lenis: { current: null },
  scrollTo: (target, options = {}) => {
    if (typeof window === "undefined") return;
    if (typeof target === "number") {
      window.scrollTo?.({
        top: target,
        behavior: options.immediate ? "auto" : "smooth",
      });
    } else if (target && typeof target.scrollIntoView === "function") {
      target.scrollIntoView({
        behavior: options.immediate ? "auto" : "smooth",
        block: "start",
      });
    }
  },
  subscribe: (listener) => {
    if (typeof window === "undefined" || typeof listener !== "function") {
      return () => {};
    }
    const handler = () => listener({ scroll: window.scrollY || 0 });
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  },
});

export function useSmoothScroll() {
  return useContext(SmoothScrollContext);
}
