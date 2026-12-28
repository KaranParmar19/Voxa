import React, { useRef } from "react";
// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

/**
 * WaveFrame (ported from Framer Wave_Frame)
 *
 * A scroll-reactive cubic-bezier liquid wave SVG frame / section divider.
 * - edge="both": original full-section top+bottom wave polygon (0..1000 viewBox)
 * - edge="top": sculptural section-divider wave along the top edge (0..220 viewBox),
 *   flushing cleanly into the section below with anti-seam subpixel bleed.
 * - edge="bottom": sculptural section-divider wave along the bottom edge (0..220 viewBox),
 *   flushing cleanly into the section above.
 */
export default function WaveFrame({
  containerRef,
  fillColor = "#FAF4EC",
  backgroundColor,
  edge = "both",
  topIntensity = 45,
  topSpeed = 1.5,
  topInvert = false,
  bottomIntensity = 45,
  bottomSpeed = 1.5,
  bottomInvert = true,
  className,
  style,
}) {
  const localRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();

  const targetRef = containerRef || localRef;
  const scrollOffset = containerRef
    ? ["start start", "end end"]
    : ["start end", "end start"];

  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: scrollOffset,
  });

  // Top wave control points
  const tDir = topInvert ? -1 : 1;
  const topWaveOffset = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReducedMotion ? [14 * tDir, 14 * tDir] : [0, 100 * topSpeed * tDir]
  );

  const topControlY1 = useTransform(topWaveOffset, (latest) => {
    if (edge === "both") {
      return 50 - topIntensity + Math.sin(latest * 0.05) * topIntensity;
    }
    return 110 + Math.sin(latest * 0.05 + 0.85) * (topIntensity * 1.9);
  });

  const topControlY2 = useTransform(topWaveOffset, (latest) => {
    if (edge === "both") {
      return 130 + topIntensity - Math.sin(latest * 0.05) * topIntensity;
    }
    return 110 - Math.sin(latest * 0.05 + 0.85) * (topIntensity * 1.9);
  });

  // Bottom wave control points
  const bDir = bottomInvert ? -1 : 1;
  const bottomWaveOffset = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReducedMotion ? [14 * bDir, 14 * bDir] : [0, 100 * bottomSpeed * bDir]
  );

  const bottomControlY1 = useTransform(bottomWaveOffset, (latest) => {
    if (edge === "both") {
      return 950 - bottomIntensity + Math.sin(latest * 0.05) * bottomIntensity;
    }
    return 110 + Math.sin(latest * 0.05 + 0.85) * (bottomIntensity * 1.9);
  });

  const bottomControlY2 = useTransform(bottomWaveOffset, (latest) => {
    if (edge === "both") {
      return 870 + bottomIntensity - Math.sin(latest * 0.05) * bottomIntensity;
    }
    return 110 - Math.sin(latest * 0.05 + 0.85) * (bottomIntensity * 1.9);
  });

  const customPath = useTransform(
    [topControlY1, topControlY2, bottomControlY1, bottomControlY2],
    ([tY1, tY2, bY1, bY2]) => {
      if (edge === "top") {
        return `M -300 110 C 200 ${tY1}, 800 ${tY2}, 1300 110 L 1300 226 L -300 226 Z`;
      }
      if (edge === "bottom") {
        return `M -300 -6 L 1300 -6 L 1300 110 C 800 ${bY2}, 200 ${bY1}, -300 110 Z`;
      }
      return `M -300 90 C 200 ${tY1}, 800 ${tY2}, 1300 90 V 910 C 800 ${bY2}, 200 ${bY1}, -300 910 Z`;
    }
  );

  const viewBox = edge === "both" ? "0 0 1000 1000" : "0 0 1000 220";

  return (
    <div
      ref={localRef}
      className={className}
      aria-hidden="true"
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: backgroundColor || undefined,
        transform: "translate3d(0, 0, 0)",
        WebkitBackfaceVisibility: "hidden",
        pointerEvents: "none",
        ...style,
      }}
    >
      <svg
        viewBox={viewBox}
        preserveAspectRatio="none"
        style={{
          width: "100%",
          height: "100%",
          display: "block",
          overflow: "hidden",
        }}
      >
        <motion.path
          d={customPath}
          fill={fillColor}
          stroke={fillColor}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

WaveFrame.displayName = "WaveFrame";
