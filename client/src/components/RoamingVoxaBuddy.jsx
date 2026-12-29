import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import runnerImg from "../assets/studio/runner.webp";
import VoxaBuddyRig, { RIG_STRIDE_HALF, RIG_VIEWBOX_W } from "./VoxaBuddyRig";
import { buddyGrooveAudio } from "../utils/buddyGrooveAudio";
import { sampleHumanDance } from "../utils/buddyDanceChoreo";
import "./roaming-voxa-buddy.css";

const ALLOWED_ROUTES = new Set(["/", "/dashboard", "/docs", "/changelog"]);
const DOCK_STORAGE_KEY = "voxa.buddy.docked";

const ACTIVITIES = [
  "sketching",
  "coding",
  "vibing",
  "coffee",
  "stretching",
  "inspecting",
  "waving",
];

const CODE_SNIPPETS = [
  "voxa.sync({ crdt: true })",
  "board.addSticky('Ship it')",
  "voice.join('studio-01')",
  "git push origin main",
  "peers.broadcast(cursor)",
];

const DOODLE_KINDS = ["wireframe", "star", "smiley", "flowchart"];

const ACTIVITY_QUIPS = {
  sketching: [
    "Sketching a quick layout…",
    "One more arrow here!",
    "Rough draft > blank page.",
    "Doodling a wireframe!",
  ],
  coding: [
    "Pushing clean sync code…",
    "Zero merge conflicts!",
    "Refactored the socket!",
    "Testing live CRDTs…",
  ],
  vibing: [
    "Sunflower beat is on!",
    "Watch these steps!",
    "Headphones locked in.",
    "Two-step in the studio!",
  ],
  coffee: [
    "Quick espresso break.",
    "Fueling the next sprint!",
    "Sipping & brainstorming…",
    "Warm mug, fresh ideas.",
  ],
  stretching: [
    "Big stretch! Posture check.",
    "Limbering up those wrists!",
    "Deep breath… ready to draw!",
  ],
  waving: [
    "Hey there, studio mate!",
    "Glad you're here!",
    "Ready to build together?",
  ],
  inspecting: [
    "Hmm, looking sharp here!",
    "Checking out the layout…",
    "Nice detail up there!",
  ],
};

const POKE_QUIPS = [
  "Hey! That tickles!",
  "Need a room? Let's roll!",
  "Pencil sharp, mic hot!",
  "High five, studio mate!",
  "I've got cursors ready!",
  "Watch the sneakers!",
];

const DRAG_QUIPS = [
  "Whoa! Watch the headphones!",
  "I can see the whole page!",
  "Express delivery!!",
  "Weee, drop me anywhere!",
];

const GLIDE_QUIPS = [
  "Paper plane deployed!!",
  "Coming in for a landing!",
  "Smooth studio glide~",
];

const SURF_QUIPS = [
  "Pencil ride!!",
  "Catching a clean wave!",
  "Carving across the studio!",
];

const PAGE_LANDMARKS = [
  { selector: ".poster-intro", quip: "Hit 'Start a room' or try the demo!" },
  { selector: ".bench-tabs", quip: "Switch tabs to test Board, Wireframe & Code!" },
  { selector: ".room-frame", quip: "Psst, you can draw right on this Workbench!" },
  { selector: ".vx-bulletin-stage", quip: "Pull a strip off the studio pass wall!" },
  { selector: ".room-pass", quip: "Ready to open a real live room?" },
  { selector: ".vx-footer-brand", quip: "Hey, that's my studio portrait down here!" },
  { selector: ".desk-start", quip: "Press N anytime to name a new room!" },
  { selector: ".desk-join", quip: "Got a 6-letter code? Drop it right there!" },
  { selector: ".desk-presets", quip: "Quick-start templates save so much setup!" },
];

const SPARKS = ["</>", "✦", "♪", "↗", "✎", "★"];

let roamingAudioCtx = null;

function playBuddyTone(notes = [523.25, 659.25], gainLevel = 0.03) {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    if (!roamingAudioCtx) roamingAudioCtx = new AudioCtx();
    if (roamingAudioCtx.state === "suspended") {
      roamingAudioCtx.resume().catch(() => {});
    }
    const now = roamingAudioCtx.currentTime;
    notes.forEach((freq, i) => {
      const osc = roamingAudioCtx.createOscillator();
      const gain = roamingAudioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.0001, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(gainLevel, now + i * 0.06 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.13);
      osc.connect(gain);
      gain.connect(roamingAudioCtx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.14);
    });
  } catch {
    // AudioContext unavailable or blocked before user gesture
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function pickRandom(list, exclude) {
  const pool = exclude !== undefined ? list.filter((x) => x !== exclude) : list;
  return pool[Math.floor(Math.random() * pool.length)] ?? list[0];
}

function getViewportBounds() {
  if (typeof window === "undefined") {
    return { minX: 28, maxX: 920, width: 1024, height: 768, isMobile: false, buddyWidth: 96 };
  }
  const width = window.innerWidth || 1024;
  const height = window.innerHeight || 768;
  const isMobile = width < 640;
  const buddyWidth = isMobile ? 78 : 96;

  // Measure actual bottom-left dock pills (Hide + Dance/Sunflower) so Buddy NEVER overlaps or hides behind them
  let measuredDockRight = isMobile ? 196 : 228;
  if (typeof document !== "undefined") {
    const dockEl = document.querySelector(".rvb-dock-wrap");
    if (dockEl) {
      const rect = dockEl.getBoundingClientRect();
      if (rect.width > 0) {
        measuredDockRight = Math.ceil(rect.right) + 16;
      }
    }
  }

  // Clear bottom-right scroll-to-top button cleanly as well
  const rightMargin = isMobile ? 76 : 108;
  const rawMaxX = Math.max(16, width - buddyWidth - rightMargin);
  const minX = Math.min(measuredDockRight, Math.max(16, rawMaxX - 24));
  const maxX = Math.max(minX + 16, rawMaxX);
  return { minX, maxX, width, height, isMobile, buddyWidth };
}

function findVisibleLandmark() {
  if (typeof document === "undefined" || typeof window === "undefined") return null;
  const vh = window.innerHeight || 768;
  const visible = [];
  for (const item of PAGE_LANDMARKS) {
    const el = document.querySelector(item.selector);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width > 20 && rect.bottom > 80 && rect.top < vh - 40) {
      visible.push({
        cx: rect.left + rect.width * 0.5,
        cy: rect.top + rect.height * 0.5,
        quip: item.quip,
        selector: item.selector,
      });
    }
  }
  if (visible.length === 0) return null;
  return visible[Math.floor(Math.random() * visible.length)];
}

function DoodleProp({ kind }) {
  return (
    <div className="rvb-prop rvb-prop-sketch" aria-hidden="true">
      <div className="rvb-prop-head">
        <span className="rvb-dot rvb-dot-red" />
        <span className="rvb-dot rvb-dot-lemon" />
        <span className="rvb-prop-tag">SKETCH</span>
      </div>
      <svg viewBox="0 0 88 52" fill="none" className="rvb-doodle-svg">
        {kind === "wireframe" && (
          <>
            <rect className="rvb-draw-1" x="8" y="7" width="72" height="38" rx="5" stroke="#0C0C0E" strokeWidth="2.4" fill="#FAF4EC" />
            <path className="rvb-draw-2" d="M8 18H80" stroke="#0C0C0E" strokeWidth="2" />
            <rect className="rvb-draw-3" x="15" y="24" width="24" height="14" rx="2" fill="#FFE600" stroke="#0C0C0E" strokeWidth="2" />
            <path className="rvb-draw-4" d="M46 26H72M46 33H64" stroke="#F23B13" strokeWidth="2.4" strokeLinecap="round" />
          </>
        )}
        {kind === "star" && (
          <>
            <path
              className="rvb-draw-1"
              d="M44 6 L51 21 L68 23 L55 34 L59 48 L44 40 L29 48 L33 34 L20 23 L37 21 Z"
              fill="#FFE600"
              stroke="#0C0C0E"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path className="rvb-draw-3" d="M12 14L17 16M74 12L69 16M73 39L68 37" stroke="#F23B13" strokeWidth="2.4" strokeLinecap="round" />
          </>
        )}
        {kind === "smiley" && (
          <>
            <circle className="rvb-draw-1" cx="44" cy="26" r="19" fill="#FFE600" stroke="#0C0C0E" strokeWidth="2.5" />
            <circle className="rvb-draw-2" cx="37" cy="22" r="2.6" fill="#0C0C0E" />
            <circle className="rvb-draw-2" cx="51" cy="22" r="2.6" fill="#0C0C0E" />
            <path className="rvb-draw-3" d="M35 30 Q44 38 53 30" stroke="#F23B13" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          </>
        )}
        {kind === "flowchart" && (
          <>
            <rect className="rvb-draw-1" x="6" y="16" width="22" height="18" rx="4" fill="#FFE600" stroke="#0C0C0E" strokeWidth="2.2" />
            <path className="rvb-draw-2" d="M28 25 H56 M51 20 L57 25 L51 30" stroke="#0C0C0E" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
            <rect className="rvb-draw-3" x="59" y="16" width="22" height="18" rx="4" fill="#F23B13" stroke="#0C0C0E" strokeWidth="2.2" />
          </>
        )}
      </svg>
    </div>
  );
}

function CodeProp({ snippet }) {
  const [typed, setTyped] = useState("");
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    let idx = 0;
    const interval = window.setInterval(() => {
      idx += 1;
      setTyped(snippet.slice(0, idx));
      if (idx >= snippet.length) {
        window.clearInterval(interval);
        setSynced(true);
      }
    }, 64);
    return () => window.clearInterval(interval);
  }, [snippet]);

  return (
    <div className="rvb-prop rvb-prop-code" aria-hidden="true">
      <div className="rvb-code-head">
        <span>&lt;/&gt; voxa.ts</span>
        {synced && <strong className="rvb-code-ok">✓ sync</strong>}
      </div>
      <div className="rvb-code-line">
        <span>{typed}</span>
        <i className="rvb-caret" />
      </div>
    </div>
  );
}

function VibeProp() {
  return (
    <div className="rvb-prop rvb-prop-vibe" aria-hidden="true">
      <div className="rvb-eq">
        <i />
        <i />
        <i />
        <i />
      </div>
      <span className="rvb-note n1">♪</span>
      <span className="rvb-note n2">♫</span>
      <span className="rvb-note n3">♩</span>
    </div>
  );
}

function NapProp() {
  return (
    <div className="rvb-prop rvb-prop-nap" aria-hidden="true">
      <span className="rvb-z z1">z</span>
      <span className="rvb-z z2">Z</span>
      <span className="rvb-z z3">z</span>
    </div>
  );
}

export default function RoamingVoxaBuddy() {
  const { pathname } = useLocation();
  const isAllowed = ALLOWED_ROUTES.has(pathname);

  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  const [docked, setDocked] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(DOCK_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const [mode, setMode] = useState("waving");
  const [quip, setQuip] = useState("");
  const [bubbleTone, setBubbleTone] = useState("lemon");
  const [doodleKind, setDoodleKind] = useState("wireframe");
  const [codeSnippet, setCodeSnippet] = useState(CODE_SNIPPETS[0]);
  const [sparks, setSparks] = useState([]);
  const [footprints, setFootprints] = useState([]);
  const [hyper, setHyper] = useState(false);
  const [propSide, setPropSide] = useState("right");
  const [bubbleAlign, setBubbleAlign] = useState("center");
  const [musicOn, setMusicOn] = useState(false);

  // 60fps mutable state (zero per-frame React re-renders)
  const actorRef = useRef(null);
  const rigRef = useRef(null);
  const pathnameRef = useRef(pathname);
  const modeRef = useRef("waving");
  const musicOnRef = useRef(false);
  const danceMetaRef = useRef({ lastBeat: -1, anchorX: 72 });

  const physRef = useRef({
    x: 72,
    y: 0, // altitude above floor (>= 0)
    vx: 0,
    vy: 0,
    facing: 1, // +1 right, -1 left
    turnScaleX: 1,
    gaitPhase: 0,
    lastStepHalf: 0,
    walkBlend: 0,
    danceBlend: 0,
    rideBlend: 0,
    planeBlend: 0,
    squashX: 1,
    squashY: 1,
    lookX: 0,
    lookY: 0,
    nextBlinkAt: 0,
    blinkUntil: 0,
  });

  const navRef = useRef({
    destX: 300,
    startX: 72,
    cruiseSpeed: 92,
    travelKind: "walk", // "walk" | "surf" | "fly"
    arcPeak: 0,
    startDelayUntil: 0,
    pendingLandmark: null,
  });

  const phaseUntilRef = useRef(0);
  const lastActivityRef = useRef("waving");
  const lastUserInputRef = useRef(0);
  const pointerRef = useRef({ x: -9999, y: -9999, active: false, lastMoveAt: 0 });
  const dragRef = useRef({
    active: false,
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    originX: 0,
    originY: 0,
    moved: false,
    lastClientX: 0,
    tilt: 0,
  });

  const streakTrailStampRef = useRef(0);
  const lookFlipTimerRef = useRef(null);
  const footprintTimersRef = useRef([]);
  const quipTimerRef = useRef(null);
  const sparkTimerRef = useRef(null);
  const streakTimerRef = useRef(null);
  const exciteTimerRef = useRef(null);
  const streakRef = useRef(0);
  const lastScrollReactRef = useRef(0);
  const lastYieldAtRef = useRef(0);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducedMotion(mq.matches);
    onChange();
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const syncEdgeAlignment = useCallback((x) => {
    const b = getViewportBounds();
    const nextPropSide = x > b.width * 0.56 ? "left" : "right";
    setPropSide(nextPropSide);
    if (x < 128) {
      setBubbleAlign("left");
    } else if (x > b.width - 215) {
      setBubbleAlign("right");
    } else {
      setBubbleAlign("center");
    }
    return nextPropSide;
  }, []);

  const showQuip = useCallback(
    (text, tone = "lemon", duration = 2900) => {
      if (!text) return;
      syncEdgeAlignment(physRef.current.x);
      setQuip(text);
      setBubbleTone(tone);
      clearTimeout(quipTimerRef.current);
      quipTimerRef.current = window.setTimeout(() => {
        setQuip("");
      }, duration);
    },
    [syncEdgeAlignment]
  );

  const emitSparks = useCallback((count = 5) => {
    const batchId = Date.now();
    const next = Array.from({ length: count }, (_, i) => {
      const angle =
        (-155 + (i * 130) / Math.max(1, count - 1) + (i % 2 ? 8 : -8)) * (Math.PI / 180);
      const dist = count > 6 ? 56 + (i % 3) * 16 : 42 + (i % 2) * 14;
      return {
        id: `${batchId}-${i}`,
        glyph: SPARKS[i % SPARKS.length],
        tx: `${Math.round(Math.cos(angle) * dist)}px`,
        ty: `${Math.round(Math.sin(angle) * dist - 14)}px`,
        rot: `${(i % 2 === 0 ? 1 : -1) * (12 + i * 7)}deg`,
        tone: i % 3 === 0 ? "lemon" : i % 3 === 1 ? "red" : "ink",
      };
    });
    setSparks(next);
    clearTimeout(sparkTimerRef.current);
    sparkTimerRef.current = window.setTimeout(() => setSparks([]), 800);
  }, []);

  const spawnGroundMark = useCallback((x, kind = "step") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setFootprints((prev) => [...prev.slice(-8), { id, x: Math.round(x), kind }]);
    const timer = window.setTimeout(() => {
      setFootprints((prev) => prev.filter((fp) => fp.id !== id));
    }, 1050);
    footprintTimersRef.current.push(timer);
  }, []);

  const setBuddyMode = useCallback((nextMode) => {
    modeRef.current = nextMode;
    setMode(nextMode);
  }, []);

  const commitContainer = useCallback((x, y) => {
    const el = actorRef.current;
    if (!el) return;
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${(-y).toFixed(1)}px, 0)`;
    el.style.setProperty("--rvb-alt", `${Math.max(0, y).toFixed(1)}px`);
    const shadowScale = clamp(1 - y / 260, 0.34, 1);
    el.style.setProperty("--rvb-shadow-scale", shadowScale.toFixed(2));
  }, []);

  const startRoamTo = useCallback(
    (destX, options = {}) => {
      const { forcedKind = null, landmark = null } = options;
      const b = getViewportBounds();
      const clampedX = clamp(destX, b.minX, b.maxX);
      const dist = Math.abs(clampedX - physRef.current.x);

      let travelKind = forcedKind;
      if (!travelKind) {
        const roll = Math.random();
        if (dist > 340 && roll < 0.22) {
          travelKind = "fly";
        } else if (dist > 240 && roll < 0.48) {
          travelKind = "surf";
        } else {
          travelKind = "walk";
        }
      }

      const dir = clampedX >= physRef.current.x ? 1 : -1;
      physRef.current.facing = dir;

      // Subtle push-off anticipation crouch before stepping off
      physRef.current.squashX = 1.08;
      physRef.current.squashY = 0.91;

      navRef.current = {
        destX: clampedX,
        startX: physRef.current.x,
        cruiseSpeed:
          travelKind === "fly"
            ? 220
            : travelKind === "surf"
            ? 200
            : 84 + Math.random() * 22,
        travelKind,
        arcPeak: travelKind === "fly" ? 86 + Math.random() * 52 : 0,
        startDelayUntil: performance.now() + (travelKind === "walk" ? 130 : 180),
        pendingLandmark: landmark,
      };

      if (travelKind === "fly") {
        setBuddyMode("flying");
        if (Math.random() < 0.78) showQuip(pickRandom(GLIDE_QUIPS), "ink", 2200);
      } else if (travelKind === "surf") {
        setBuddyMode("surfing");
        if (Math.random() < 0.75) showQuip(pickRandom(SURF_QUIPS), "paper", 2200);
      } else {
        setBuddyMode("walking");
      }
    },
    [setBuddyMode, showQuip]
  );

  const startHumanActivity = useCallback(
    (forcedActivity = null, landmark = null) => {
      const next =
        forcedActivity ||
        (landmark ? "inspecting" : pickRandom(ACTIVITIES, lastActivityRef.current));
      lastActivityRef.current = next;
      const openSide = syncEdgeAlignment(physRef.current.x);

      // Face toward props when sketching/coding so limbs & prop line up naturally
      if (next === "sketching" || next === "coding") {
        physRef.current.facing = openSide === "left" ? -1 : 1;
      }

      // Soft landing settle
      physRef.current.squashX = 1.05;
      physRef.current.squashY = 0.95;
      setBuddyMode(next);

      const duration =
        next === "coding"
          ? 4700
          : next === "sketching"
          ? 4500
          : next === "vibing"
          ? 5600
          : next === "stretching"
          ? 3200
          : 3600 + Math.random() * 1900;
      phaseUntilRef.current = performance.now() + duration;

      if (next === "vibing") {
        const b = getViewportBounds();
        const danceMinX = Math.min(b.maxX, b.minX + 18);
        const danceMaxX = Math.max(danceMinX, b.maxX - 18);
        const safeX = clamp(physRef.current.x, danceMinX, danceMaxX);
        physRef.current.x = safeX;
        danceMetaRef.current = { lastBeat: -1, anchorX: safeX };
      }

      clearTimeout(lookFlipTimerRef.current);
      if (next === "sketching") {
        setDoodleKind((prev) => pickRandom(DOODLE_KINDS, prev));
        showQuip(pickRandom(ACTIVITY_QUIPS.sketching), "lemon", 2900);
      } else if (next === "coding") {
        setCodeSnippet((prev) => pickRandom(CODE_SNIPPETS, prev));
        showQuip(pickRandom(ACTIVITY_QUIPS.coding), "ink", 2900);
      } else if (next === "vibing") {
        showQuip(pickRandom(ACTIVITY_QUIPS.vibing), "paper", 2900);
      } else if (next === "coffee") {
        showQuip(pickRandom(ACTIVITY_QUIPS.coffee), "paper", 2900);
      } else if (next === "stretching") {
        showQuip(pickRandom(ACTIVITY_QUIPS.stretching), "lemon", 2600);
      } else if (next === "waving") {
        showQuip(pickRandom(ACTIVITY_QUIPS.waving), "lemon", 2600);
      } else if (next === "inspecting") {
        const line = landmark?.quip || pickRandom(ACTIVITY_QUIPS.inspecting);
        showQuip(line, "lemon", 3000);
        // Curious human glance-around
        lookFlipTimerRef.current = window.setTimeout(() => {
          if (modeRef.current === "inspecting") {
            physRef.current.facing = -physRef.current.facing;
          }
        }, 1700);
      }
    },
    [setBuddyMode, showQuip, syncEdgeAlignment]
  );

  const toggleDocked = useCallback(
    (nextDocked) => {
      setDocked(nextDocked);
      try {
        window.localStorage.setItem(DOCK_STORAGE_KEY, nextDocked ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      if (nextDocked) {
        if (musicOnRef.current) {
          musicOnRef.current = false;
          setMusicOn(false);
          buddyGrooveAudio.stop();
        }
      } else {
        lastUserInputRef.current = Date.now();
        const b = getViewportBounds();
        physRef.current.x = b.minX + 18;
        physRef.current.y = 0;
        physRef.current.vx = 0;
        showQuip("Back on my feet!", "lemon", 2400);
        startRoamTo(b.minX + Math.min(260, (b.maxX - b.minX) * 0.44), { forcedKind: "walk" });
        playBuddyTone([523.25, 659.25], 0.028);
      }
    },
    [showQuip, startRoamTo]
  );

  const toggleMusic = useCallback(async () => {
    lastUserInputRef.current = Date.now();
    if (musicOnRef.current) {
      musicOnRef.current = false;
      setMusicOn(false);
      buddyGrooveAudio.stop();
      if (modeRef.current === "vibing") {
        // Exit vibing immediately so the equalizer clears cleanly while danceBlend eases limbs back to neutral!
        phaseUntilRef.current = performance.now() + 2600;
        setBuddyMode("waving");
        showQuip("Great session!", "paper", 1600);
      }
      return;
    }

    // Bring buddy onto the floor if currently docked or reduced-motion hidden
    if (docked) {
      setDocked(false);
      try {
        window.localStorage.setItem(DOCK_STORAGE_KEY, "0");
      } catch {
        // ignore storage errors
      }
    }
    if (reducedMotion) setReducedMotion(false);

    // Always restart cleanly from 0:00 so intro buildup & chord drop align on every start
    const started = await buddyGrooveAudio.start(true);
    if (!started) {
      showQuip("Tap again to allow audio!", "paper", 2200);
      return;
    }

    musicOnRef.current = true;
    setMusicOn(true);

    // Plant buddy firmly in open floor space with room for full Moonwalk (-43px) & Two-Step (+25px) travel!
    const b = getViewportBounds();
    const svgToCss = b.buddyWidth / RIG_VIEWBOX_W;
    const travelPadLeft = Math.round(78 * svgToCss);
    const travelPadRight = Math.round(46 * svgToCss);
    const danceMinX = Math.min(b.maxX, b.minX + travelPadLeft);
    const danceMaxX = Math.max(danceMinX, b.maxX - travelPadRight);
    const preferredCenter = clamp(b.width * 0.52 - b.buddyWidth * 0.5, danceMinX, danceMaxX);
    const safeX =
      physRef.current.x < danceMinX || physRef.current.x > danceMaxX
        ? preferredCenter
        : clamp(physRef.current.x, danceMinX, danceMaxX);
    physRef.current.x = safeX;
    physRef.current.y = 0;
    physRef.current.vx = 0;
    physRef.current.vy = 0;
    physRef.current.walkBlend = 0;
    physRef.current.facing = 1;
    danceMetaRef.current = { lastBeat: -99, anchorX: safeX };
    commitContainer(safeX, 0);
    syncEdgeAlignment(safeX);
    setBuddyMode("vibing");
    phaseUntilRef.current = performance.now() + 60000;
    // Brief opener only — let Buddy's motion & footwork carry the moves without label bubbles!
    showQuip("Sunflower on!", "lemon", 1600);
  }, [commitContainer, docked, reducedMotion, setBuddyMode, showQuip, syncEdgeAlignment]);

  // Global user pointer, scroll & resize awareness
  useEffect(() => {
    if (!isAllowed || docked || reducedMotion || typeof window === "undefined") return;

    const handlePointerMove = (event) => {
      const now = Date.now();
      lastUserInputRef.current = now;
      pointerRef.current = {
        x: event.clientX,
        y: event.clientY,
        active: true,
        lastMoveAt: now,
      };

      const b = getViewportBounds();
      const buddyCx = physRef.current.x + b.buddyWidth * 0.5;
      const buddyCy = b.height - 14 - b.buddyWidth * 0.55;
      const dist = Math.hypot(event.clientX - buddyCx, event.clientY - buddyCy);

      // Wake gently from nap when cursor approaches
      if (modeRef.current === "napping" && dist < 210) {
        physRef.current.squashX = 0.9;
        physRef.current.squashY = 1.12;
        showQuip("Whoa, I'm awake! Ready!", "lemon", 2300);
        phaseUntilRef.current = performance.now() + 1200;
        setBuddyMode("waving");
        return;
      }

      // Politely step aside if user is clicking/hovering near an interactive control right behind buddy
      if (
        !dragRef.current.active &&
        dist < 58 &&
        now - lastYieldAtRef.current > 4500 &&
        (modeRef.current === "inspecting" ||
          modeRef.current === "coffee" ||
          modeRef.current === "stretching")
      ) {
        const elems = document.elementsFromPoint?.(event.clientX, event.clientY) || [];
        const interactiveBehind = elems.some(
          (el) =>
            !el.closest?.(".rvb-stage") &&
            Boolean(el.closest?.("a, button, input, textarea, select, [role='tab']"))
        );
        if (interactiveBehind) {
          lastYieldAtRef.current = now;
          const stepDir = physRef.current.x > b.width * 0.5 ? -155 : 155;
          showQuip("Oop, coming through!", "paper", 1700);
          startRoamTo(physRef.current.x + stepDir, { forcedKind: "walk" });
        }
      }
    };

    const handleScroll = () => {
      const now = Date.now();
      lastUserInputRef.current = now;
      if (modeRef.current === "napping") {
        showQuip("Ooh, scrolling! Wait up!", "lemon", 2200);
        const b = getViewportBounds();
        startRoamTo(b.minX + Math.random() * (b.maxX - b.minX), { forcedKind: "walk" });
        return;
      }
      if (now - lastScrollReactRef.current > 8500 && !dragRef.current.active) {
        lastScrollReactRef.current = now;
        const lm = findVisibleLandmark();
        if (lm) {
          const b = getViewportBounds();
          const targetX = clamp(lm.cx - b.buddyWidth * 0.5, b.minX, b.maxX);
          if (Math.abs(targetX - physRef.current.x) > 130) {
            startRoamTo(targetX, { forcedKind: "walk", landmark: lm });
          } else {
            showQuip(lm.quip, "lemon", 2600);
          }
        }
      }
    };

    const handleKey = () => {
      lastUserInputRef.current = Date.now();
    };

    const handleResize = () => {
      const b = getViewportBounds();
      physRef.current.x = clamp(physRef.current.x, b.minX, b.maxX);
      commitContainer(physRef.current.x, physRef.current.y);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("keydown", handleKey, { passive: true });
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", handleResize);
    };
  }, [commitContainer, docked, isAllowed, reducedMotion, setBuddyMode, showQuip, startRoamTo]);

  // Main 60fps human locomotion, IK gait & autonomous behavior loop
  useEffect(() => {
    if (!isAllowed || docked || reducedMotion || typeof window === "undefined") return;

    const b0 = getViewportBounds();
    lastUserInputRef.current = Date.now();
    physRef.current.x = clamp(b0.minX + 36, b0.minX, b0.maxX);
    physRef.current.y = 0;
    physRef.current.vx = 0;
    physRef.current.vy = 0;
    physRef.current.facing = 1;
    physRef.current.turnScaleX = 1;
    physRef.current.walkBlend = 0;
    physRef.current.rideBlend = 0;
    physRef.current.planeBlend = 0;
    physRef.current.nextBlinkAt = performance.now() + 1800;
    commitContainer(physRef.current.x, 0);

    // Friendly wave then first natural walk across the studio
    const introTimer = window.setTimeout(() => {
      if (dragRef.current.active) return;
      const b = getViewportBounds();
      const lm = findVisibleLandmark();
      const firstDest = lm
        ? clamp(lm.cx - b.buddyWidth * 0.5, b.minX + 90, b.maxX - 40)
        : b.minX + Math.min(300, (b.maxX - b.minX) * 0.44);
      showQuip(
        pathnameRef.current === "/dashboard" ? "Studio's open! Let's build." : "Hey! Let's explore Voxa!",
        "lemon",
        2500
      );
      startRoamTo(firstDest, { forcedKind: "walk", landmark: lm });
    }, 950);

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      const tSec = ts * 0.001;
      const p = physRef.current;
      const b = getViewportBounds();
      const curMode = modeRef.current;

      // Smooth spring recovery for squash & stretch
      const squashEase = 1 - Math.exp(-11 * dt);
      p.squashX += (1 - p.squashX) * squashEase;
      p.squashY += (1 - p.squashY) * squashEase;

      // Smooth 2.5D pivot turn toward facing (+1 or -1)
      const turnEase = 1 - Math.exp(-13 * dt);
      p.turnScaleX += (p.facing - p.turnScaleX) * turnEase;
      // Avoid zero-width SVG collapse at midpoint of turn
      const safeTurnX =
        Math.abs(p.turnScaleX) < 0.14 ? (p.facing >= 0 ? 0.14 : -0.14) : p.turnScaleX;

      // Natural randomized eye blinks
      if (ts >= p.nextBlinkAt) {
        p.blinkUntil = ts + 135;
        p.nextBlinkAt = ts + 2500 + Math.random() * 2900;
      }
      const isBlinking = ts < p.blinkUntil;

      // Smoothly blend vehicle props (pencil surfboard & paper airplane)
      const targetRide = curMode === "surfing" ? 1 : 0;
      const targetPlane = curMode === "flying" || curMode === "gliding" ? 1 : 0;
      const blendEase = 1 - Math.exp(-10 * dt);
      p.rideBlend += (targetRide - p.rideBlend) * blendEase;
      p.planeBlend += (targetPlane - p.planeBlend) * blendEase;

      // Eye gaze direction (follows travel, looks up at page landmarks, or tracks user cursor)
      let targetLookX = 0.25;
      let targetLookY = 0;

      if (curMode === "inspecting") {
        targetLookX = 0.2;
        targetLookY = -0.82; // Looking up curiously at page content!
      } else if (curMode === "sketching" || curMode === "coding") {
        targetLookX = 0.72;
        targetLookY = 0.28;
      } else if (
        pointerRef.current.active &&
        Date.now() - pointerRef.current.lastMoveAt < 3500 &&
        curMode !== "napping"
      ) {
        const buddyCx = p.x + b.buddyWidth * 0.5;
        const buddyCy = b.height - 14 - p.y - b.buddyWidth * 0.58;
        const dxPtr = pointerRef.current.x - buddyCx;
        const dyPtr = pointerRef.current.y - buddyCy;
        const distPtr = Math.hypot(dxPtr, dyPtr);
        if (distPtr < 280) {
          // Gaze relative to facing direction
          targetLookX = clamp((dxPtr * p.facing) / 140, -0.9, 0.9);
          targetLookY = clamp(dyPtr / 140, -0.9, 0.7);
          if (curMode === "waving" || curMode === "inspecting") {
            p.facing = dxPtr >= 0 ? 1 : -1;
          }
        }
      }
      const gazeEase = 1 - Math.exp(-9 * dt);
      p.lookX += (targetLookX - p.lookX) * gazeEase;
      p.lookY += (targetLookY - p.lookY) * gazeEase;

      // 1. Being carried by the user
      if (curMode === "dragged" && dragRef.current.active) {
        p.walkBlend += (0 - p.walkBlend) * (1 - Math.exp(-12 * dt));
        dragRef.current.tilt *= Math.pow(0.08, dt);
        commitContainer(p.x, p.y);
        rigRef.current?.setPose({
          t: tSec,
          mode: "dragged",
          gaitPhase: p.gaitPhase,
          walkBlend: p.walkBlend,
          turnScaleX: safeTurnX,
          velLean: 0,
          squashX: p.squashX,
          squashY: p.squashY,
          lookX: 0,
          lookY: 0.45,
          blink: false,
          dragTilt: dragRef.current.tilt,
          rideBlend: p.rideBlend,
          planeBlend: p.planeBlend,
        });
        rafId = window.requestAnimationFrame(step);
        return;
      }

      // 2. Gravity fall or paper-plane parachute glide after being dropped
      if (curMode === "falling" || curMode === "gliding") {
        p.walkBlend += (0 - p.walkBlend) * (1 - Math.exp(-12 * dt));
        if (curMode === "gliding") {
          p.vy = -125;
          p.y += p.vy * dt;
          const swayVx = Math.sin(tSec * 5.2) * 72;
          p.x = clamp(p.x + swayVx * dt, b.minX, b.maxX);
          p.facing = swayVx >= 0 ? 1 : -1;
        } else {
          p.vy -= 1420 * dt;
          p.y += p.vy * dt;
          p.x = clamp(p.x + p.vx * dt, b.minX, b.maxX);
          p.vx *= Math.pow(0.25, dt);
        }

        if (p.y <= 0) {
          p.y = 0;
          p.vx = 0;
          p.vy = 0;
          p.squashX = 1.18;
          p.squashY = 0.82;
          spawnGroundMark(p.x + b.buddyWidth * 0.5, "puff");
          playBuddyTone([392, 523.25], 0.024);
          if (musicOnRef.current) {
            danceMetaRef.current = { lastBeat: -1, anchorX: p.x };
            setBuddyMode("vibing");
            showQuip("Right back on the beat!", "lemon", 1800);
          } else {
            phaseUntilRef.current = ts + 1500;
            setBuddyMode("waving");
            showQuip("Ta-da! Stuck the landing!", "lemon", 2000);
          }
        }

        commitContainer(p.x, Math.max(0, p.y));
        rigRef.current?.setPose({
          t: tSec,
          mode: curMode,
          gaitPhase: p.gaitPhase,
          walkBlend: 0,
          turnScaleX: safeTurnX,
          velLean: clamp(p.vx * 0.06, -12, 12),
          squashX: p.squashX,
          squashY: p.squashY,
          lookX: 0.2,
          lookY: 0.6,
          blink: isBlinking,
          dragTilt: 0,
          rideBlend: p.rideBlend,
          planeBlend: p.planeBlend,
        });
        rafId = window.requestAnimationFrame(step);
        return;
      }

      // 3. Human Locomotion (Walking, Pencil Ride, Paper-Plane Glide)
      if (curMode === "walking" || curMode === "surfing" || curMode === "flying") {
        const dest = navRef.current.destX;
        const dxToDest = dest - p.x;
        const absDx = Math.abs(dxToDest);
        const dir = dxToDest >= 0 ? 1 : -1;

        if (ts < navRef.current.startDelayUntil) {
          // Anticipation push-off pause before taking first step / hopping onto pencil
          p.facing = dir;
        } else if (absDx <= 3.5) {
          // Arrived cleanly: brake, plant both feet, transition to purposeful activity
          p.x = dest;
          p.y = 0;
          p.vx = 0;
          if (curMode === "flying" || curMode === "surfing") {
            p.squashX = 1.14;
            p.squashY = 0.87;
            spawnGroundMark(p.x + b.buddyWidth * 0.5, "puff");
          }
          const lm = navRef.current.pendingLandmark;
          navRef.current.pendingLandmark = null;
          startHumanActivity(null, lm);
        } else {
          p.facing = dir;

          // Smooth human acceleration & braking profile
          const brakeDist = curMode === "walking" ? 54 : 88;
          const desiredSpeed =
            absDx < brakeDist
              ? Math.max(24, navRef.current.cruiseSpeed * (absDx / brakeDist))
              : navRef.current.cruiseSpeed;
          const desiredVx = dir * desiredSpeed;
          const accelRate = Math.abs(desiredVx) > Math.abs(p.vx) ? 320 : 380;
          const dv = clamp(desiredVx - p.vx, -accelRate * dt, accelRate * dt);
          p.vx += dv;

          const stepDx = p.vx * dt;
          // Clamp so we never overshoot destination
          const actualDx =
            Math.abs(stepDx) > absDx ? dir * absDx : stepDx;
          p.x += actualDx;

          if (curMode === "walking") {
            p.y = 0;
            // Contact-locked gait phase: advances EXACTLY with ground displacement!
            const svgToCss = b.buddyWidth / RIG_VIEWBOX_W;
            const singleStepPx = 2 * RIG_STRIDE_HALF * svgToCss;
            p.gaitPhase += (Math.abs(actualDx) / Math.max(10, singleStepPx)) * Math.PI;

            const speedRatio = clamp(Math.abs(p.vx) / Math.max(1, navRef.current.cruiseSpeed), 0, 1);
            p.walkBlend += (speedRatio - p.walkBlend) * (1 - Math.exp(-12 * dt));

            // Spawn crisp subtle heel-plant mark right as each sneaker plants on the floor!
            const halfStepIndex = Math.floor(p.gaitPhase / Math.PI);
            if (halfStepIndex !== p.lastStepHalf) {
              p.lastStepHalf = halfStepIndex;
              const footScreenX = p.x + b.buddyWidth * (0.5 + dir * 0.08);
              spawnGroundMark(footScreenX, "step");
            }
          } else if (curMode === "surfing") {
            p.walkBlend += (0 - p.walkBlend) * (1 - Math.exp(-14 * dt));
            const totalDist = Math.max(1, Math.abs(dest - navRef.current.startX));
            const progress = clamp(Math.abs(p.x - navRef.current.startX) / totalDist, 0, 1);
            // Smooth hop-on and hop-off arc at start & end of pencil ride!
            const hopEnvelope =
              progress < 0.12
                ? Math.sin((progress / 0.12) * Math.PI * 0.5)
                : progress > 0.88
                ? Math.sin(((1 - progress) / 0.12) * Math.PI * 0.5)
                : 1;
            p.y = 6 * hopEnvelope + Math.sin(tSec * 7.5) * 2.5 * hopEnvelope;
            if (ts - streakTrailStampRef.current > 160) {
              streakTrailStampRef.current = ts;
              spawnGroundMark(p.x + b.buddyWidth * (0.5 - dir * 0.22), "streak");
            }
          } else if (curMode === "flying") {
            p.walkBlend += (0 - p.walkBlend) * (1 - Math.exp(-14 * dt));
            const totalDist = Math.max(1, Math.abs(dest - navRef.current.startX));
            const progress = clamp(Math.abs(p.x - navRef.current.startX) / totalDist, 0, 1);
            p.y = Math.sin(progress * Math.PI) * navRef.current.arcPeak;
          }
        }

        const velLean = clamp((Math.abs(p.vx) / 140) * 8.5, 0, 10) * (curMode === "walking" ? 1 : 0.65);
        commitContainer(p.x, p.y);
        rigRef.current?.setPose({
          t: tSec,
          mode: curMode,
          gaitPhase: p.gaitPhase,
          walkBlend: p.walkBlend,
          turnScaleX: safeTurnX,
          velLean,
          squashX: p.squashX,
          squashY: p.squashY,
          lookX: curMode === "walking" ? 0.55 : 0.7,
          lookY: curMode === "flying" ? -0.2 : 0,
          blink: isBlinking,
          dragTilt: 0,
          rideBlend: p.rideBlend,
          planeBlend: p.planeBlend,
        });
        rafId = window.requestAnimationFrame(step);
        return;
      }

      // 4. Purposeful Idle Activities, Beat-Synced Human Dance & Napping
      p.vx = 0;
      p.y = 0;
      p.walkBlend += (0 - p.walkBlend) * (1 - Math.exp(-11 * dt));

      // Smoothly blend dance entry/exit so stopping or starting never snaps limbs!
      const targetDance = curMode === "vibing" ? 1 : 0;
      p.danceBlend += (targetDance - p.danceBlend) * (1 - Math.exp(-10 * dt));
      if (Math.abs(p.danceBlend) < 0.004) p.danceBlend = 0;

      const beatState = buddyGrooveAudio.getBeatState(tSec);
      const dancePose = p.danceBlend > 0.01 ? sampleHumanDance(beatState.beatFloat) : null;

      // World-space foot-locked floor travel driven directly by the choreography engine!
      if (curMode === "vibing" && dancePose) {
        if (musicOnRef.current) {
          phaseUntilRef.current = ts + 2500;
        }

        const svgToCss = b.buddyWidth / RIG_VIEWBOX_W;
        const travelPadLeft = Math.round(78 * svgToCss);
        const travelPadRight = Math.round(46 * svgToCss);
        const danceMinX = Math.min(b.maxX, b.minX + travelPadLeft);
        const danceMaxX = Math.max(danceMinX, b.maxX - travelPadRight);
        danceMetaRef.current.anchorX = clamp(danceMetaRef.current.anchorX, danceMinX, danceMaxX);

        // Exact 1:1 SVG-to-CSS world offset so planted sneakers stay WELDED at 0.00px slide!
        const worldShiftPx = dancePose.bodyWorldOffsetX * svgToCss * p.facing * p.danceBlend;
        p.x = clamp(danceMetaRef.current.anchorX + worldShiftPx, b.minX, b.maxX);

        // Subtle grounded sneaker contact tap mark on stepping beats (zero label bubbles!)
        if (beatState.totalBeat !== danceMetaRef.current.lastBeat) {
          danceMetaRef.current.lastBeat = beatState.totalBeat;
          if (!beatState.inIntro && dancePose.stepFootBias != null) {
            spawnGroundMark(p.x + b.buddyWidth * dancePose.stepFootBias, "step");
          }
        }
      }

      const idleMs = Date.now() - lastUserInputRef.current;
      if (
        idleMs > 24000 &&
        !musicOnRef.current &&
        curMode !== "napping" &&
        curMode !== "excited"
      ) {
        setBuddyMode("napping");
        showQuip("5 min studio power nap…", "paper", 2600);
      }

      // Transition smoothly from idle to next purposeful destination
      if (
        !musicOnRef.current &&
        curMode !== "napping" &&
        curMode !== "excited" &&
        ts >= phaseUntilRef.current
      ) {
        const span = Math.max(80, b.maxX - b.minX);
        const cursorFresh =
          pointerRef.current.active && Date.now() - pointerRef.current.lastMoveAt < 4500;
        const roll = Math.random();

        let nextDest;
        let targetLandmark = null;

        if (roll < 0.42) {
          // Pick a real visible page element to walk over and inspect!
          const lm = findVisibleLandmark();
          if (lm) {
            targetLandmark = lm;
            nextDest = clamp(lm.cx - b.buddyWidth * 0.5, b.minX, b.maxX);
          }
        }
        if (nextDest === undefined && cursorFresh && roll < 0.7) {
          // Walk politely near the user's pointer to keep them company
          const offset = pointerRef.current.x > b.width * 0.5 ? -135 : 135;
          nextDest = clamp(pointerRef.current.x + offset, b.minX, b.maxX);
        }
        if (nextDest === undefined) {
          let candidate = b.minX + Math.random() * span;
          if (Math.abs(candidate - p.x) < Math.min(150, span * 0.45)) {
            candidate =
              p.x > b.minX + span * 0.5
                ? b.minX + Math.random() * (span * 0.38)
                : b.minX + span * (0.62 + Math.random() * 0.38);
          }
          nextDest = candidate;
        }

        startRoamTo(nextDest, { landmark: targetLandmark });
      }

      commitContainer(p.x, 0);
      rigRef.current?.setPose({
        t: tSec,
        mode: curMode,
        gaitPhase: p.gaitPhase,
        walkBlend: p.walkBlend,
        danceBeat: beatState.beatFloat,
        danceBlend: p.danceBlend,
        dancePose,
        musicEnergy: beatState.energy,
        turnScaleX: safeTurnX,
        velLean: 0,
        squashX: p.squashX,
        squashY: p.squashY,
        lookX: p.lookX,
        lookY: p.lookY,
        blink: isBlinking,
        dragTilt: 0,
        rideBlend: p.rideBlend,
        planeBlend: p.planeBlend,
      });

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      clearTimeout(introTimer);
      window.cancelAnimationFrame(rafId);
    };
  }, [
    commitContainer,
    docked,
    isAllowed,
    reducedMotion,
    setBuddyMode,
    showQuip,
    spawnGroundMark,
    startHumanActivity,
    startRoamTo,
  ]);

  useEffect(() => {
    const fpTimers = footprintTimersRef.current;
    return () => {
      clearTimeout(quipTimerRef.current);
      clearTimeout(sparkTimerRef.current);
      clearTimeout(streakTimerRef.current);
      clearTimeout(exciteTimerRef.current);
      clearTimeout(lookFlipTimerRef.current);
      fpTimers.forEach(clearTimeout);
      buddyGrooveAudio.stop();
    };
  }, []);

  // Pointer drag ("pick up buddy") + poke click
  const handlePointerDown = (event) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;

    event.stopPropagation();
    lastUserInputRef.current = Date.now();

    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      originX: physRef.current.x,
      originY: physRef.current.y,
      moved: false,
      lastClientX: event.clientX,
      tilt: 0,
    };

    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // ignore synthetic pointer capture issues
    }
  };

  const handlePointerMove = (event) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== event.pointerId) return;
    const dx = event.clientX - dragRef.current.startClientX;
    const dy = event.clientY - dragRef.current.startClientY;

    if (!dragRef.current.moved && Math.hypot(dx, dy) > 7) {
      dragRef.current.moved = true;
      setBuddyMode("dragged");
      showQuip(pickRandom(DRAG_QUIPS), "lemon", 2200);
      playBuddyTone([440, 587.33], 0.024);
    }

    if (dragRef.current.moved) {
      const b = getViewportBounds();
      const nextX = clamp(dragRef.current.originX + dx, 8, b.width - b.buddyWidth - 8);
      const nextY = clamp(dragRef.current.originY - dy, 0, b.height - b.buddyWidth - 36);
      const vx = event.clientX - dragRef.current.lastClientX;
      dragRef.current.lastClientX = event.clientX;
      dragRef.current.tilt = clamp(vx * 1.45, -24, 24);
      if (Math.abs(vx) > 2) physRef.current.facing = vx > 0 ? 1 : -1;
      physRef.current.x = nextX;
      physRef.current.y = nextY;
      physRef.current.vx = vx * 14;
      commitContainer(nextX, nextY);
    }
  };

  const handlePointerUp = (event) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== event.pointerId) return;
    const wasDragged = dragRef.current.moved;
    dragRef.current.active = false;
    dragRef.current.pointerId = null;

    try {
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // ignore synthetic errors
    }

    if (wasDragged) {
      if (physRef.current.y > 180) {
        physRef.current.vy = -90;
        setBuddyMode("gliding");
        showQuip(pickRandom(GLIDE_QUIPS), "ink", 2200);
        playBuddyTone([659.25, 880], 0.026);
      } else if (physRef.current.y > 8) {
        physRef.current.vy = 40;
        setBuddyMode("falling");
      } else {
        physRef.current.y = 0;
        physRef.current.squashX = 1.1;
        physRef.current.squashY = 0.9;
        phaseUntilRef.current = performance.now() + 1800;
        setBuddyMode("waving");
        showQuip("Nice spot! Thanks!", "lemon", 1800);
      }
      return;
    }

    // Poke / click reaction
    streakRef.current += 1;
    clearTimeout(streakTimerRef.current);
    streakTimerRef.current = window.setTimeout(() => {
      streakRef.current = 0;
    }, 1800);

    const isHyper = streakRef.current >= 5;
    setHyper(isHyper);
    physRef.current.squashX = 0.88;
    physRef.current.squashY = 1.15;
    setBuddyMode("excited");
    emitSparks(isHyper ? 8 : 5);
    playBuddyTone(
      isHyper ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25],
      isHyper ? 0.036 : 0.026
    );
    showQuip(
      isHyper ? "HYPER-SYNC STUDIO PARTY!!" : pickRandom(POKE_QUIPS),
      isHyper ? "red" : "lemon",
      2400
    );

    clearTimeout(exciteTimerRef.current);
    exciteTimerRef.current = window.setTimeout(() => {
      setHyper(false);
      if (modeRef.current === "excited") {
        // After laughing, resume Sunflower dance if music is playing
        if (musicOnRef.current) {
          danceMetaRef.current = { lastBeat: -1, anchorX: physRef.current.x };
          setBuddyMode("vibing");
        } else {
          // Otherwise occasionally hop onto the pencil surfboard for fun!
          const b = getViewportBounds();
          if (isHyper) {
            const farSide = physRef.current.x > b.width * 0.5 ? b.minX + 40 : b.maxX - 40;
            startRoamTo(farSide, { forcedKind: "surf" });
          } else {
            phaseUntilRef.current = performance.now() + 1900;
            setBuddyMode("waving");
          }
        }
      }
    }, 760);
  };

  if (!isAllowed) return null;

  const isHidden = docked || reducedMotion;

  return (
    <>
      {!isHidden && (
        <div className="rvb-stage" aria-label="Roaming Voxa Buddy companion">
          {/* Grounded footstep taps, pencil ride streaks & landing puffs */}
          {footprints.map((fp) => (
            <span
              key={fp.id}
              className={`rvb-trail is-${fp.kind}`}
              style={{ left: `${fp.x}px` }}
              aria-hidden="true"
            />
          ))}

          <div
            ref={actorRef}
            className={`rvb-actor is-${mode} prop-${propSide}${hyper ? " is-hyper" : ""}`}
          >
            {/* Ground contact shadow */}
            <span className="rvb-shadow" aria-hidden="true" />

            {/* Speech bubble */}
            {quip && (
              <div
                className={`rvb-bubble tone-${bubbleTone} align-${bubbleAlign}${hyper ? " is-hyper" : ""}`}
                role="status"
                aria-live="polite"
              >
                {quip}
              </div>
            )}

            {/* Purposeful studio activity props */}
            {mode === "sketching" && <DoodleProp key={doodleKind} kind={doodleKind} />}
            {mode === "coding" && <CodeProp key={codeSnippet} snippet={codeSnippet} />}
            {mode === "vibing" && <VibeProp />}
            {mode === "napping" && <NapProp />}

            {/* Click spark burst */}
            {sparks.length > 0 && (
              <span className="rvb-sparks" aria-hidden="true">
                {sparks.map((s) => (
                  <i
                    key={s.id}
                    className={`rvb-spark tone-${s.tone}`}
                    style={{ "--tx": s.tx, "--ty": s.ty, "--rot": s.rot }}
                  >
                    {s.glyph}
                  </i>
                ))}
              </span>
            )}

            {/* Articulated clickable/draggable buddy rig */}
            <button
              type="button"
              className="rvb-body-btn"
              aria-label="Voxa Buddy, click to interact or drag to carry"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              <VoxaBuddyRig ref={rigRef} />
            </button>
          </div>
        </div>
      )}

      {/* Bottom-left companion controls: Show/Hide Buddy + Sunflower Groove toggle */}
      <div className="rvb-dock-wrap">
        <button
          type="button"
          className={`rvb-dock-pill${isHidden ? " is-hidden" : " is-active"}`}
          onClick={() => {
            if (isHidden) {
              if (reducedMotion) setReducedMotion(false);
              toggleDocked(false);
            } else {
              toggleDocked(true);
            }
          }}
          aria-pressed={!isHidden}
          aria-label={isHidden ? "Show Voxa Buddy" : "Hide Voxa Buddy"}
          title={isHidden ? "Show Voxa Buddy" : "Hide Voxa Buddy"}
        >
          <img src={runnerImg} alt="" className="rvb-dock-avatar" draggable={false} />
          <span>{isHidden ? "Buddy" : "Hide"}</span>
        </button>

        <button
          type="button"
          className={`rvb-music-pill${musicOn ? " is-playing" : ""}`}
          onClick={toggleMusic}
          aria-pressed={musicOn}
          aria-label={musicOn ? "Pause Sunflower music" : "Play Sunflower music and dance"}
          title={musicOn ? "Pause Sunflower" : "Play Sunflower & dance"}
        >
          <span className="rvb-music-bars" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>{musicOn ? "Sunflower" : "Dance"}</span>
        </button>
      </div>
    </>
  );
}
