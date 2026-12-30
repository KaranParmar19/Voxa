import { useLayoutEffect, useRef } from "react";
import { useSmoothScroll } from "../context/SmoothScrollContext";

const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const smoothstep = (t) => t * t * (3 - 2 * t);

/**
 * Sutherland-Hodgman clip of a convex polygon against a half-plane:
 * keepSide = -1 keeps (P - M) . N <= 0  (remaining unturned sheet)
 * keepSide = +1 keeps (P - M) . N >= 0  (peeled corner to reflect as the curled flap)
 */
function clipHalfPlane(poly, mx, my, nx, ny, keepSide) {
  const out = [];
  const count = poly.length;
  if (!count) return out;

  const evalDist = (p) => ((p[0] - mx) * nx + (p[1] - my) * ny) * keepSide;

  let prev = poly[count - 1];
  let prevD = evalDist(prev);
  let prevIn = prevD >= -1e-4;

  for (let i = 0; i < count; i += 1) {
    const curr = poly[i];
    const currD = evalDist(curr);
    const currIn = currD >= -1e-4;

    if (currIn !== prevIn) {
      const denom = prevD - currD;
      const t = Math.abs(denom) > 1e-6 ? prevD / denom : 0;
      out.push([
        prev[0] + (curr[0] - prev[0]) * t,
        prev[1] + (curr[1] - prev[1]) * t,
      ]);
    }
    if (currIn) out.push(curr);

    prev = curr;
    prevD = currD;
    prevIn = currIn;
  }

  return out;
}

function reflectPoint(p, mx, my, nx, ny, nLenSq) {
  const dot = (p[0] - mx) * nx + (p[1] - my) * ny;
  const k = (2 * dot) / nLenSq;
  return [p[0] - k * nx, p[1] - k * ny];
}

function toCssPolygon(poly, w, h) {
  if (!poly.length) return "polygon(0% 0%, 0% 0%, 0% 0%)";
  return (
    "polygon(" +
    poly
      .map(
        (p) =>
          `${((p[0] / w) * 100).toFixed(3)}% ${((p[1] / h) * 100).toFixed(3)}%`
      )
      .join(", ") +
    ")"
  );
}

function toSvgPath(poly) {
  if (!poly.length) return "";
  let d = `M${poly[0][0].toFixed(1)} ${poly[0][1].toFixed(1)}`;
  for (let i = 1; i < poly.length; i += 1) {
    d += `L${poly[i][0].toFixed(1)} ${poly[i][1].toFixed(1)}`;
  }
  return d + "Z";
}

/**
 * Find the two intersection endpoints where the fold line crosses the [0,W]x[0,H] sheet.
 * Returned in order so the normal (nx, ny) points toward the peeled-away side.
 */
function foldSegment(poly, mx, my, nx, ny) {
  const onLine = [];
  for (let i = 0; i < poly.length; i += 1) {
    const p = poly[i];
    const dist = Math.abs((p[0] - mx) * nx + (p[1] - my) * ny);
    if (dist < 1.5) {
      if (
        !onLine.length ||
        Math.hypot(p[0] - onLine[onLine.length - 1][0], p[1] - onLine[onLine.length - 1][1]) > 1
      ) {
        onLine.push(p);
      }
    }
  }
  return onLine.length >= 2 ? [onLine[0], onLine[onLine.length - 1]] : null;
}

/**
 * Scroll-driven notebook page curl revealing the "Inside the room" section underneath.
 * - Pure closed-form 2D reflection geometry in a single rAF (zero filter blur, zero layout thrash).
 * - Synced directly to Lenis smooth scroll + native scroll events.
 * - Respects prefers-reduced-motion and automatically reveals on keyboard focusin.
 */
export default function NotebookTurn({ top, bottom }) {
  const { lenis, subscribe } = useSmoothScroll();
  const stageRef = useRef(null);
  const topTrackRef = useRef(null);
  const topStickyRef = useRef(null);
  const topClipRef = useRef(null);
  const underTrackRef = useRef(null);
  const underContentRef = useRef(null);
  const svgRef = useRef(null);
  const castPathRef = useRef(null);
  const aoPathRef = useRef(null);
  const backPathRef = useRef(null);
  const rulesPathRef = useRef(null);
  const rimPathRef = useRef(null);
  const paperGradRef = useRef(null);
  const shadowGradRef = useRef(null);
  const aoGradRef = useRef(null);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const topTrack = topTrackRef.current;
    const topSticky = topStickyRef.current;
    const topClip = topClipRef.current;
    const underTrack = underTrackRef.current;
    const underContent = underContentRef.current;
    const svg = svgRef.current;

    if (!stage || !topTrack || !topSticky || !topClip || !underTrack || !underContent || !svg) {
      return undefined;
    }

    const motionMq = window.matchMedia?.("(prefers-reduced-motion: reduce)");

    const metrics = {
      w: 1200,
      topH: 800,
      underH: 900,
      vh: window.innerHeight || 800,
      turnStart: 80,
      curlDist: 520,
      reduced: Boolean(motionMq?.matches),
    };

    const resetVisuals = () => {
      topClip.style.removeProperty("clip-path");
      topClip.style.removeProperty("visibility");
      topSticky.style.removeProperty("pointer-events");
      underContent.style.removeProperty("transform");
      underContent.style.removeProperty("opacity");
      svg.style.opacity = "0";
      castPathRef.current?.setAttribute("d", "");
      aoPathRef.current?.setAttribute("d", "");
      backPathRef.current?.setAttribute("d", "");
      rulesPathRef.current?.setAttribute("d", "");
      rimPathRef.current?.setAttribute("d", "");
    };

    const measure = () => {
      metrics.reduced = Boolean(motionMq?.matches);
      if (metrics.reduced) {
        stage.dataset.reduced = "true";
        stage.style.removeProperty("--top-sticky-y");
        topTrack.style.removeProperty("min-height");
        underTrack.style.removeProperty("min-height");
        resetVisuals();
        return;
      }

      delete stage.dataset.reduced;
      const vh = window.innerHeight || 800;
      const topH = Math.max(320, Math.round(topClip.offsetHeight || 780));
      const underH = Math.max(320, Math.round(underContent.offsetHeight || 860));
      const w = Math.max(320, Math.round(topSticky.offsetWidth || window.innerWidth || 1200));

      const isNarrow = w <= 760;
      const topOverflow = Math.max(0, topH - vh);
      const hold = topOverflow > 0 ? 32 : Math.round(Math.min(100, vh * 0.1));
      const curlDist = isNarrow
        ? Math.round(Math.min(420, Math.max(280, vh * 0.56)))
        : Math.round(Math.min(620, Math.max(400, vh * 0.68)));

      metrics.w = w;
      metrics.topH = topH;
      metrics.underH = underH;
      metrics.vh = vh;
      metrics.turnStart = topOverflow + hold;
      metrics.curlDist = curlDist;

      stage.style.setProperty("--top-sticky-y", `${-topOverflow}px`);
      topTrack.style.minHeight = `${topH + hold + curlDist}px`;
      underTrack.style.minHeight = `${underH + metrics.turnStart + curlDist}px`;
      svg.setAttribute("viewBox", `0 0 ${w} ${topH}`);
    };

    let lastProgress = -1;

    const paint = (progress) => {
      if (metrics.reduced) return;
      const p = clamp(progress, 0, 1);
      if (Math.abs(p - lastProgress) < 0.0004) return;
      lastProgress = p;

      const { w, topH } = metrics;

      // Flat resting state (p = 0): zero clip-path overhead, Workbench 100% crisp & interactive
      if (p <= 0.001) {
        topClip.style.clipPath = "none";
        topClip.style.visibility = "visible";
        topSticky.style.pointerEvents = "auto";
        svg.style.opacity = "0";
        underContent.style.transform = "translate3d(0, 22px, 0) scale(0.986)";
        return;
      }

      // Fully turned state (p = 1): Workbench cleared, Inside the room 100% uncovered & interactive
      if (p >= 0.998) {
        topClip.style.clipPath = "polygon(0% 0%, 0% 0%, 0% 0%)";
        topClip.style.visibility = "hidden";
        topSticky.style.pointerEvents = "none";
        svg.style.opacity = "0";
        underContent.style.transform = "none";
        return;
      }

      topClip.style.visibility = "visible";
      // Hand pointer events over to Inside the room once the page is mostly turned
      topSticky.style.pointerEvents = p > 0.68 ? "none" : "auto";
      svg.style.opacity = "1";

      // Ease progress so corner lifts gently, sweeps briskly across the spread, and settles smoothly
      const t = smoothstep(p);
      const lift = Math.sin(Math.PI * t);

      // Lifted bottom-right corner Q(t) travels from (w, topH) diagonally past (-0.85w, -0.85topH)
      // with a slight organic arc so the fold angle tilts naturally like a real hand turning a sheet.
      const qx = w - t * w * 1.98 - lift * w * 0.14;
      const qy = topH - t * topH * 1.94 + lift * topH * 0.08;

      // Perpendicular bisector between corner P0=(w, topH) and lifted tip Q=(qx, qy)
      const mx = (w + qx) * 0.5;
      const my = (topH + qy) * 0.5;
      const vx = w - qx;
      const vy = topH - qy;
      const vLenSq = vx * vx + vy * vy;
      const vLen = Math.sqrt(vLenSq) || 1;
      const ux = vx / vLen; // Unit normal pointing toward the peeled/revealed corner
      const uy = vy / vLen;

      const sheetRect = [
        [0, 0],
        [w, 0],
        [w, topH],
        [0, topH],
      ];

      // 1. Remaining Workbench portion -> CSS clip-path revealing Inside the room underneath
      const remaining = clipHalfPlane(sheetRect, mx, my, ux, uy, -1);
      topClip.style.clipPath = toCssPolygon(remaining, w, topH);

      // 2. Peeled portion reflected across fold line -> physical back side of the curling notebook page
      const peeled = clipHalfPlane(sheetRect, mx, my, ux, uy, 1);
      const reflected = peeled.map((pt) => reflectPoint(pt, mx, my, vx, vy, vLenSq));
      const backD = toSvgPath(reflected);

      backPathRef.current?.setAttribute("d", backD);
      rulesPathRef.current?.setAttribute("d", backD);
      rimPathRef.current?.setAttribute("d", backD);

      // Compute paper gradient perpendicular to the crease across the reflected flap depth
      let maxDepth = 0;
      for (let i = 0; i < reflected.length; i += 1) {
        const d = -((reflected[i][0] - mx) * ux + (reflected[i][1] - my) * uy);
        if (d > maxDepth) maxDepth = d;
      }
      const gradSpan = Math.max(48, maxDepth);
      if (paperGradRef.current) {
        paperGradRef.current.setAttribute("x1", mx.toFixed(1));
        paperGradRef.current.setAttribute("y1", my.toFixed(1));
        paperGradRef.current.setAttribute("x2", (mx - ux * gradSpan).toFixed(1));
        paperGradRef.current.setAttribute("y2", (my - uy * gradSpan).toFixed(1));
      }

      // 3. Soft directional cast shadow & tight crease ambient occlusion on the revealed section
      const seg = foldSegment(peeled, mx, my, ux, uy);
      if (seg) {
        const [a, b] = seg;
        const shadowDepth = 36 + 130 * lift;
        const aoDepth = 10 + 16 * lift;

        const castPoly = [
          a,
          b,
          [b[0] + ux * shadowDepth, b[1] + uy * shadowDepth],
          [a[0] + ux * shadowDepth, a[1] + uy * shadowDepth],
        ];
        const aoPoly = [
          a,
          b,
          [b[0] + ux * aoDepth, b[1] + uy * aoDepth],
          [a[0] + ux * aoDepth, a[1] + uy * aoDepth],
        ];

        castPathRef.current?.setAttribute("d", toSvgPath(castPoly));
        aoPathRef.current?.setAttribute("d", toSvgPath(aoPoly));

        if (shadowGradRef.current) {
          shadowGradRef.current.setAttribute("x1", mx.toFixed(1));
          shadowGradRef.current.setAttribute("y1", my.toFixed(1));
          shadowGradRef.current.setAttribute("x2", (mx + ux * shadowDepth).toFixed(1));
          shadowGradRef.current.setAttribute("y2", (my + uy * shadowDepth).toFixed(1));
        }
        if (aoGradRef.current) {
          aoGradRef.current.setAttribute("x1", mx.toFixed(1));
          aoGradRef.current.setAttribute("y1", my.toFixed(1));
          aoGradRef.current.setAttribute("x2", (mx + ux * aoDepth).toFixed(1));
          aoGradRef.current.setAttribute("y2", (my + uy * aoDepth).toFixed(1));
        }
      } else {
        castPathRef.current?.setAttribute("d", "");
        aoPathRef.current?.setAttribute("d", "");
      }

      // 4. Subtle rise-into-focus depth on Inside the room as the yellow page clears it
      const riseY = (1 - t) * 22;
      const scale = 0.986 + 0.014 * t;
      underContent.style.transform = `translate3d(0, ${riseY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    };

    let raf = 0;
    const updateFromScroll = () => {
      raf = 0;
      if (metrics.reduced) return;
      const topRect = stage.getBoundingClientRect().top;
      const scrolledPast = -topRect - metrics.turnStart;
      const progress = clamp(scrolledPast / Math.max(1, metrics.curlDist), 0, 1);
      paint(progress);
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(updateFromScroll);
    };

    // If keyboard focus lands inside "Inside the room" while still covered, reveal immediately
    const onUnderFocus = () => {
      if (metrics.reduced || lastProgress >= 0.98) return;
      const targetY =
        window.scrollY +
        stage.getBoundingClientRect().top +
        metrics.turnStart +
        metrics.curlDist;
      if (lenis?.current) {
        lenis.current.scrollTo(targetY, { immediate: true });
      } else {
        window.scrollTo({ top: targetY, behavior: "auto" });
      }
      schedule();
    };

    measure();
    updateFromScroll();

    const ro =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(() => {
            measure();
            lastProgress = -1;
            schedule();
          })
        : null;
    ro?.observe(topClip);
    ro?.observe(underContent);

    const onResize = () => {
      measure();
      lastProgress = -1;
      schedule();
    };

    const unsubScroll = subscribe(schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    underContent.addEventListener("focusin", onUnderFocus);
    motionMq?.addEventListener?.("change", onResize);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro?.disconnect();
      unsubScroll();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
      underContent.removeEventListener("focusin", onUnderFocus);
      motionMq?.removeEventListener?.("change", onResize);
    };
  }, [lenis, subscribe]);

  return (
    <div className="notebook-turn-stage" ref={stageRef}>
      <div className="notebook-turn-under-track" ref={underTrackRef}>
        <div className="notebook-turn-under-sticky">
          <div className="notebook-turn-under-content" ref={underContentRef}>
            {bottom}
          </div>
        </div>
      </div>

      <div className="notebook-turn-top-track" ref={topTrackRef}>
        <div className="notebook-turn-top-sticky" ref={topStickyRef}>
          <div className="notebook-turn-top-clip" ref={topClipRef}>
            {top}
          </div>
          <svg
            ref={svgRef}
            className="notebook-curl-svg"
            aria-hidden="true"
            focusable="false"
            style={{ opacity: 0 }}
          >
            <defs>
              <linearGradient
                id="nb-paper-grad"
                ref={paperGradRef}
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1="0"
                x2="100"
                y2="100"
              >
                <stop offset="0%" stopColor="#b88205" />
                <stop offset="12%" stopColor="#f3c91a" />
                <stop offset="34%" stopColor="#fff7bc" />
                <stop offset="52%" stopColor="#fffde8" />
                <stop offset="78%" stopColor="#fae052" />
                <stop offset="100%" stopColor="#e8bd18" />
              </linearGradient>

              <linearGradient
                id="nb-shadow-grad"
                ref={shadowGradRef}
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1="0"
                x2="100"
                y2="100"
              >
                <stop offset="0%" stopColor="#261400" stopOpacity="0.30" />
                <stop offset="42%" stopColor="#261400" stopOpacity="0.11" />
                <stop offset="100%" stopColor="#261400" stopOpacity="0" />
              </linearGradient>

              <linearGradient
                id="nb-ao-grad"
                ref={aoGradRef}
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1="0"
                x2="20"
                y2="20"
              >
                <stop offset="0%" stopColor="#1c0d00" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#1c0d00" stopOpacity="0" />
              </linearGradient>

              <pattern
                id="nb-ruled"
                width="36"
                height="28"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-12)"
              >
                <line
                  x1="0"
                  y1="27"
                  x2="36"
                  y2="27"
                  stroke="#0c0c0e"
                  strokeOpacity="0.065"
                  strokeWidth="1"
                />
              </pattern>
            </defs>

            <path ref={castPathRef} fill="url(#nb-shadow-grad)" />
            <path ref={aoPathRef} fill="url(#nb-ao-grad)" />
            <path ref={backPathRef} fill="url(#nb-paper-grad)" />
            <path ref={rulesPathRef} fill="url(#nb-ruled)" />
            <path
              ref={rimPathRef}
              fill="none"
              stroke="rgba(12, 12, 14, 0.2)"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
