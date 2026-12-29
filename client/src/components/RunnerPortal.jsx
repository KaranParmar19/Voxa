import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";

// Joint angles in degrees. 0 = limb hanging straight down, negative swings forward.
const POSES = {
  stand: { torso: 0, a1: 10, f1: -10, a2: -10, f2: -10, t1: -4, s1: 2, t2: 4, s2: 2 },
  ready: { torso: 10, a1: -30, f1: -70, a2: 28, f2: -70, t1: -22, s1: 34, t2: 18, s2: 22 },
  run: { torso: 12, a1: -45, f1: -80, a2: 45, f2: -80, t1: 32, s1: 75, t2: -42, s2: 15 },
  jump: { torso: 16, a1: -150, f1: -20, a2: -120, f2: -30, t1: -70, s1: 100, t2: 25, s2: 60 },
  fall: { torso: -4, a1: -172, f1: 0, a2: -160, f2: 8, t1: -18, s1: 30, t2: 14, s2: 26 },
};

// One stride every 0.44s while running.
function runAngles(phase) {
  const s = Math.sin(phase);
  return {
    torso: 12,
    a1: -45 * s,
    f1: -80,
    a2: 45 * s,
    f2: -80,
    t1: -5 + 37 * s,
    s1: 45 + 30 * s,
    t2: -5 - 37 * s,
    s2: 45 - 30 * s,
  };
}

function Figure({ pose, color, stroke, outlineHead, animate }) {
  const cur = useRef({ ...POSES[pose] });
  const [angles, setAngles] = useState(() => ({ ...POSES[pose] }));

  useEffect(() => {
    if (!animate) {
      cur.current = { ...POSES[pose] };
      return undefined;
    }

    let raf = 0;
    let last = performance.now();

    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const target =
        pose === "run"
          ? runAngles((((now / 1000) % 0.44) / 0.44) * Math.PI * 2)
          : POSES[pose];
      const k = Math.min(1, dt * (pose === "run" ? 18 : 8));
      const c = cur.current;
      let moving = pose === "run";

      for (const key in target) {
        const next = c[key] + (target[key] - c[key]) * k;
        if (Math.abs(next - c[key]) > 0.05) moving = true;
        c[key] = next;
      }

      setAngles({ ...c });
      if (moving) raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [animate, pose]);

  const a = animate ? angles : POSES[pose];
  const R = (deg, x, y) => `rotate(${deg.toFixed(2)} ${x} ${y})`;
  const limb = {
    stroke: color,
    strokeWidth: stroke,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    fill: "none",
  };

  const arm = (upper, fore) => (
    <g transform={R(upper, 31, 32)}>
      <line x1="31" y1="32" x2="31" y2="46" {...limb} />
      <line x1="31" y1="46" x2="31" y2="58" {...limb} transform={R(fore, 31, 46)} />
    </g>
  );

  const leg = (thigh, shin) => (
    <g transform={R(thigh, 30, 56)}>
      <line x1="30" y1="56" x2="30" y2="75" {...limb} />
      <g transform={R(shin, 30, 75)}>
        <line x1="30" y1="75" x2="30" y2="94" {...limb} />
        <line x1="30" y1="94" x2="36" y2="95" {...limb} />
      </g>
    </g>
  );

  return (
    <svg
      viewBox="0 0 60 100"
      width="100%"
      height="100%"
      style={{ overflow: "visible", display: "block" }}
      aria-hidden="true"
      focusable="false"
    >
      <g transform={R(a.torso, 30, 56)}>
        {arm(a.a2, a.f2)}
        {leg(a.t2, a.s2)}
        <line x1="30" y1="56" x2="31" y2="30" {...limb} />
        <circle
          cx="32"
          cy="17"
          r="8"
          fill={outlineHead ? "none" : color}
          stroke={color}
          strokeWidth={stroke}
        />
        {leg(a.t1, a.s1)}
        {arm(a.a1, a.f1)}
      </g>
    </svg>
  );
}

/**
 * RunnerPortal
 * Adapted from Framer RunnerPortal: an unboxed line-drawn figure standing on a surface.
 * Clicking or activating it makes the figure sprint across the viewport, leap, and pull
 * a full-screen curtain sheet down into the target route.
 */
export default function RunnerPortal({
  to = "/signup",
  accessibleName = "Open a room",
  calloutText = "to start a room!",
  figureColor = "#0C0C0E",
  strokeWidth = 3.2,
  outlineHead = true,
  figureSize: maxSize = 112,
  duration = 1.9,
  wipeColor = "#FAF4EC",
}) {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const figureRef = useRef(null);
  const stageRef = useRef(null);
  const timers = useRef([]);
  const [active, setActive] = useState(false);
  const [pose, setPose] = useState("run");
  const [trip, setTrip] = useState(null);

  const figureSize = trip?.size ?? maxSize;
  const fw = figureSize * 0.6;
  const D = Math.max(0.5, duration);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  useEffect(() => clearTimers, []);

  useEffect(() => {
    const onShow = (e) => {
      if (e.persisted) {
        clearTimers();
        setTrip(null);
      }
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const handleClick = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    e.preventDefault();

    if (reduceMotion) {
      navigate(to);
      return;
    }

    const r = figureRef.current?.getBoundingClientRect();
    if (!r) {
      navigate(to);
      return;
    }
    if (trip) return;

    const vh = window.innerHeight;
    const x = r.left + r.width / 2;
    // The track ends at the center of the portal. Reserve the last part for the leap.
    const end = stageRef.current.getBoundingClientRect().right;
    const distance = Math.max(0, end - x);
    const leap = Math.min(distance * 0.35, r.height * 1.5);

    setTrip({
      x,
      y: r.bottom,
      dx: distance - leap,
      leap,
      size: r.height,
      fall: vh - r.bottom + r.height * 1.4,
      vh,
    });
    setPose("run");

    const ms = D * 1000;
    timers.current.push(setTimeout(() => setPose("jump"), ms * 0.55));
    timers.current.push(setTimeout(() => setPose("fall"), ms * 0.72));
    timers.current.push(setTimeout(() => navigate(to), ms + 40));
  };

  return (
    <div
      ref={stageRef}
      className="runner-portal-stage"
      data-running={!!trip}
      data-armed={active}
    >
      <motion.a
        href={to}
        onClick={handleClick}
        aria-label={accessibleName}
        onHoverStart={() => setActive(true)}
        onHoverEnd={() => setActive(false)}
        onFocus={() => setActive(true)}
        onBlur={() => setActive(false)}
        className="runner-figure-link"
        style={{ color: figureColor, "--runner-height": `${maxSize}px` }}
      >
        <span ref={figureRef} className="runner-body">
          <Figure
            pose={active ? "ready" : "stand"}
            color={figureColor}
            stroke={strokeWidth}
            outlineHead={outlineHead}
            animate={!reduceMotion}
          />
        </span>
        {/* Hand-drawn curved arrow + handwritten prompt pointing to the standing figure */}
        <span className="runner-callout" aria-hidden="true">
          <span className="runner-callout-text">
            <strong>Click me</strong> {calloutText}
          </span>
          <svg
            className="runner-callout-arrow"
            viewBox="0 0 92 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M84 8C64 6 38 16 18 46"
              stroke={figureColor}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M14 33L16 48L31 44"
              stroke={figureColor}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </motion.a>

      {/* Studio Runway Trail: start pad, drafting cadence ticks, room waypoints & kinetic signal */}
      <div className="runner-trail" aria-hidden="true">
        <span className="runner-trail-start">
          <i />
          <span>START</span>
        </span>
        <div className="runner-trail-track">
          <span className="runner-trail-ticks" />
          <span className="runner-trail-pulse" />
        </div>
        <div className="runner-trail-gates">
          <span><b>01</b> SKETCH</span>
          <span><b>02</b> CODE</span>
          <span><b>03</b> VOICE</span>
        </div>
      </div>

      {/* Architectural 3D Studio Portal Hatch */}
      <svg className="runner-hole" viewBox="0 0 184 116" aria-hidden="true">
        <defs>
          <radialGradient id="vx-portal-depth" cx="50%" cy="62%" r="54%">
            <stop offset="0%" stopColor="#F23B13" stopOpacity="0.45" />
            <stop offset="48%" stopColor="#1A110F" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#070709" stopOpacity="1" />
          </radialGradient>
          <clipPath id="vx-portal-mouth">
            <ellipse cx="92" cy="88" rx="68" ry="17" />
          </clipPath>
        </defs>

        {/* Rising studio aperture rings & ROOM entry beacon (lifts smoothly on hover) */}
        <g className="runner-portal-beacon">
          <ellipse
            className="portal-ring-outer"
            cx="92"
            cy="64"
            rx="54"
            ry="12"
            fill="none"
            stroke="#FAF4EC"
            strokeOpacity="0.45"
            strokeWidth="1.5"
            strokeDasharray="5 5"
          />
          <ellipse
            className="portal-ring-inner"
            cx="92"
            cy="46"
            rx="38"
            ry="8.5"
            fill="none"
            stroke="#FFE600"
            strokeOpacity="0.72"
            strokeWidth="1.6"
            strokeDasharray="4 4"
          />
          <g className="portal-tag" transform="translate(56 8)">
            <rect
              x="0"
              y="0"
              width="72"
              height="24"
              rx="12"
              fill="#0C0C0E"
              stroke="#FAF4EC"
              strokeWidth="1.5"
            />
            <circle cx="13" cy="12" r="3.6" fill="#FFE600" />
            <text
              x="22"
              y="15.5"
              fill="#FAF4EC"
              fontFamily="var(--font-mono)"
              fontSize="10.5"
              fontWeight="700"
              letterSpacing="0.08em"
            >
              ROOM
            </text>
          </g>
        </g>

        {/* Outer grounded bevel lip */}
        <ellipse
          cx="92"
          cy="90"
          rx="84"
          ry="22"
          fill="#0C0C0E"
        />
        <ellipse
          cx="92"
          cy="88"
          rx="77"
          ry="19.5"
          fill="#1B191B"
          stroke="#FAF4EC"
          strokeOpacity="0.72"
          strokeWidth="1.6"
        />

        {/* Deep recessed portal cavity with receding depth rings */}
        <ellipse cx="92" cy="88" rx="68" ry="17" fill="url(#vx-portal-depth)" />
        <g clipPath="url(#vx-portal-mouth)" fill="none">
          <ellipse cx="92" cy="95" rx="60" ry="14" stroke="#FAF4EC" strokeOpacity="0.22" strokeWidth="1.2" />
          <ellipse cx="92" cy="101" rx="46" ry="10.5" stroke="#FFE600" strokeOpacity="0.34" strokeWidth="1.3" />
          <ellipse cx="92" cy="106" rx="30" ry="7" stroke="#F23B13" strokeOpacity="0.7" strokeWidth="1.5" />
        </g>

        {/* Precision rim specular highlight & collar registration ticks */}
        <path
          d="M28 84 Q92 67 156 84"
          fill="none"
          stroke="#FAF4EC"
          strokeOpacity="0.85"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <g stroke="#FFE600" strokeWidth="2.2" strokeLinecap="round">
          <line x1="12" y1="89" x2="18" y2="89" />
          <line x1="166" y1="89" x2="172" y2="89" />
        </g>
      </svg>

      {trip &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            aria-hidden="true"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              pointerEvents: "none",
              overflow: "hidden",
            }}
          >
            {/* Curtain sheet rides down with the runner's raised hands */}
            <motion.div
              initial={{ y: -trip.vh - 80 }}
              animate={{
                y: [
                  -trip.vh - 80,
                  -trip.vh - 80,
                  trip.y - figureSize * 1.5 - trip.vh,
                  trip.y - figureSize + trip.fall + figureSize * 0.05 - trip.vh,
                ],
              }}
              transition={{
                duration: D,
                times: [0, 0.6, 0.7, 1],
                ease: ["linear", [0.2, 0.7, 0.4, 1], [0.55, 0, 0.9, 0.6]],
              }}
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 0,
                height: trip.vh + 40,
                background: wipeColor,
                boxShadow: "0 18px 40px rgba(12, 12, 14, 0.16)",
              }}
            />

            <motion.div
              className="runner-flight"
              initial={{ x: 0, y: 0, rotate: 0 }}
              animate={{
                x: [0, trip.dx, trip.dx + trip.leap * 0.9, trip.dx + trip.leap],
                y: [0, 0, -figureSize * 0.55, trip.fall],
                rotate: [0, 0, -6, 18],
              }}
              transition={{
                duration: D,
                times: [0, 0.55, 0.7, 1],
                ease: [
                  [0.3, 0.12, 0.7, 0.85],
                  [0.2, 0.7, 0.4, 1],
                  [0.55, 0, 0.9, 0.6],
                ],
              }}
              style={{
                position: "absolute",
                left: trip.x,
                top: trip.y,
                width: fw,
                height: figureSize,
                marginLeft: -fw / 2,
                marginTop: -figureSize,
              }}
            >
              <Figure
                pose={pose}
                color={figureColor}
                stroke={strokeWidth}
                outlineHead={outlineHead}
                animate={true}
              />
            </motion.div>
          </div>,
          document.body
        )}
    </div>
  );
}
