import { startTransition, useEffect, useId, useMemo, useRef, useState } from "react";
// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";
import "./TextMotion.css";

function useSafeInView(ref, threshold, once, enabled) {
  const [observedInView, setObservedInView] = useState(false);
  const immediate = !enabled || typeof IntersectionObserver === "undefined";

  useEffect(() => {
    if (immediate) return;
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        if (visible) {
          setObservedInView(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setObservedInView(false);
        }
      },
      { threshold }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, threshold, once, immediate]);

  return immediate || observedInView;
}

const BASE = {
  splitBy: "word",
  effect: "transform",
  amount: 0,
  detail: 10,
  settle: 1.8,
  chaos: 0,
  z: 0,
  x: 0,
  y: 0,
  opacity: 0,
  blur: 0,
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  rotate: 0,
  rotateX: 0,
  rotateY: 0,
  skewX: 0,
  origin: "center",
  clip: false,
  order: "forward",
  duration: 0.65,
  stagger: 0.028,
  easing: "smooth",
};

/** All 37 TextMotion presets grouped by family, tuned for crisp 60fps compositing. */
// eslint-disable-next-line react-refresh/only-export-components
export const TEXT_MOTION_PRESETS = {
  // Movement
  fade: { y: 18, duration: 0.56, stagger: 0.032 },
  rise: { splitBy: "line", y: 72, duration: 0.72, stagger: 0.1, easing: "spring" },
  drop: { splitBy: "character", y: -56, duration: 0.66, stagger: 0.02, easing: "spring" },
  slide: { x: -54, duration: 0.62, stagger: 0.042 },

  // Softness
  split: { splitBy: "character", y: 42, blur: 6, duration: 0.64, stagger: 0.018, easing: "spring" },
  blur: { blur: 10, duration: 0.72, stagger: 0.038 },
  focus: { splitBy: "character", blur: 12, scale: 1.12, duration: 0.68, stagger: 0.014 },

  // Reveal
  mask: { splitBy: "line", clip: true, y: 104, duration: 0.76, stagger: 0.1, easing: "snappy" },
  curtain: { clip: true, y: 104, duration: 0.66, stagger: 0.045, easing: "snappy" },
  unfold: { splitBy: "line", rotateX: -76, origin: "top", duration: 0.76, stagger: 0.09, easing: "gentle" },
  wipe: { splitBy: "line", effect: "wipe", amount: 22, opacity: 1, duration: 0.76, stagger: 0.1, easing: "snappy" },
  roll: { splitBy: "character", clip: true, y: 102, rotateX: -88, origin: "bottom", duration: 0.66, stagger: 0.03, easing: "snappy" },

  // Scale
  pop: { splitBy: "character", scale: 0.45, duration: 0.54, stagger: 0.024, easing: "snappy" },
  punch: { splitBy: "line", scale: 0.82, y: 20, duration: 0.52, stagger: 0.08, easing: "bounce" },
  zoom: { splitBy: "line", scale: 1.48, blur: 8, duration: 0.72, stagger: 0.08 },
  shrink: { splitBy: "character", scale: 1.85, duration: 0.56, stagger: 0.018, easing: "snappy" },
  stretch: { splitBy: "character", scaleX: 0.35, scaleY: 1.7, duration: 0.66, stagger: 0.024, easing: "spring" },

  // Rotation
  flip: { rotateX: 88, duration: 0.7, stagger: 0.055, easing: "gentle" },
  swivel: { rotateY: 86, duration: 0.68, stagger: 0.045, easing: "gentle" },
  tilt: { splitBy: "character", rotate: -12, y: 26, duration: 0.6, stagger: 0.02, easing: "spring" },
  spin: { splitBy: "character", rotate: 165, scale: 0.55, duration: 0.62, stagger: 0.024, easing: "snappy" },
  shear: { skewX: 18, x: 26, duration: 0.56, stagger: 0.04, easing: "snappy" },

  // Sequencing
  glitch: { splitBy: "character", x: 12, skewX: -16, duration: 0.32, stagger: 0.01, easing: "snappy", order: "random" },
  wave: { splitBy: "character", y: 28, duration: 0.66, stagger: 0.032, easing: "spring", order: "center" },
  cascade: { splitBy: "character", y: 34, duration: 0.56, stagger: 0.012, order: "reverse" },
  scatter: { splitBy: "character", y: 34, x: 18, rotate: 18, duration: 0.68, stagger: 0.024, easing: "spring", order: "random" },

  // Signature
  scramble: { splitBy: "character", effect: "scramble", opacity: 1, duration: 0.38, stagger: 0.024 },
  type: { splitBy: "character", effect: "type", opacity: 1, duration: 0.01, stagger: 0.02 },
  liquid: { splitBy: "line", effect: "liquid", amount: 52, detail: 10, settle: 1.5, duration: 1.45, stagger: 0.12 },
  dissolve: { effect: "dissolve", amount: 110, detail: 72, settle: 2.1, duration: 0.95, stagger: 0.05 },
  chroma: { splitBy: "character", effect: "chroma", amount: 12, duration: 0.64, stagger: 0.02, easing: "snappy" },
  shine: { splitBy: "character", effect: "shine", amount: 2.3, duration: 0.5, stagger: 0.028 },
  neon: { effect: "neon", amount: 14, duration: 0.72, stagger: 0.05 },

  // Extravagant
  explode: { splitBy: "character", chaos: 0.9, scale: 0.35, blur: 3, duration: 0.85, stagger: 0.012, easing: "spring", order: "random" },
  vortex: { splitBy: "character", chaos: 0.45, rotate: 540, scale: 0.1, duration: 0.9, stagger: 0.022, easing: "spring" },
  warp: { z: -720, rotateY: 56, blur: 8, duration: 0.82, stagger: 0.06, origin: "left" },
  melt: { splitBy: "line", effect: "melt", amount: 72, detail: 6, settle: 1.4, duration: 1.4, stagger: 0.12 },
};

const EASING = {
  spring: { type: "spring", bounce: 0 },
  bounce: { type: "spring", bounce: 0.5 },
  smooth: { ease: [0.22, 1, 0.36, 1] },
  snappy: { ease: [0.16, 1, 0.3, 1] },
  gentle: { ease: [0.4, 0, 0.2, 1] },
};

const ORIGIN = {
  center: "50% 50%",
  top: "50% 0%",
  bottom: "50% 100%",
  left: "0% 50%",
  right: "100% 50%",
};

const SCRAMBLE_GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*<>/[]";

function tokenize(text, splitBy) {
  const lines = String(text).split("\n");
  if (splitBy === "line") return lines.map((line) => [line]);
  return lines.map((line) => line.split(/(\s+)/).filter((t) => t.length > 0));
}

function pseudoRandom(n) {
  const x = Math.sin((n + 1) * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function staggerIndex(i, total, order) {
  switch (order) {
    case "reverse":
      return total - 1 - i;
    case "center":
      return Math.abs(i - (total - 1) / 2);
    case "random":
      return pseudoRandom(i) * total;
    default:
      return i;
  }
}

const usesTurbulenceEffect = (e) =>
  e === "liquid" || e === "dissolve" || e === "melt";

function detailToFrequency(detail, effect) {
  const f = Math.max(Math.pow(detail / 100, 2) * 1.2, 5e-4);
  if (effect === "liquid") return `${f.toFixed(4)} ${(f * 1.8).toFixed(4)}`;
  if (effect === "melt") return `${(f * 0.25).toFixed(4)} ${(f * 6).toFixed(4)}`;
  return `${f.toFixed(4)} ${f.toFixed(4)}`;
}

function chromaShadow(offset, alpha) {
  return `${offset}px 0 0 rgba(242, 59, 19, ${alpha}), ${-offset}px 0 0 rgba(255, 230, 0, ${alpha})`;
}

function wipeClip(progress, skew) {
  return progress === 0
    ? `polygon(-18% -24%, -18% -24%, ${-skew - 18}% 132%, -18% 132%)`
    : `polygon(-18% -24%, ${118 + skew}% -24%, 118% 132%, -18% 132%)`;
}

/**
 * TextMotion — Pure React + framer-motion kinetic typography engine.
 * Supports all 37 presets with GPU-only transform compositing, throttled
 * scramble/type clocks, accessible screen-reader text, and reduced-motion safety.
 */
export default function TextMotion({
  text = "",
  preset = "split",
  trigger = "onView",
  delay = 0,
  replay = false,
  threshold = 0.22,
  intensity = 1,
  duration,
  stagger,
  inline = true,
  className = "",
  style,
}) {
  const prefersReduced = useReducedMotion();
  const ref = useRef(null);
  const displaceRef = useRef(null);
  const [hovered, setHovered] = useState(false);
  const [clockStep, setClockStep] = useState(0);
  const filterId = `tm-${useId().replace(/:/g, "")}`;

  const inView = useSafeInView(ref, threshold, !replay, trigger === "onView");

  const m = useMemo(() => {
    const base = { ...BASE, ...(TEXT_MOTION_PRESETS[preset] || TEXT_MOTION_PRESETS.split) };
    const k = intensity ?? 1;
    const ratio = (v) => 1 + (v - 1) * k;
    return {
      splitBy: base.splitBy,
      effect: base.effect,
      amount: base.amount * k,
      detail: base.detail,
      settle: base.settle,
      chaos: base.chaos * k,
      z: base.z * k,
      x: base.x * k,
      y: base.y * k,
      opacity: base.opacity,
      blur: base.blur * k,
      scale: ratio(base.scale),
      scaleX: ratio(base.scaleX),
      scaleY: ratio(base.scaleY),
      rotate: base.rotate * k,
      rotateX: base.rotateX * k,
      rotateY: base.rotateY * k,
      skewX: base.skewX * k,
      origin: base.origin,
      clip: base.clip,
      order: base.order,
      duration: duration ?? base.duration,
      stagger: stagger ?? base.stagger,
      easing: base.easing,
    };
  }, [preset, intensity, duration, stagger]);

  const lines = useMemo(() => tokenize(text, m.splitBy), [text, m.splitBy]);

  const indexed = useMemo(() => {
    let i = 0;
    return lines.map((units) =>
      units.map((unit) => {
        const isSpace = /^\s+$/.test(unit);
        if (isSpace) return { unit, index: -1, isSpace, chars: null };
        if (m.splitBy === "character") {
          return {
            unit,
            index: -1,
            isSpace,
            chars: Array.from(unit).map((c) => ({ c, index: i++ })),
          };
        }
        return { unit, index: i++, isSpace, chars: null };
      })
    );
  }, [lines, m.splitBy]);

  const totalUnits = useMemo(() => {
    let n = 0;
    for (const units of indexed) {
      for (const u of units) {
        if (u.isSpace) continue;
        n += u.chars ? u.chars.length : 1;
      }
    }
    return Math.max(n, 1);
  }, [indexed]);

  const playing =
    prefersReduced ||
    trigger === "onMount" ||
    (trigger === "onView" && inView) ||
    (trigger === "hover" && hovered);

  const isScramble = m.effect === "scramble";
  const isType = m.effect === "type";
  const usesTurbulence = usesTurbulenceEffect(m.effect);
  const usesClock = isScramble || isType || usesTurbulence;

  // Imperative rAF for SVG turbulence (0 re-renders) + ~28Hz stepped clock for scramble/type
  useEffect(() => {
    if (!usesClock || prefersReduced || !playing) return;
    if (typeof window === "undefined") return;

    let raf = 0;
    let lastQuant = -1;
    const start = performance.now();
    const total = delay + m.duration + m.stagger * totalUnits;

    const tick = (now) => {
      const t = (now - start) / 1000;

      if (displaceRef.current) {
        const p = Math.min(t / Math.max(total, 0.01), 1);
        const eased = Math.pow(1 - p, m.settle);
        displaceRef.current.setAttribute("scale", (m.amount * eased).toFixed(2));
      }

      if (isScramble || isType) {
        const quant = Math.floor(t * 28);
        if (quant !== lastQuant) {
          lastQuant = quant;
          setClockStep(t);
        }
      }

      if (t < total + 0.08) {
        raf = requestAnimationFrame(tick);
      } else {
        if (displaceRef.current) displaceRef.current.setAttribute("scale", "0");
        if (isScramble || isType) setClockStep(total + 1);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [usesClock, prefersReduced, playing, delay, m.duration, m.stagger, m.amount, m.settle, totalUnits, isScramble, isType]);

  // If reduced motion is requested, render plain clean text immediately with zero overhead
  if (prefersReduced) {
    const Tag = inline ? "span" : "div";
    return (
      <Tag className={`tm-root ${className}`.trim()} style={style}>
        {text}
      </Tag>
    );
  }

  const isChroma = m.effect === "chroma";
  const isShine = m.effect === "shine";
  const isNeon = m.effect === "neon";
  const isWipe = m.effect === "wipe";
  const needsFilter = m.blur > 0 || isShine || isNeon;
  const needs3D = m.z !== 0 || m.rotateX !== 0 || m.rotateY !== 0;

  const spread = (seed, salt) => (pseudoRandom(seed * 3 + salt) - 0.5) * 2;

  const buildFilter = (blurPx, bright, glowPx) => {
    const parts = [];
    if (m.blur > 0) parts.push(`blur(${blurPx}px)`);
    if (isShine) parts.push(`brightness(${bright})`);
    if (isNeon) parts.push(`drop-shadow(0 0 ${glowPx}px currentColor)`);
    return parts.join(" ");
  };

  const variants = {
    hidden: ({ seed }) => ({
      opacity: m.opacity,
      x: m.x + (m.chaos && !m.clip ? spread(seed, 1) * m.chaos * 180 : 0),
      y: m.clip ? `${m.y}%` : m.y + (m.chaos ? spread(seed, 2) * m.chaos * 140 : 0),
      ...(m.z !== 0 ? { z: m.z } : null),
      ...(m.scale !== 1 ? { scale: m.scale } : null),
      ...(m.scaleX !== 1 ? { scaleX: m.scaleX } : null),
      ...(m.scaleY !== 1 ? { scaleY: m.scaleY } : null),
      ...(m.rotate !== 0 || m.chaos ? { rotate: m.rotate + (m.chaos ? spread(seed, 3) * m.chaos * 130 : 0) } : null),
      ...(m.rotateX !== 0 ? { rotateX: m.rotateX } : null),
      ...(m.rotateY !== 0 ? { rotateY: m.rotateY } : null),
      ...(m.skewX !== 0 ? { skewX: m.skewX } : null),
      ...(needs3D ? { transformPerspective: 800 } : null),
      ...(needsFilter ? { filter: buildFilter(m.blur, isShine ? m.amount : 1, isNeon ? m.amount : 0) } : null),
      ...(isChroma ? { textShadow: chromaShadow(m.amount, 0.9) } : null),
      ...(isWipe ? { clipPath: wipeClip(0, m.amount) } : null),
    }),
    visible: ({ i }) => ({
      opacity: 1,
      x: 0,
      y: m.clip ? "0%" : 0,
      ...(m.z !== 0 ? { z: 0 } : null),
      ...(m.scale !== 1 ? { scale: 1 } : null),
      ...(m.scaleX !== 1 ? { scaleX: 1 } : null),
      ...(m.scaleY !== 1 ? { scaleY: 1 } : null),
      ...(m.rotate !== 0 || m.chaos ? { rotate: 0 } : null),
      ...(m.rotateX !== 0 ? { rotateX: 0 } : null),
      ...(m.rotateY !== 0 ? { rotateY: 0 } : null),
      ...(m.skewX !== 0 ? { skewX: 0 } : null),
      ...(needs3D ? { transformPerspective: 800 } : null),
      ...(needsFilter ? { filter: buildFilter(0, 1, 0) } : null),
      ...(isChroma ? { textShadow: chromaShadow(0, 0) } : null),
      ...(isWipe ? { clipPath: wipeClip(1, m.amount) } : null),
      transition: {
        ...EASING[m.easing],
        duration: m.duration,
        delay: delay + i * m.stagger,
      },
    }),
  };

  const tokenStyle = {
    transformOrigin: ORIGIN[m.origin],
  };

  const contentFor = (content, orderIdx) => {
    if (!isScramble && !isType) return content;
    const revealAt = delay + orderIdx * m.stagger;
    if (clockStep >= revealAt) return content;
    if (isType) return "";
    const seed = Math.floor(clockStep / 0.04) + orderIdx;
    return SCRAMBLE_GLYPHS[Math.floor(pseudoRandom(seed) * SCRAMBLE_GLYPHS.length)];
  };

  const renderToken = (content, index, key) => {
    const orderIdx = staggerIndex(index, totalUnits, m.order);
    const shown = contentFor(content, orderIdx);
    const token = (
      <motion.span
        key={m.clip ? undefined : key}
        className="tm-token"
        custom={{ i: orderIdx, seed: index }}
        variants={variants}
        initial="hidden"
        animate={playing ? "visible" : "hidden"}
        style={tokenStyle}
      >
        {shown === "" ? (
          <span className="tm-ghost">{content}</span>
        ) : (
          shown
        )}
      </motion.span>
    );

    if (!m.clip) return token;
    return (
      <span key={key} className="tm-clip">
        {token}
      </span>
    );
  };

  const RootTag = inline ? "span" : "div";
  const LineTag = inline && lines.length === 1 ? "span" : "span";

  return (
    <RootTag
      ref={ref}
      className={`tm-root${inline ? " is-inline" : ""} ${className}`.trim()}
      style={style}
      aria-label={isScramble || isType ? text : undefined}
      onMouseEnter={
        trigger === "hover" ? () => startTransition(() => setHovered(true)) : undefined
      }
      onMouseLeave={
        trigger === "hover" ? () => startTransition(() => setHovered(false)) : undefined
      }
    >
      {usesTurbulence && (
        <svg className="tm-svg-defs" aria-hidden="true" focusable="false">
          <filter id={filterId} colorInterpolationFilters="sRGB">
            <feTurbulence
              type="fractalNoise"
              baseFrequency={detailToFrequency(m.detail, m.effect)}
              numOctaves={m.effect === "liquid" ? 2 : 1}
              seed={7}
              result="noise"
            />
            <feDisplacementMap
              ref={displaceRef}
              in="SourceGraphic"
              in2="noise"
              scale={m.amount}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </svg>
      )}

      <span
        className="tm-visual"
        aria-hidden={isScramble || isType ? "true" : undefined}
        style={usesTurbulence ? { filter: `url(#${filterId})` } : undefined}
      >
        {indexed.map((units, li) => (
          <LineTag
            key={li}
            className={lines.length > 1 ? "tm-line is-block" : "tm-line"}
          >
            {units.map((u, ui) => {
              if (u.isSpace) {
                return <span key={ui}>{u.unit}</span>;
              }
              if (u.chars) {
                return (
                  <span key={ui} className="tm-word">
                    {u.chars.map(({ c, index }, ci) => renderToken(c, index, ci))}
                  </span>
                );
              }
              return renderToken(u.unit, u.index, ui);
            })}
          </LineTag>
        ))}
      </span>
    </RootTag>
  );
}
