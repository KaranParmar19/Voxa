import { useLayoutEffect, useRef } from "react";
import { useSmoothScroll } from "../context/SmoothScrollContext";

const VIEW_W = 1440;
const VIEW_H = 184;
const SNIP_DISTANCE = 103;
const INITIAL_CUT_X = 864;

function seamYAt(x) {
  return 104 - (x / VIEW_W) * 24;
}

// Sample once in sheet coordinates. Both edges keep the same torn silhouette
// as they separate, with different patches of exposed paper on each side.
function makePaper() {
  let seed = 417;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const grain = (spacing, amplitude) => {
    const samples = Array.from({ length: Math.ceil(VIEW_W / spacing) + 2 },
      () => (random() * 2 - 1) * amplitude);
    return x => {
      const i = Math.floor(x / spacing);
      return samples[i] + (samples[i + 1] - samples[i]) * (x / spacing - i);
    };
  };
  const drift = grain(93, 12);
  const split = grain(23, 5);
  const fray = grain(6, 2.6);
  const thickness = grain(36, 2.4);
  const sheet = [];
  for (let x = 0; x < VIEW_W; x += 0.55 + random() * 2.3) {
    const fleck = () => random() ** 5 * 3.6;
    sheet.push({
      x, prefix: 'L' + x.toFixed(1) + ' ',
      edge: drift(x) + split(x) + fray(x) + (random() - .5) * 3.2,
      upper: Math.max(.2, 1.7 + thickness(x)) + fleck(),
      lower: Math.max(.2, 1.5 - thickness(x)) + fleck(),
    });
  }
  return sheet;
}

const sheet = makePaper();

function buildTearGeometry(cutX) {
  const cutY = seamYAt(cutX);
  const tip = 'L' + cutX.toFixed(1) + ' ' + cutY.toFixed(1);
  const ceiling = 'M0 -4';
  const seam = 'L' + VIEW_W + ' ' + seamYAt(VIEW_W);
  let flap = ceiling;
  let pulp = ceiling;
  let shade = ceiling;
  let underside = 'M0 190';
  let paper = 'M0 190';
  for (const { x, prefix, edge, upper, lower } of sheet) {
    if (x >= cutX) break;
    const distance = cutX - x;
    const lift = Math.min(1, distance / 540) ** .75;
    const blend = Math.min(1, distance / 62);
    const y = seamYAt(x) + edge * blend;
    const top = y - lift * 50;
    const bottom = y + lift * 50;
    flap += prefix + (top - upper * blend).toFixed(1);
    pulp += prefix + top.toFixed(1);
    shade += prefix + (top + lift * 6).toFixed(1);
    underside += prefix + bottom.toFixed(1);
    paper += prefix + (bottom + lower * blend).toFixed(1);
  }
  const upperEnd = tip + seam + 'V-4Z';
  const lowerEnd = tip + seam + 'V190H0Z';
  return {
    cutX, cutY,
    redFill: flap + upperEnd,
    fiberFill: pulp + upperEnd,
    shadowFill: shade + tip + 'V-4Z',
    lowerFill: underside + lowerEnd,
    paperFill: paper + lowerEnd,
  };
}

const STATIC_GEO = buildTearGeometry(INITIAL_CUT_X);
// Keep the tear across in-app navigation. A page reload starts a fresh sheet.
let furthestCutX = 0;

export default function PaperCut() {
  const { subscribe } = useSmoothScroll();
  const rootRef = useRef(null);
  const redRef = useRef(null);
  const fiberRef = useRef(null);
  const lowerRef = useRef(null);
  const shadowRef = useRef(null);
  const paperRef = useRef(null);
  const scissorsWrapRef = useRef(null);
  const armTopRef = useRef(null);
  const armBotRef = useRef(null);
  const snipRef = useRef(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const applyCut = (cutX) => {
      const g = buildTearGeometry(cutX);
      redRef.current?.setAttribute("d", g.redFill);
      fiberRef.current?.setAttribute("d", g.fiberFill);
      lowerRef.current?.setAttribute("d", g.lowerFill);
      shadowRef.current?.setAttribute("d", g.shadowFill);
      paperRef.current?.setAttribute("d", g.paperFill);

      if (scissorsWrapRef.current) {
        const leftPct = (g.cutX / VIEW_W) * 100;
        const topPct = (g.cutY / VIEW_H) * 100;
        scissorsWrapRef.current.style.left = `${leftPct.toFixed(3)}%`;
        scissorsWrapRef.current.style.top = `${topPct.toFixed(3)}%`;
      }

      // Tie each snip to distance traveled.
      const toothCycle = (g.cutX / SNIP_DISTANCE) * Math.PI * 2;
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
    let renderedCutX = 0;
    const updateFromScroll = () => {
      raf = 0;
      const rect = root.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      // Map vertical transit across the viewport cleanly to 14% -> 88% horizontal cut
      const total = vh + rect.height;
      const progress = Math.max(0, Math.min(1, (vh - rect.top) / Math.max(1, total)));
      furthestCutX = Math.max(furthestCutX, VIEW_W * (0.14 + progress * 0.74));
      if (furthestCutX === renderedCutX) return;
      renderedCutX = furthestCutX;
      applyCut(renderedCutX);
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(updateFromScroll);
    };

    updateFromScroll();
    const unsubScroll = subscribe(schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    return () => {
      if (raf) cancelAnimationFrame(raf);
      unsubScroll();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [subscribe]);

  return (
    <div className="paper-cut" ref={rootRef} aria-hidden="true">
      <svg
        className="paper-cut-scene"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="none"
        focusable="false"
      >
        <rect width={VIEW_W} height={VIEW_H} fill="#ffe600" />
        <path ref={shadowRef} d={STATIC_GEO.shadowFill} fill="#633508" opacity=".28" style={{ filter: 'blur(3px)' }} />
        <path ref={fiberRef} d={STATIC_GEO.fiberFill} fill="#fff2d6" />
        <path ref={redRef} d={STATIC_GEO.redFill} fill="#f23b13" />
        <path ref={lowerRef} d={STATIC_GEO.lowerFill} fill="#fff" />
        <path ref={paperRef} d={STATIC_GEO.paperFill} fill="#faf4ec" />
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
