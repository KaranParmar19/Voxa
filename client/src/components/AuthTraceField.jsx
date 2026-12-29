import { useEffect, useRef } from "react";

const STRAND_COUNT = 22;
const PULSE_INDICES = [2, 8, 14, 20];

/**
 * Generates the cubic/smooth-cubic SVG path for one strand of the 22-line
 * collaborative ink ribbon at animation time `t` and pointer offset `(mx, my)`.
 */
function buildStrandPath(index, t, mx, my) {
  const spread = index - (STRAND_COUNT - 1) / 2; // -10.5 .. +10.5
  const phase = t * 0.85 - index * 0.14;
  const phase2 = t * 0.52 + index * 0.11;

  // Breathing ribbon width (twist / moiré pinch effect)
  const pinchA = 1 + 0.32 * Math.sin(t * 0.65);
  const pinchB = 1 + 0.36 * Math.cos(t * 0.58 + 0.9);
  const pinchC = 1 + 0.28 * Math.sin(t * 0.72 + 2.1);

  const w1 = Math.sin(phase) * 26 + Math.cos(phase2) * 12;
  const w2 = Math.cos(phase + 0.8) * 34 + Math.sin(phase2 - 0.5) * 14;
  const w3 = Math.sin(phase + 1.9) * 30 + Math.cos(phase2 + 1.1) * 12;
  const w4 = Math.cos(phase + 2.8) * 28;

  const yStart = 230 + index * 8 * pinchA + w1 * 0.65;
  const c1x = 344 + Math.sin(phase2) * 32 + mx * 24;
  const c1y = 148 - index * 6 * pinchA + w1 + my * 22;

  const c2x = 14 + Math.cos(phase2 + 0.6) * 28;
  const c2y = 830 - index * 12 * pinchB + w2 + my * 18;

  const mid1x = 370 + Math.sin(phase + 0.4) * 22 + mx * 16;
  const mid1y = 630 + spread * 3.4 * Math.sin(t * 0.5 + 0.4) + w2 * 0.75 + my * 20;

  const s1cx = 588 + Math.cos(phase2 + 1.2) * 34 + mx * 26;
  const s1cy = 40 + spread * 5.2 * Math.cos(t * 0.62) + w3 + my * 24;

  const mid2x = 1004 + Math.sin(phase + 1.4) * 24 + mx * 18;
  const mid2y = 268 + spread * 4.5 * Math.sin(t * 0.56 + 1.5) + w3 * 0.7 + my * 18;

  const s2cx = 1042 + Math.cos(phase2 + 2.0) * 30 + mx * 20;
  const s2cy = 910 + index * 6 * pinchC + w4 + my * 16;

  const endY = 632 - index * 9 * pinchC + w4 * 0.8;

  return `M-100 ${yStart.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${mid1x.toFixed(1)} ${mid1y.toFixed(1)} S ${s1cx.toFixed(1)} ${s1cy.toFixed(1)} ${mid2x.toFixed(1)} ${mid2y.toFixed(1)} S ${s2cx.toFixed(1)} ${s2cy.toFixed(1)} 1540 ${endY.toFixed(1)}`;
}

export default function AuthTraceField({ signup }) {
  const strandRefs = useRef([]);
  const pulseRefs = useRef([]);
  const cursorARef = useRef(null);
  const cursorBRef = useRef(null);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reduced) return;

    let raf = 0;
    let startTime = 0;
    let targetMx = 0;
    let targetMy = 0;
    let smoothMx = 0;
    let smoothMy = 0;

    const onPointerMove = (e) => {
      if (e.pointerType === "touch") return;
      targetMx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      targetMy = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };

    const onPointerLeave = () => {
      targetMx = 0;
      targetMy = 0;
    };

    const tick = (now) => {
      if (!document.hidden) {
        if (!startTime) startTime = now;
        const t = (now - startTime) / 1000;

        // Smoothly damp pointer pull so the ribbon feels silky, never jittery
        smoothMx += (targetMx - smoothMx) * 0.045;
        smoothMy += (targetMy - smoothMy) * 0.045;

        for (let i = 0; i < STRAND_COUNT; i++) {
          const el = strandRefs.current[i];
          if (!el) continue;
          const d = buildStrandPath(i, t, smoothMx, smoothMy);
          el.setAttribute("d", d);

          const pulseSlot = PULSE_INDICES.indexOf(i);
          if (pulseSlot !== -1) {
            const pEl = pulseRefs.current[pulseSlot];
            if (pEl) {
              pEl.setAttribute("d", d);
              const speed = 155 + pulseSlot * 28;
              const offset = -((t * speed + pulseSlot * 540) % 2450);
              pEl.style.strokeDashoffset = `${offset.toFixed(1)}`;
            }
          }
        }

        // Gently surf the two collaborative cursors along the left & right ribbon eddies
        if (cursorARef.current) {
          const ax = 218 + Math.sin(t * 0.68) * 34 + smoothMx * 14;
          const ay = 588 + Math.cos(t * 0.82) * 28 + smoothMy * 14;
          const aRot = -10 + Math.sin(t * 0.74) * 11;
          cursorARef.current.setAttribute(
            "transform",
            `translate(${ax.toFixed(1)} ${ay.toFixed(1)}) rotate(${aRot.toFixed(1)})`
          );
        }

        if (cursorBRef.current) {
          const bx = 1218 + Math.cos(t * 0.62 + 1.1) * 32 - smoothMx * 14;
          const by = 336 + Math.sin(t * 0.76 + 0.7) * 26 + smoothMy * 12;
          const bRot = 158 + Math.cos(t * 0.7) * 11;
          cursorBRef.current.setAttribute(
            "transform",
            `translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${bRot.toFixed(1)})`
          );
        }
      }

      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onPointerLeave);
    };
  }, []);

  return (
    <svg
      className="vx-auth-traces"
      aria-hidden="true"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
    >
      <g className="vx-trace-strands">
        {Array.from({ length: STRAND_COUNT }, (_, index) => (
          <path
            key={index}
            ref={(el) => {
              strandRefs.current[index] = el;
            }}
            d={buildStrandPath(index, 0, 0, 0)}
          />
        ))}
      </g>

      <g className="vx-trace-pulses">
        {PULSE_INDICES.map((strandIdx, slot) => (
          <path
            key={strandIdx}
            ref={(el) => {
              pulseRefs.current[slot] = el;
            }}
            className={`vx-trace-pulse is-slot-${slot}`}
            d={buildStrandPath(strandIdx, 0, 0, 0)}
          />
        ))}
      </g>

      <g
        ref={cursorARef}
        className="vx-trace-cursor"
        transform="translate(218 588) rotate(-10)"
      >
        <path
          d="M0 0L65 42L31 44L16 77Z"
          fill={signup ? "#ffe600" : "#f23b13"}
          stroke="#0c0c0e"
          strokeWidth="5"
          strokeLinejoin="round"
        />
      </g>

      <g
        ref={cursorBRef}
        className="vx-trace-cursor"
        transform="translate(1218 336) rotate(158)"
      >
        <path
          d="M0 0L65 42L31 44L16 77Z"
          fill="#faf4ec"
          stroke="#0c0c0e"
          strokeWidth="5"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
