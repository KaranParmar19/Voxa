import { useEffect, useRef } from "react";

const VIEW_W = 1440;
const VIEW_H = 184;
const TEETH = 14;
const HALF_STEP = VIEW_W / (TEETH * 2); // ~51.4px per half-tooth (~103px wide teeth, clean & uncrowded)
const INITIAL_CUT_X = 864; // 60% cut for static / reduced-motion render

function seamYAt(x) {
  // Subtle editorial tilt from left (y=104) to right (y=80)
  return 104 - (x / VIEW_W) * 24;
}

function buildTearGeometry(cutX) {
  const clampedCut = Math.max(0, Math.min(VIEW_W, cutX));
  const cutY = seamYAt(clampedCut);

  const topPts = [];
  const botPts = [];

  // Sample fixed vertices along the paper from x=0 up to cutX so every tooth
  // stays anchored in place while the V-gap peels wider behind the scissors.
  const maxIdx = Math.floor(clampedCut / HALF_STEP);

  for (let i = 0; i <= maxIdx; i++) {
    const x = i * HALF_STEP;
    const behind = clampedCut - x;
    const base = seamYAt(x);

    // Smooth curved peel: pinched shut at the scissor tip, pulling wide apart behind it
    const peel = Math.pow(Math.min(1, behind / 540), 0.75);
    const gap = peel * 54;
    const toothAmp = Math.min(1, behind / 110) * 10;
    const zag = i % 2 === 1 ? -toothAmp : toothAmp;

    topPts.push([x, Math.max(4, base - gap + zag)]);
    botPts.push([x, Math.min(VIEW_H - 5, base + gap + zag)]);
  }

  // Exact pinch vertex right where the scissor blades meet
  topPts.push([clampedCut, cutY]);
  botPts.push([clampedCut, cutY]);

  const toLine = (pts) =>
    pts
      .map(([x, y], idx) => `${idx === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(" ");

  const topLine = toLine(topPts);
  const botLine = toLine(botPts);

  // Exposed Lemon under-sheet trapped inside the widening V-split
  const yellowFill =
    topLine +
    " " +
    botPts
      .slice()
      .reverse()
      .map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(" ") +
    " Z";

  // Subtle paper-lift shadow cast just beneath the top lifted Vermilion zig-zag flap
  const shadowPts = topPts.map(([x, y]) => {
    const behind = Math.max(0, clampedCut - x);
    const drop = Math.min(1, behind / 240) * 11;
    return [x, Math.min(VIEW_H - 2, y + drop)];
  });
  const flapShadow =
    topLine +
    " " +
    shadowPts
      .slice()
      .reverse()
      .map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(" ") +
    " Z";

  // Bottom Warm Paper section pulls down along botPts, then stays sealed past cutX
  const endY = seamYAt(VIEW_W);
  const paperFill = `${botLine} L${VIEW_W} ${endY.toFixed(1)} L${VIEW_W} ${VIEW_H + 6} L0 ${VIEW_H + 6} Z`;

  return {
    cutX: clampedCut,
    cutY,
    topLine,
    botLine,
    yellowFill,
    flapShadow,
    paperFill,
  };
}

const STATIC_GEO = buildTearGeometry(INITIAL_CUT_X);

export default function PaperCut() {
  const rootRef = useRef(null);
  const yellowRef = useRef(null);
  const shadowRef = useRef(null);
  const paperRef = useRef(null);
  const topStrokeRef = useRef(null);
  const botStrokeRef = useRef(null);
  const scissorsWrapRef = useRef(null);
  const armTopRef = useRef(null);
  const armBotRef = useRef(null);
  const snipRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const applyCut = (cutX) => {
      const g = buildTearGeometry(cutX);
      yellowRef.current?.setAttribute("d", g.yellowFill);
      shadowRef.current?.setAttribute("d", g.flapShadow);
      paperRef.current?.setAttribute("d", g.paperFill);
      topStrokeRef.current?.setAttribute("d", g.topLine);
      botStrokeRef.current?.setAttribute("d", g.botLine);

      if (scissorsWrapRef.current) {
        const leftPct = (g.cutX / VIEW_W) * 100;
        const topPct = (g.cutY / VIEW_H) * 100;
        scissorsWrapRef.current.style.left = `${leftPct.toFixed(3)}%`;
        scissorsWrapRef.current.style.top = `${topPct.toFixed(3)}%`;
      }

      // Chomp scissor blades in exact rhythm with each carved zig-zag tooth
      const toothCycle = (g.cutX / (HALF_STEP * 2)) * Math.PI * 2;
      const closeAmt = (1 - Math.cos(toothCycle)) / 2; // 0 (open) .. 1 (closed)
      const angle = (-17 * closeAmt).toFixed(2);
      if (armTopRef.current) {
        armTopRef.current.style.transform = `rotate(${angle}deg)`;
      }
      if (armBotRef.current) {
        armBotRef.current.style.transform = `rotate(${angle}deg)`;
      }
      if (snipRef.current) {
        snipRef.current.style.opacity = closeAmt > 0.78 ? "1" : "0";
      }
    };

    if (reduced) {
      applyCut(INITIAL_CUT_X);
      return;
    }

    let raf = 0;
    const updateFromScroll = () => {
      raf = 0;
      const rect = root.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      // Map vertical transit across the viewport cleanly to 14% -> 88% horizontal cut
      const total = vh + rect.height;
      const progress = Math.max(0, Math.min(1, (vh - rect.top) / Math.max(1, total)));
      const cutX = VIEW_W * (0.14 + progress * 0.74);
      applyCut(cutX);
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(updateFromScroll);
    };

    updateFromScroll();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div className="paper-cut" ref={rootRef} aria-hidden="true">
      <svg
        className="paper-cut-scene"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="none"
        focusable="false"
      >
        {/* Exposed Lemon under-sheet revealed as the red and warm-paper sections tear apart */}
        <path ref={yellowRef} d={STATIC_GEO.yellowFill} fill="#ffe600" />
        {/* Soft cast shadow underneath the lifted red zig-zag flap for physical peel depth */}
        <path ref={shadowRef} d={STATIC_GEO.flapShadow} fill="rgba(16, 16, 18, 0.16)" />
        {/* Bottom Warm Paper section pulling downward away from the red hero */}
        <path ref={paperRef} d={STATIC_GEO.paperFill} fill="#faf4ec" />
        {/* Crisp ink outlines along both diverging serrated edges */}
        <path
          ref={topStrokeRef}
          d={STATIC_GEO.topLine}
          fill="none"
          stroke="#101012"
          strokeWidth="2.6"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          ref={botStrokeRef}
          d={STATIC_GEO.botLine}
          fill="none"
          stroke="#101012"
          strokeWidth="2.6"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div
        className="paper-cut-scissors-wrap"
        ref={scissorsWrapRef}
        style={{
          left: `${((STATIC_GEO.cutX / VIEW_W) * 100).toFixed(3)}%`,
          top: `${((STATIC_GEO.cutY / VIEW_H) * 100).toFixed(3)}%`,
        }}
      >
        <svg
          className="paper-cut-scissors"
          viewBox="0 0 180 110"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          focusable="false"
        >
          <g>
            <g className="paper-cut-arm" ref={armTopRef}>
              <path d="M49 32 93 51 156 76Q145 85 119 77L85 61 44 45Z" fill="#fffdf7" />
              <path
                d="M56 34 83 48 78 58 53 47Q45 44 37 46C3 53 -5 10 26 8Q45 6 56 34ZM40 30C28 9 10 24 21 34Q31 42 40 30Z"
                fill="#ffe600"
                fillRule="evenodd"
              />
              <path d="M23 14Q34 11 41 19" stroke="white" strokeWidth="3" />
            </g>
          </g>
          <g transform="translate(0 110) scale(1 -1)">
            <g className="paper-cut-arm" ref={armBotRef}>
              <path d="M49 32 93 51 156 76Q145 85 119 77L85 61 44 45Z" fill="#fffdf7" />
              <path
                d="M56 34 83 48 78 58 53 47Q45 44 37 46C3 53 -5 10 26 8Q45 6 56 34ZM40 30C28 9 10 24 21 34Q31 42 40 30Z"
                fill="#ffe600"
                fillRule="evenodd"
              />
              <path d="M23 14Q34 11 41 19" stroke="white" strokeWidth="3" />
            </g>
          </g>
          <circle cx="90" cy="55" r="9" fill="#101012" />
          <path d="M87 58 93 52" stroke="#faf4ec" strokeWidth="3" />
          <path
            className="paper-cut-snip"
            ref={snipRef}
            d="M151 49 166 42M152 60 167 68"
          />
        </svg>
      </div>
    </div>
  );
}
