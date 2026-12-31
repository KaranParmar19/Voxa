import { useEffect, useRef, useState } from "react";
import runnerImg from "../assets/studio/runner.webp";
import surferImg from "../assets/studio/surfer.webp";
import pilotImg from "../assets/studio/pilot.webp";
import "./voxa-buddy.css";

const VARIANTS = {
  runner: {
    src: runnerImg,
    label: "Say hi to Voxa Buddy",
    quips: [
      "Mic check! 1, 2… ready?",
      "Pencil sharp. Code hot.",
      "Open a room—I'll bring cursors!",
      "Zero lag, all studio vibes",
      "Sketch, code & talk together!",
    ],
    hyperQuip: "Hyper-sync mode!!",
    bubbleTone: "lemon",
    sparks: ["</>", "✦", "♪", "↗", "✎"],
    notes: [523.25, 659.25], // C5 -> E5
  },
  surfer: {
    src: surferImg,
    label: "Say hi to Surfer Voxa Buddy",
    quips: [
      "Fresh canvas! Let's ride",
      "Press N anytime to name it!",
      "Blank board = big ideas",
      "Carving clean wireframes…",
    ],
    hyperQuip: "Kickflip sync!!",
    bubbleTone: "paper",
    sparks: ["✎", "✦", "↗", "◇", "♪"],
    notes: [587.33, 783.99], // D5 -> G5
  },
  pilot: {
    src: pilotImg,
    label: "Say hi to Pilot Voxa Buddy",
    quips: [
      "Drop a code—cleared for takeoff!",
      "Express flight to live room",
      "Paste an invite link, let's fly!",
      "Voice channel warmed up!",
    ],
    hyperQuip: "Supersonic sync!!",
    bubbleTone: "ink",
    sparks: ["↗", "✦", "♪", "</>", "★"],
    notes: [659.25, 880.0], // E5 -> A5
  },
};

let sharedAudioCtx = null;

function playStudioChirp(notes, hyper = false) {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    const now = sharedAudioCtx.currentTime;
    const seq = hyper ? [notes[0], notes[1], notes[1] * 1.25] : notes;
    seq.forEach((freq, i) => {
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + i * 0.065);
      gain.gain.setValueAtTime(0.0001, now + i * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.045, now + i * 0.065 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.065 + 0.14);
      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.15);
    });
  } catch {
    // AudioContext blocked or unavailable; stay silent gracefully.
  }
}

export default function VoxaBuddy({
  variant = "runner",
  className = "",
  loading = "lazy",
  onPoke,
}) {
  const config = VARIANTS[variant] || VARIANTS.runner;
  const btnRef = useRef(null);
  const hopTimerRef = useRef(null);
  const quipTimerRef = useRef(null);
  const sparkTimerRef = useRef(null);
  const streakTimerRef = useRef(null);
  const quipIndexRef = useRef(0);
  const streakRef = useRef(0);

  const [hopKey, setHopKey] = useState(0);
  const [excited, setExcited] = useState(false);
  const [hyper, setHyper] = useState(false);
  const [quip, setQuip] = useState("");
  const [sparks, setSparks] = useState([]);

  // Subtle magnetic cursor lean driven by CSS variables (no React re-renders on mousemove)
  useEffect(() => {
    const el = btnRef.current;
    if (!el || typeof window === "undefined") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced) return;

    const scope = el.parentElement || el;
    let frame = 0;
    let targetX = 0;
    let targetY = 0;

    const commit = () => {
      frame = 0;
      el.style.setProperty("--bx", `${targetX.toFixed(1)}px`);
      el.style.setProperty("--by", `${targetY.toFixed(1)}px`);
      el.style.setProperty("--b-rot", `${(targetX * 0.45).toFixed(2)}deg`);
    };

    const handleMove = (event) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = Math.max(-1, Math.min(1, (event.clientX - cx) / (rect.width * 1.4)));
      const dy = Math.max(-1, Math.min(1, (event.clientY - cy) / (rect.height * 1.4)));
      targetX = dx * 8;
      targetY = dy * 5;
      if (!frame) frame = window.requestAnimationFrame(commit);
    };

    const handleLeave = () => {
      targetX = 0;
      targetY = 0;
      if (!frame) frame = window.requestAnimationFrame(commit);
    };

    scope.addEventListener("pointermove", handleMove, { passive: true });
    scope.addEventListener("pointerleave", handleLeave, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      scope.removeEventListener("pointermove", handleMove);
      scope.removeEventListener("pointerleave", handleLeave);
    };
  }, []);

  useEffect(() => {
    return () => {
      clearTimeout(hopTimerRef.current);
      clearTimeout(quipTimerRef.current);
      clearTimeout(sparkTimerRef.current);
      clearTimeout(streakTimerRef.current);
    };
  }, []);

  const triggerReaction = (event) => {
    event.stopPropagation();

    streakRef.current += 1;
    clearTimeout(streakTimerRef.current);
    streakTimerRef.current = window.setTimeout(() => {
      streakRef.current = 0;
    }, 1800);

    const isHyper = streakRef.current >= 5;
    setHyper(isHyper);
    setExcited(true);
    setHopKey((k) => k + 1);

    const nextText = isHyper
      ? config.hyperQuip
      : config.quips[quipIndexRef.current % config.quips.length];
    if (!isHyper) quipIndexRef.current += 1;
    setQuip(nextText);

    const burstCount = isHyper ? 8 : 5;
    const batchId = Date.now();
    const nextSparks = Array.from({ length: burstCount }, (_, i) => {
      const angle = (-150 + (i * 120) / Math.max(1, burstCount - 1) + (i % 2 ? 12 : -10)) * (Math.PI / 180);
      const dist = isHyper ? 58 + (i % 3) * 18 : 44 + (i % 2) * 16;
      return {
        id: `${batchId}-${i}`,
        glyph: config.sparks[i % config.sparks.length],
        tx: `${Math.round(Math.cos(angle) * dist)}px`,
        ty: `${Math.round(Math.sin(angle) * dist - 14)}px`,
        rot: `${(i % 2 === 0 ? 1 : -1) * (14 + i * 7)}deg`,
        tone: i % 3 === 0 ? "lemon" : i % 3 === 1 ? "red" : "ink",
      };
    });
    setSparks(nextSparks);

    playStudioChirp(config.notes, isHyper);
    onPoke?.({ variant, hyper: isHyper, quip: nextText });

    clearTimeout(hopTimerRef.current);
    hopTimerRef.current = window.setTimeout(() => {
      setExcited(false);
    }, 640);

    clearTimeout(sparkTimerRef.current);
    sparkTimerRef.current = window.setTimeout(() => {
      setSparks([]);
    }, 820);

    clearTimeout(quipTimerRef.current);
    quipTimerRef.current = window.setTimeout(() => {
      setQuip("");
      setHyper(false);
    }, 2600);
  };

  return (
    <button
      ref={btnRef}
      type="button"
      className={`voxa-buddy is-${variant}${excited ? " is-excited" : ""}${hyper ? " is-hyper" : ""} ${className}`.trim()}
      aria-label={config.label}
      onClick={triggerReaction}
    >
      {quip && (
        <span
          className={`voxa-buddy-bubble tone-${config.bubbleTone}${hyper ? " is-hyper" : ""}`}
          role="status"
          aria-live="polite"
        >
          {quip}
        </span>
      )}

      {sparks.length > 0 && (
        <span className="voxa-buddy-sparks" aria-hidden="true">
          {sparks.map((s) => (
            <i
              key={s.id}
              className={`voxa-buddy-spark tone-${s.tone}`}
              style={{ "--tx": s.tx, "--ty": s.ty, "--rot": s.rot }}
            >
              {s.glyph}
            </i>
          ))}
        </span>
      )}

      <span className="voxa-buddy-magnet">
        <span key={hopKey} className="voxa-buddy-rig">
          <img
            className="voxa-buddy-img"
            src={config.src}
            alt=""
            loading={loading}
            draggable={false}
          />
        </span>
      </span>
    </button>
  );
}
