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
});

export function useSmoothScroll() {
  return useContext(SmoothScrollContext);
}
