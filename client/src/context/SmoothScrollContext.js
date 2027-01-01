import { createContext, useContext } from "react";

export function scrollToPage(target, { immediate = false, offset } = {}) {
  const behavior = immediate || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ? "instant" : "smooth";
  const element = typeof target === "string" && target.startsWith("#")
    ? document.getElementById(target.slice(1)) : target;

  if (element instanceof Element) {
    if (offset === undefined) {
      element.scrollIntoView?.({ behavior, block: "start" });
      return;
    }
    window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY + offset, behavior });
  } else if (typeof target === "number") {
    window.scrollTo({ top: target + (offset ?? 0), behavior });
  }
}

export const SmoothScrollContext = createContext({
  scrollTo: scrollToPage,
  subscribe: (listener) => {
    const handler = () => listener({ scroll: window.scrollY });
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  },
});

export function useSmoothScroll() {
  return useContext(SmoothScrollContext);
}
