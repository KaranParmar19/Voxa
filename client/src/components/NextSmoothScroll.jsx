import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { SmoothScrollContext, scrollToPage } from "../context/SmoothScrollContext";

export default function NextSmoothScroll({ children, disabled = false }) {
  const { pathname, search, hash } = useLocation();
  const route = pathname + search;
  const previousRoute = useRef(null);
  const listeners = useRef(new Set());
  const progressFill = useRef(null);
  const lastPastThreshold = useRef(false);
  const [showTop, setShowTop] = useState(false);

  useLayoutEffect(() => {
    const oldRestoration = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => {
      history.scrollRestoration = oldRestoration;
    };
  }, []);

  useLayoutEffect(() => {
    if (previousRoute.current === route) return;
    previousRoute.current = route;

    let target;
    try {
      target = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    } catch {
      // An invalid fragment should still allow the route to open.
    }
    if (target) target.scrollIntoView({ behavior: "instant", block: "start" });
    else scrollToPage(0, { immediate: true });
  }, [route, hash]);

  const subscribe = useCallback((listener) => {
    listeners.current.add(listener);
    return () => listeners.current.delete(listener);
  }, []);

  useEffect(() => {
    if (disabled) return;

    const update = () => {
      const root = document.scrollingElement || document.documentElement;
      const position = window.scrollY;
      const max = root.scrollHeight - root.clientHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, position / max)) : 0;
      progressFill.current.style.transform = `scaleX(${progress})`;
      const pastThreshold = position > 420;
      if (lastPastThreshold.current !== pastThreshold) {
        lastPastThreshold.current = pastThreshold;
        setShowTop(pastThreshold);
      }
      listeners.current.forEach((listener) => listener({ progress, scroll: position }));
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    const resize = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    resize?.observe(document.body);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      resize?.disconnect();
    };
  }, [disabled]);

  const contextValue = useMemo(() => ({
    scrollTo: scrollToPage,
    subscribe,
  }), [subscribe]);

  return (
    <SmoothScrollContext.Provider value={contextValue}>
      {children}
      {!disabled && createPortal(
        <>
          <div ref={progressFill} className="vx-scroll-progress" aria-hidden="true" data-testid="smooth-scroll-progress" />
          <button
            type="button"
            className="vx-scroll-top"
            data-visible={showTop}
            data-testid="smooth-scroll-top-btn"
            aria-label="Scroll to top"
            tabIndex={showTop ? 0 : -1}
            onClick={() => scrollToPage(0)}
          >
            <svg width="52%" height="52%" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 15l6-6 6 6" />
            </svg>
          </button>
        </>,
        document.body
      )}
    </SmoothScrollContext.Provider>
  );
}
