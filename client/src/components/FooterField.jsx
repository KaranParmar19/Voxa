import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import Logo from "./Logo";
import VoxaBuddy from "./VoxaBuddy";
import TextMotion from "./TextMotion";
import "./FooterField.css";

const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const PUSH = 12000; // px/s² at pointer centre
const SIDE = 0.25; // lateral share of pointer push
const RIPPLE_SPEED = 1400; // px/s traveling wave on touch
const RIPPLE_KICK = 900; // px/s initial touch kick

const NAV_COLUMNS = [
  {
    index: "01",
    title: "Product",
    links: [
      { label: "Why Voxa", href: "#why-voxa" },
      { label: "Workbench", href: "#the-room" },
      { label: "Room tools", href: "#tools" },
      { label: "How it works", href: "#how-it-works" },
    ],
  },
  {
    index: "02",
    title: "Workspace",
    links: [
      { label: "Sign in", to: "/login" },
      { label: "Create account", to: "/signup" },
      { label: "Dashboard", to: "/dashboard" },
      { label: "Preferences", to: "/settings" },
    ],
  },
  {
    index: "03",
    title: "Resources",
    links: [
      { label: "Documentation", to: "/docs" },
      { label: "Changelog", to: "/changelog" },
      {
        label: "GitHub",
        href: "https://github.com/KaranParmar19/Voxa",
        external: true,
      },
    ],
  },
];

function usePrefersReducedMotion() {
  const [reduce, setReduce] = useState(null);
  useIsoLayoutEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      setReduce(true);
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduce(mq.matches);
    sync();
    if (mq.addEventListener) {
      mq.addEventListener("change", sync);
      return () => mq.removeEventListener("change", sync);
    }
    mq.addListener?.(sync);
    return () => mq.removeListener?.(sync);
  }, []);
  return reduce;
}

function FooterLink({ item }) {
  if (item.to) {
    return <Link to={item.to}>{item.label}</Link>;
  }
  if (item.external) {
    return (
      <a href={item.href} target="_blank" rel="noopener noreferrer">
        {item.label}
        <ArrowUpRight aria-hidden="true" size={13} />
        <span className="vx-sr-only"> (opens in a new tab)</span>
      </a>
    );
  }
  return <a href={item.href}>{item.label}</a>;
}

/**
 * FooterField — Voxa's interactive spring-physics studio colophon.
 * Adapted from the FooterField physics engine: edge-to-edge auto-fitted
 * wordmark with staggered entry rise, pointer repulsion springs, and touch ripples.
 */
const FooterField = forwardRef(function FooterField(
  {
    wordmark = "VOXA STUDIO.",
    radius = 155,
    strength = 1.05,
    stiffness = 200,
    damping = 17,
    entryRise = true,
    riseDistance = 54,
    riseStagger = 0.032,
    touchRipple = true,
  },
  forwardedRef
) {
  const letters = Array.from(wordmark);
  const reduce = usePrefersReducedMotion();
  const [fitPx, setFitPx] = useState(null);

  const rootRef = useRef(null);
  const wmRef = useRef(null);
  const lineRef = useRef(null);
  const letterEls = useRef([]);
  const measureRef = useRef(null);

  const physicsRef = useRef({
    radius,
    strength,
    stiffness,
    damping,
    touchRipple,
  });

  useEffect(() => {
    physicsRef.current = { radius, strength, stiffness, damping, touchRipple };
  }, [radius, strength, stiffness, damping, touchRipple]);

  const setRootNode = (node) => {
    rootRef.current = node;
    if (typeof forwardedRef === "function") {
      forwardedRef(node);
    } else if (forwardedRef) {
      forwardedRef.current = node;
    }
  };

  const active = reduce === false && letters.length > 0;

  // Measure wordmark container width and fit font size edge-to-edge without overflow
  useIsoLayoutEffect(() => {
    const wm = wmRef.current;
    const line = lineRef.current;
    if (!wm || !line) return;

    const computeFit = () => {
      const avail = wm.clientWidth;
      const natural = line.offsetWidth;
      const current = parseFloat(getComputedStyle(line).fontSize);
      if (!avail || !natural || !current) return null;
      return Math.max(
        28,
        Math.min(420, Math.floor(((current * avail) / natural) * 0.992 * 10) / 10)
      );
    };

    const syncFit = () => {
      const next = computeFit();
      if (next !== null) setFitPx(next);
    };

    syncFit();

    let cancelled = false;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) syncFit();
      });
    }

    if (typeof ResizeObserver === "undefined") {
      return () => {
        cancelled = true;
      };
    }

    let debounce;
    let lastW = wm.clientWidth;
    const ro = new ResizeObserver(() => {
      const w = wm.clientWidth;
      if (Math.abs(w - lastW) < 0.5) return;
      lastW = w;
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => {
        debounce = undefined;
        syncFit();
      }, 60);
    });
    ro.observe(wm);

    return () => {
      cancelled = true;
      ro.disconnect();
      if (debounce) clearTimeout(debounce);
    };
  }, [wordmark]);

  // Spring-physics pointer field + staggered entry rise + touch ripple
  useIsoLayoutEffect(() => {
    if (!active) {
      for (const el of letterEls.current) {
        if (el) {
          el.style.transform = "";
          el.style.willChange = "";
          el.style.opacity = "";
        }
      }
      return;
    }

    const root = rootRef.current;
    const wmEl = wmRef.current;
    if (!root || !wmEl) return;

    const n = letters.length;
    const els = letterEls.current.slice(0, n);

    const x = new Float64Array(n);
    const y = new Float64Array(n);
    const vx = new Float64Array(n);
    const vy = new Float64Array(n);
    const cx = new Float64Array(n);
    const cy = new Float64Array(n);
    const hold = new Float64Array(n);
    const rising = new Uint8Array(n);
    const kickT = new Float64Array(n).fill(-1);
    const kickX = new Float64Array(n);
    const kickY = new Float64Array(n);

    let riseOff = 1;
    let riseLeft = 0;
    let rootLeft = 0;
    let rootTop = 0;
    let rectStale = true;
    let px = 0;
    let py = 0;
    let inside = false;
    let raf = 0;
    let prev = 0;
    let running = false;
    let riseArmed = false;

    const unclip = () => {
      if (wmEl) wmEl.style.clipPath = "";
    };

    const readRect = () => {
      const r = root.getBoundingClientRect();
      rootLeft = r.left;
      rootTop = r.top;
      rectStale = false;
    };

    const measure = () => {
      for (let i = 0; i < n; i++) {
        const el = els[i];
        if (!el) continue;
        let left = 0;
        let top = 0;
        let node = el;
        while (node && node !== root) {
          left += node.offsetLeft;
          top += node.offsetTop;
          const parent = node.offsetParent;
          node =
            parent instanceof HTMLElement && root.contains(parent)
              ? parent
              : null;
        }
        cx[i] = left + el.offsetWidth / 2;
        cy[i] = top + el.offsetHeight / 2;
      }
      rectStale = true;
    };

    measureRef.current = measure;

    const write = (i, clear) => {
      const el = els[i];
      if (!el) return;
      if (clear) {
        el.style.transform = "";
        el.style.willChange = "";
        el.style.opacity = "";
        el.style.removeProperty("--vxf-sx");
        el.style.removeProperty("--vxf-sy");
        el.style.removeProperty("--vxf-shift");
        if (rising[i]) {
          rising[i] = 0;
          riseLeft--;
          if (riseLeft <= 0) unclip();
        }
        return;
      }
      el.style.transform = `translate3d(${x[i].toFixed(2)}px, ${y[i].toFixed(2)}px, 0)`;
      if (rising[i]) {
        const op =
          hold[i] > 0 ? 0 : Math.max(0, Math.min(1, 1 - y[i] / riseOff));
        if (op >= 0.999) {
          rising[i] = 0;
          el.style.opacity = "";
          riseLeft--;
          if (riseLeft <= 0) unclip();
        } else {
          el.style.opacity = op.toFixed(3);
        }
      } else {
        // Two-plate letterpress registration split proportional to pointer displacement
        const disp = Math.hypot(x[i], y[i]);
        const shift = Math.min(1, disp / 26);
        if (shift > 0.03) {
          const sx = Math.max(-5, Math.min(5, -x[i] * 0.16));
          const sy = Math.max(-5, Math.min(5, -y[i] * 0.16));
          el.style.setProperty("--vxf-sx", `${sx.toFixed(2)}px`);
          el.style.setProperty("--vxf-sy", `${sy.toFixed(2)}px`);
          el.style.setProperty("--vxf-shift", shift.toFixed(3));
        } else {
          el.style.removeProperty("--vxf-sx");
          el.style.removeProperty("--vxf-sy");
          el.style.removeProperty("--vxf-shift");
        }
      }
    };

    const stop = (snap) => {
      running = false;
      raf = 0;
      for (let i = 0; i < n; i++) {
        if (snap) {
          x[i] = 0;
          y[i] = 0;
          vx[i] = 0;
          vy[i] = 0;
          write(i, true);
        } else {
          const el = els[i];
          if (el) el.style.willChange = "";
        }
      }
    };

    const tick = (now) => {
      const dt = prev ? Math.min((now - prev) / 1000, 1 / 30) : 1 / 60;
      prev = now;
      const {
        radius: curRadius,
        strength: curStrength,
        stiffness: k,
        damping: c,
      } = physicsRef.current;
      const r = Math.max(1, curRadius);
      let maxX = 0;
      let maxV = 0;
      let maxA = 0;
      let pending = false;

      for (let i = 0; i < n; i++) {
        if (hold[i] > 0) {
          hold[i] -= dt;
          pending = true;
          continue;
        }
        if (kickT[i] >= 0) {
          kickT[i] -= dt;
          pending = true;
          if (kickT[i] < 0) {
            vx[i] += kickX[i];
            vy[i] += kickY[i];
          }
        }
        let fx = 0;
        let fy = 0;
        if (inside && curStrength > 0) {
          const dx = cx[i] + x[i] - px;
          const dy = cy[i] + y[i] - py;
          const d = Math.hypot(dx, dy);
          if (d < r) {
            const f = PUSH * curStrength * (1 - d / r);
            fx = d > 0.001 ? (dx / d) * f * SIDE : 0;
            fy = (dy > 0 ? 1 : -1) * f;
          }
        }
        const ax = -k * x[i] - c * vx[i] + fx;
        const ay = -k * y[i] - c * vy[i] + fy;
        vx[i] += ax * dt;
        vy[i] += ay * dt;
        x[i] += vx[i] * dt;
        y[i] += vy[i] * dt;

        maxX = Math.max(maxX, Math.abs(x[i]), Math.abs(y[i]));
        maxV = Math.max(maxV, Math.abs(vx[i]), Math.abs(vy[i]));
        maxA = Math.max(maxA, Math.abs(ax), Math.abs(ay));
        write(i, false);
      }

      if (!pending) {
        if (!inside && maxX < 0.05 && maxV < 0.05) return stop(true);
        if (inside && maxV < 0.05 && maxA < 1) return stop(false);
      }

      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (running) return;
      running = true;
      prev = 0;
      for (const el of els) {
        if (el) el.style.willChange = "transform";
      }
      raf = requestAnimationFrame(tick);
    };

    const onEnter = (e) => {
      readRect();
      if (e.pointerType === "touch") return;
      px = e.clientX - rootLeft;
      py = e.clientY - rootTop;
    };

    const onMove = (e) => {
      if (e.pointerType === "touch") return;
      if (rectStale) readRect();
      px = e.clientX - rootLeft;
      py = e.clientY - rootTop;
      inside = true;
      start();
    };

    const onLeave = () => {
      if (!inside) return;
      inside = false;
      start();
    };

    const onWheel = () => {
      rectStale = true;
    };

    const onDown = (e) => {
      if (e.pointerType !== "touch" || !physicsRef.current.touchRipple) return;
      readRect();
      const tx = e.clientX - rootLeft;
      const ty = e.clientY - rootTop;
      const reach = Math.max(1, physicsRef.current.radius) * 4;
      const s = physicsRef.current.strength;
      for (let i = 0; i < n; i++) {
        const dx = cx[i] - tx;
        const dy = cy[i] - ty;
        const d = Math.hypot(dx, dy);
        const fall = Math.max(0, 1 - d / reach);
        if (fall <= 0 || s <= 0) continue;
        const ux = d > 0.001 ? dx / d : 0;
        const uy = d > 0.001 ? dy / d : -1;
        kickT[i] = d / RIPPLE_SPEED;
        kickX[i] = ux * RIPPLE_KICK * s * fall * SIDE;
        kickY[i] = (uy > 0 ? 1 : -1) * RIPPLE_KICK * s * fall;
      }
      start();
    };

    measure();

    let ro = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => measure());
      ro.observe(root);
    }

    let io = null;
    if (entryRise && typeof IntersectionObserver !== "undefined") {
      riseArmed = true;
      const lineEl = lineRef.current;
      const fs = lineEl ? parseFloat(getComputedStyle(lineEl).fontSize) : 0;
      riseOff = Math.max(12, (fs || 120) * (Math.max(0, riseDistance) / 100));
      const stagger = Math.max(0, riseStagger);
      wmEl.style.clipPath = `inset(-100% -50% ${-Math.min(
        20,
        Math.round((fs || 120) * 0.08)
      )}px -50%)`;
      riseLeft = n;
      for (let i = 0; i < n; i++) {
        y[i] = riseOff;
        hold[i] = i * stagger;
        rising[i] = 1;
        write(i, false);
      }
      io = new IntersectionObserver(
        (entries) => {
          if (!riseArmed || !entries.some((en) => en.isIntersecting)) return;
          riseArmed = false;
          if (io) {
            io.disconnect();
            io = null;
          }
          start();
        },
        { threshold: 0.25 }
      );
      io.observe(wmEl);
    }

    root.addEventListener("pointerenter", onEnter);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("wheel", onWheel, { passive: true });

    return () => {
      root.removeEventListener("pointerenter", onEnter);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("wheel", onWheel);
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      if (raf) cancelAnimationFrame(raf);
      measureRef.current = null;
      unclip();
      for (const el of els) {
        if (el) {
          el.style.transform = "";
          el.style.willChange = "";
          el.style.opacity = "";
          el.style.removeProperty("--vxf-sx");
          el.style.removeProperty("--vxf-sy");
          el.style.removeProperty("--vxf-shift");
        }
      }
    };
  }, [active, wordmark, entryRise, riseDistance, riseStagger]);

  // Re-measure letter centers whenever fitted font size updates
  useIsoLayoutEffect(() => {
    if (measureRef.current) measureRef.current();
  }, [fitPx]);

  const wmStyle = {
    "--vxf-chars": String(Math.max(1, letters.length)),
    ...(fitPx !== null ? { "--vxf-wm-fs": `${fitPx}px` } : null),
  };

  return (
    <footer className="vx-footer vx-footer-field" ref={setRootNode}>
      <div className="vx-wrap">
        <div className="vx-footer-grid">
          <div className="vx-footer-sheet">
            <div className="vx-footer-sheet-copy">
              <div className="vx-footer-sheet-head">
                <a
                  className="vx-footer-brand"
                  href="#home"
                  aria-label="Return to Voxa"
                >
                  <Logo variant="default" interactive />
                </a>
                <span className="vx-footer-spec-tag" aria-hidden="true">
                  <TextMotion text="Board · Code · Voice" preset="scatter" intensity={0.45} delay={0.08} duration={0.56} />
                </span>
              </div>
              <p className="vx-footer-pitch">
                <TextMotion
                  text="One shared browser room for your whiteboard, wireframes, live code, and voice call."
                  preset="melt"
                  intensity={0.3}
                  delay={0.12}
                  duration={1.0}
                />
              </p>
              <div className="vx-footer-actions">
                <Link to="/signup" className="vx-footer-cta">
                  Open a workspace{" "}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
            <VoxaBuddy variant="runner" className="footer-runner" />
          </div>

          <div className="vx-index">
            {NAV_COLUMNS.map((col) => (
              <nav key={col.title} aria-label={col.title}>
                <strong>
                  <em>{col.index}</em> {col.title}
                </strong>
                {col.links.map((item) => (
                  <FooterLink key={item.label} item={item} />
                ))}
              </nav>
            ))}
          </div>
        </div>

        <div className="vxf-rule" aria-hidden="true" />

        <div className="vxf-wordmark-band" ref={wmRef} style={wmStyle}>
          <span className="vx-sr-only">{wordmark}</span>
          <span
            className="vxf-wordmark-line"
            aria-hidden="true"
            ref={lineRef}
          >
            {letters.map((ch, i) => {
              const splitAt = wordmark.indexOf(" ");
              const isDot = ch === ".";
              const isSecondaryWord = splitAt > -1 && i > splitAt && !isDot;
              const toneClass = isDot
                ? "is-dot"
                : isSecondaryWord
                  ? "is-vermilion"
                  : "is-obsidian";
              return (
                <span
                  key={`${ch}-${i}`}
                  className={`vxf-letter ${toneClass}`}
                  ref={(el) => {
                    letterEls.current[i] = el;
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </span>
        </div>

        <div className="vx-footer-base vxf-colophon">
          <span className="vx-footer-copy">© 2026 Voxa Studio</span>

          <div className="vx-footer-legal-links">
            <Link to="/privacy">Privacy policy</Link>
            <Link to="/terms">Terms of service</Link>
          </div>

          <a className="vx-to-top" href="#home" aria-label="Back to top">
            <ArrowUp size={15} aria-hidden="true" />
            <span>Back to top</span>
          </a>
        </div>
      </div>
    </footer>
  );
});

export default FooterField;
