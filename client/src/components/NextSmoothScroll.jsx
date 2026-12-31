import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import Lenis from "lenis";
import { SmoothScrollContext } from "../context/SmoothScrollContext";

const LENIS_CSS = `
html.lenis, html.lenis body { height: auto; }
html.lenis.lenis-smooth, .lenis.lenis-smooth { scroll-behavior: auto !important; }
.lenis.lenis-smooth [data-lenis-prevent] { overscroll-behavior: contain; }
.lenis.lenis-stopped { overflow: hidden; }
.lenis.lenis-scrolling iframe { pointer-events: none; }
[data-testid="smooth-scroll-top-btn"]:focus-visible { outline: 3px solid #F23B13; outline-offset: 3px; }
`;

// Ref-count CSS so multiple instances share one style tag safely
let cssRefCount = 0;
function injectCSS() {
  cssRefCount++;
  if (cssRefCount > 1) return;
  const style = document.createElement("style");
  style.id = "__lenis-css__";
  style.textContent = LENIS_CSS;
  document.head.appendChild(style);
}
function removeCSS() {
  cssRefCount = Math.max(0, cssRefCount - 1);
  if (cssRefCount > 0) return;
  document.getElementById("__lenis-css__")?.remove();
}

// Easing curves used together with `duration` (Lenis ignores easing when `lerp`
// is set). Each maps progress 0..1 -> eased 0..1.
const EASINGS = {
  default: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  gentle: (t) => 1 - Math.pow(1 - t, 3),
  linear: (t) => t,
  snappy: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -12 * t)),
};

function getCornerStyle(corner, offset) {
  switch (corner) {
    case "bottom-left":
      return { left: offset, bottom: offset };
    case "bottom-center":
      return { left: "50%", bottom: offset };
    case "bottom-right":
    default:
      return { right: offset, bottom: offset };
  }
}

function getButtonTransform(corner, visible) {
  if (corner === "bottom-center") {
    return visible ? "translate(-50%, 0)" : "translate(-50%, 12px)";
  }
  return visible ? "translateY(0)" : "translateY(12px)";
}

const ChevronUp = ({ color }) => (
  <svg
    width="52%"
    height="52%"
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={2.4}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M6 15l6-6 6 6" />
  </svg>
);

const emptySubscribe = () => () => {};

/**
 * NextSmoothScroll — Adapted from Framer NextSmoothScroll (Lenis smooth scrolling).
 * Powers site-wide smooth wheel scrolling, scroll progress indicator,
 * scroll-to-top button, anchor smoothing, modal scroll locking, and route scroll reset.
 */
export default function NextSmoothScroll(props) {
  const {
    children = null,
    disabled = false,
    intensity = 10,
    easing = "default",
    orientation = "vertical",
    wheelMultiplier = 1,
    touchMultiplier = 1,
    smoothTouch = false,
    respectReducedMotion = true,
    disableBelow = 0,
    infinite = false,
    resetScrollOnPageChange = true,
    preventSelectors = "",
    smoothAnchors = false,
    anchorOffset = 0,
    showProgress = false,
    progressColor = "#6019FE",
    progressHeight = 4,
    progressPosition = "top",
    showScrollTop = false,
    scrollTopThreshold = 400,
    scrollTopCorner = "bottom-right",
    scrollTopColor = "#111111",
    scrollTopIconColor = "#FFFFFF",
    scrollTopSize = 48,
    scrollTopOffset = 24,
    scrollTopRadius = 24,
    style,
  } = props;

  const lenisRef = useRef(null);
  const listenersRef = useRef(new Set());
  const rafRef = useRef(0);
  const scrollRestorationRef = useRef(null);
  const progressFillRef = useRef(null);
  const thresholdRef = useRef(scrollTopThreshold);
  const anchorOffsetRef = useRef(anchorOffset);
  const lastPastRef = useRef(false);

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [enabledByWidth, setEnabledByWidth] = useState(() =>
    typeof window === "undefined"
      ? true
      : !disableBelow || window.innerWidth >= disableBelow
  );
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window === "undefined" || !window.matchMedia
      ? false
      : window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  // Whether the Lenis smooth-scroll engine should actually run. Below the
  // breakpoint, when explicitly disabled, or under reduced-motion we fall
  // back to native scrolling while still powering overlays (unless disabled).
  const useLenis =
    !disabled &&
    enabledByWidth &&
    !(respectReducedMotion && reducedMotion);

  useEffect(() => {
    thresholdRef.current = scrollTopThreshold;
  }, [scrollTopThreshold]);

  useEffect(() => {
    anchorOffsetRef.current = anchorOffset;
  }, [anchorOffset]);

  // CSS injection with ref counting
  useEffect(() => {
    if (disabled || typeof document === "undefined") return;
    injectCSS();
    return removeCSS;
  }, [disabled]);

  // Track the disable-below-width breakpoint
  useEffect(() => {
    if (typeof window === "undefined") return;
    const check = () =>
      setEnabledByWidth(!disableBelow || window.innerWidth >= disableBelow);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [disableBelow]);

  // Track prefers-reduced-motion
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  // Init Lenis (or a native scroll fallback) and drive the overlays
  useEffect(() => {
    if (disabled || typeof window === "undefined") {
      lastPastRef.current = false;
      return;
    }

    const updateOverlays = (progress, position) => {
      const clamped = Math.min(1, Math.max(0, progress || 0));
      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${clamped})`;
      }
      const past = position > thresholdRef.current;
      if (past !== lastPastRef.current) {
        lastPastRef.current = past;
        setShowTopBtn(past);
      }
    };

    // Opt-in: keep native scrolling inside areas matching these selectors.
    // Evaluated lazily by Lenis per scroll event on the event's own
    // ancestor path. Lenis also honors `data-lenis-prevent` natively.
    const selectors = (preventSelectors || "").trim();
    const preventInside = (node) => {
      if (!selectors || !node || typeof node.matches !== "function") {
        return false;
      }
      try {
        return node.matches(selectors);
      } catch {
        return false;
      }
    };

    if (useLenis) {
      const lenis = new Lenis({
        duration: Math.max(0.1, (intensity ?? 10) / 10),
        easing: EASINGS[easing] || EASINGS.default,
        orientation,
        gestureOrientation: orientation,
        smoothWheel: true,
        syncTouch: smoothTouch,
        wheelMultiplier: wheelMultiplier ?? 1,
        touchMultiplier: touchMultiplier ?? 1,
        infinite,
        prevent: preventInside,
      });

      lenisRef.current = lenis;

      const onScroll = (e) => {
        const progress = typeof e?.progress === "number" ? e.progress : 0;
        const position = e?.animatedScroll ?? e?.scroll ?? window.scrollY ?? 0;
        updateOverlays(progress, position);
        listenersRef.current.forEach((fn) => fn(e));
      };

      lenis.on?.("scroll", onScroll);

      // Keep Lenis scroll bounds accurate whenever page height changes dynamically
      let resizeRaf = 0;
      const scheduleResize = () => {
        if (resizeRaf) return;
        resizeRaf = requestAnimationFrame(() => {
          resizeRaf = 0;
          lenisRef.current?.resize?.();
        });
      };
      const bodyObserver =
        typeof ResizeObserver === "function" && document.body
          ? new ResizeObserver(scheduleResize)
          : null;
      bodyObserver?.observe(document.body);

      const raf = (time) => {
        if (lenisRef.current) {
          lenisRef.current.raf(time);
          rafRef.current = requestAnimationFrame(raf);
        }
      };
      rafRef.current = requestAnimationFrame(raf);

      updateOverlays(
        lenis.progress ?? 0,
        lenis.animatedScroll ?? window.scrollY ?? 0
      );

      return () => {
        if (resizeRaf) cancelAnimationFrame(resizeRaf);
        bodyObserver?.disconnect();
        lenis.off?.("scroll", onScroll);
        cancelAnimationFrame(rafRef.current);
        lenis.destroy();
        lenisRef.current = null;
      };
    }

    // Native fallback — keep progress bar / scroll-to-top working
    const computeNative = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const position = window.scrollY || doc.scrollTop || 0;
      const progress = max > 0 ? position / max : 0;
      updateOverlays(progress, position);
      listenersRef.current.forEach((fn) =>
        fn({ progress, scroll: position, animatedScroll: position })
      );
    };

    computeNative();
    window.addEventListener("scroll", computeNative, { passive: true });
    window.addEventListener("resize", computeNative);

    return () => {
      window.removeEventListener("scroll", computeNative);
      window.removeEventListener("resize", computeNative);
    };
  }, [
    disabled,
    useLenis,
    intensity,
    easing,
    orientation,
    smoothTouch,
    wheelMultiplier,
    touchMultiplier,
    infinite,
    preventSelectors,
  ]);

  // Manual scroll restoration + force-to-top on first mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (scrollRestorationRef.current === null) {
      scrollRestorationRef.current = history.scrollRestoration || "auto";
      try {
        history.scrollRestoration = "manual";
      } catch {
        // Ignore browsers blocking scrollRestoration writes
      }
    }

    requestAnimationFrame(() => {
      if (window.location.hash) {
        try {
          const target = document.querySelector(
            decodeURIComponent(window.location.hash)
          );
          if (target) {
            if (lenisRef.current) {
              lenisRef.current.scrollTo(target, {
                immediate: true,
                offset: -(anchorOffsetRef.current || 0),
              });
            } else {
              target.scrollIntoView({ behavior: "auto", block: "start" });
            }
            return;
          }
        } catch {
          // Invalid selector hash; fall through to top reset
        }
      }

      window.scrollTo?.(0, 0);
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
      if (lenisRef.current) {
        lenisRef.current.scrollTo(0, { immediate: true });
      }
    });

    return () => {
      if (scrollRestorationRef.current != null) {
        try {
          history.scrollRestoration = scrollRestorationRef.current;
        } catch {
          // Ignore browsers blocking scrollRestoration writes
        }
        scrollRestorationRef.current = null;
      }
    };
  }, []);

  // Reset scroll position on client-side route changes (pathname + search)
  useEffect(() => {
    if (typeof window === "undefined" || !resetScrollOnPageChange) return;

    const getRouteKey = () =>
      `${window.location.pathname}${window.location.search}`;
    const routeRef = { current: getRouteKey() };

    const forceScrollToTop = (immediate = true) => {
      requestAnimationFrame(() => {
        if (window.location.hash) {
          try {
            const target = document.querySelector(
              decodeURIComponent(window.location.hash)
            );
            if (target) {
              if (lenisRef.current) {
                lenisRef.current.scrollTo(target, {
                  immediate,
                  offset: -(anchorOffsetRef.current || 0),
                });
              } else {
                target.scrollIntoView({
                  behavior: immediate ? "auto" : "smooth",
                  block: "start",
                });
              }
              return;
            }
          } catch {
            // Fall back to top scroll
          }
        }

        if (lenisRef.current) {
          lenisRef.current.resize?.();
          lenisRef.current.scrollTo(0, { immediate });
        } else {
          window.scrollTo?.(0, 0);
        }
      });
    };

    const handleRouteChange = () => {
      const nextRoute = getRouteKey();
      if (routeRef.current === nextRoute) return;
      routeRef.current = nextRoute;
      forceScrollToTop(true);
    };

    const patchHistoryMethod = (original) =>
      function (...args) {
        const value = original.apply(history, args);
        const nextRoute = getRouteKey();
        if (routeRef.current !== nextRoute) {
          routeRef.current = nextRoute;
          forceScrollToTop(true);
        }
        return value;
      };

    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;
    history.pushState = patchHistoryMethod(originalPushState);
    history.replaceState = patchHistoryMethod(originalReplaceState);
    window.addEventListener("popstate", handleRouteChange);

    return () => {
      history.pushState = originalPushState;
      history.replaceState = originalReplaceState;
      window.removeEventListener("popstate", handleRouteChange);
    };
  }, [resetScrollOnPageChange]);

  // Stop/start observer — pause smoothing while a modal/overlay locks scroll.
  useEffect(() => {
    if (disabled || typeof document === "undefined") return;

    const check = () => {
      if (!lenisRef.current) return;
      const htmlHidden = document.documentElement?.style?.overflow === "hidden";
      const bodyHidden = document.body?.style?.overflow === "hidden";
      const stopEl = document.querySelector(
        "[data-frameruni-stop-scroll], [data-lenis-stop], dialog[open]"
      );
      if (htmlHidden || bodyHidden || stopEl) {
        lenisRef.current.stop();
      } else {
        lenisRef.current.start();
      }
    };

    check();
    const obs = new MutationObserver(check);
    const targets = [document.documentElement, document.body].filter(Boolean);
    targets.forEach((el) =>
      obs.observe(el, { attributes: true, attributeFilter: ["style", "class"] })
    );

    return () => obs.disconnect();
  }, [disabled, useLenis]);

  // Smooth anchor links — delegated click listener for same-page #hash links
  useEffect(() => {
    if (disabled || typeof document === "undefined" || !smoothAnchors) return;

    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const a = e.target?.closest?.("a[href]");
      if (!a) return;
      if (a.target && a.target !== "_self") return;
      if (a.hasAttribute("data-lenis-prevent")) return;

      let url;
      try {
        url = new URL(a.href, window.location.href);
      } catch {
        return;
      }

      if (
        url.origin !== window.location.origin ||
        url.pathname !== window.location.pathname ||
        url.search !== window.location.search ||
        !url.hash
      ) {
        return;
      }

      let el = null;
      try {
        el = document.querySelector(decodeURIComponent(url.hash));
      } catch {
        el = null;
      }
      if (!el) return;

      e.preventDefault();
      if (lenisRef.current) {
        const margin =
          parseInt(window.getComputedStyle(el).scrollMarginTop, 10) || 0;
        lenisRef.current.scrollTo(el, {
          offset: -(margin + (anchorOffsetRef.current || 0)),
        });
      } else {
        el.scrollIntoView({
          behavior: respectReducedMotion && reducedMotion ? "auto" : "smooth",
          block: "start",
        });
      }
    };

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [disabled, smoothAnchors, respectReducedMotion, reducedMotion]);

  const scrollTo = useCallback(
    (target, options = {}) => {
      if (typeof window === "undefined") return;

      let resolved = target;
      if (typeof target === "string" && target.startsWith("#")) {
        resolved = document.querySelector(target) || target;
      }

      if (lenisRef.current) {
        const defaultOffset =
          resolved instanceof Element
            ? -(
                (parseInt(
                  window.getComputedStyle(resolved).scrollMarginTop,
                  10
                ) || 0) + (anchorOffsetRef.current || 0)
              )
            : 0;
        lenisRef.current.scrollTo(resolved, {
          offset: options.offset ?? defaultOffset,
          ...options,
        });
        return;
      }

      const behavior =
        options.immediate || (respectReducedMotion && reducedMotion)
          ? "auto"
          : "smooth";
      if (typeof resolved === "number") {
        window.scrollTo?.({ top: resolved, behavior });
      } else if (resolved && typeof resolved.scrollIntoView === "function") {
        resolved.scrollIntoView({ behavior, block: "start" });
      }
    },
    [respectReducedMotion, reducedMotion]
  );

  const handleScrollTop = useCallback(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0);
    } else if (typeof window !== "undefined") {
      window.scrollTo?.({
        top: 0,
        behavior: respectReducedMotion && reducedMotion ? "auto" : "smooth",
      });
    }
  }, [respectReducedMotion, reducedMotion]);

  const subscribe = useCallback((listener) => {
    if (typeof listener !== "function") return () => {};
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const contextValue = useMemo(
    () => ({ lenis: lenisRef, scrollTo, subscribe }),
    [scrollTo, subscribe]
  );

  const progressEdge =
    progressPosition === "bottom" ? { bottom: 0 } : { top: 0 };
  const effectiveShowTopBtn = !disabled && showTopBtn;

  const overlays =
    !disabled && mounted && typeof document !== "undefined"
      ? createPortal(
          <>
            {showProgress && (
              <div
                ref={progressFillRef}
                data-testid="smooth-scroll-progress"
                aria-hidden="true"
                style={{
                  position: "fixed",
                  left: 0,
                  ...progressEdge,
                  width: "100%",
                  height: progressHeight,
                  background: progressColor,
                  transformOrigin: "0 50%",
                  transform: "scaleX(0)",
                  willChange: "transform",
                  pointerEvents: "none",
                  zIndex: 2147483646,
                }}
              />
            )}
            {showScrollTop && (
              <button
                type="button"
                data-testid="smooth-scroll-top-btn"
                aria-label="Scroll to top"
                onClick={handleScrollTop}
                tabIndex={effectiveShowTopBtn ? 0 : -1}
                style={{
                  position: "fixed",
                  ...getCornerStyle(scrollTopCorner, scrollTopOffset),
                  width: scrollTopSize,
                  height: scrollTopSize,
                  borderRadius: scrollTopRadius,
                  background: scrollTopColor,
                  color: scrollTopIconColor,
                  border: "none",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
                  opacity: effectiveShowTopBtn ? 1 : 0,
                  transform: getButtonTransform(
                    scrollTopCorner,
                    effectiveShowTopBtn
                  ),
                  transition: "opacity .25s ease, transform .25s ease",
                  pointerEvents: effectiveShowTopBtn ? "auto" : "none",
                  zIndex: 2147483647,
                  padding: 0,
                }}
              >
                <ChevronUp color={scrollTopIconColor} />
              </button>
            )}
          </>,
          document.body
        )
      : null;

  return (
    <SmoothScrollContext.Provider value={contextValue}>
      {style ? <div style={style}>{children}</div> : children}
      {overlays}
    </SmoothScrollContext.Provider>
  );
}

NextSmoothScroll.displayName = "Next Smooth Scroll";
