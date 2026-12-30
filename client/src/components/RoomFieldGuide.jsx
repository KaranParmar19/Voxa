import { useEffect, useRef, useState } from "react";
import { useFirstView } from "../hooks/useFirstView";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Layers,
  Layers2,
  Link2,
  MessageSquare,
  MousePointer2,
  Radio,
  RotateCcw,
} from "lucide-react";

import inviteArt from "../assets/studio/invite.webp";
import CollaborationSketch from "./CollaborationSketch";
import TextMotion from "./TextMotion";
import voiceArt from "../assets/studio/voice.webp";
import saveArt from "../assets/studio/save.webp";

const INK = "#0A0A0C";
const PAPER = "#FAF4EC";
const PANEL_DARK = "#121217";
const BONE = "#F4EFE6";
const ASH = "#8E8A82";
const RED = "#F23B13";
const LEMON = "#FFE600";


const LAYER_SPECS = [
  {
    id: "board",
    code: "01",
    engine: "FABRIC.JS v7",
    event: "draw-data",
    payload: '{ type: "path", id: "node-04", author: "Mina" }',
    name: "Shared whiteboard",
    motion: "liquid",
    intensity: 0.45,
    detail:
      "Sketch freehand paths, snap wireframe blocks into alignment, and follow live teammate cursors across one canvas.",
    metrics: ["Vector object sync", "Snap guides & cursors"],
    action: "Send a stroke",
  },
  {
    id: "code",
    code: "02",
    engine: "MONACO + YJS",
    event: "yjs-update",
    payload: "{ doc: \"monaco\", bytes: 42, conflicts: 0 }",
    name: "Shared editor",
    motion: "dissolve",
    intensity: 0.4,
    detail:
      "Edit the same file in Monaco while Yjs merges concurrent keystrokes as binary CRDT updates over Socket.IO.",
    metrics: ["Conflict-free CRDT", "Split view with canvas"],
    action: "Send an edit",
  },
  {
    id: "voice",
    code: "03",
    engine: "WEBRTC + SOCKET.IO",
    event: "sending-signal",
    payload: "{ mesh: \"p2p-audio\", peers: 3, chat: \"live\" }",
    name: "Voice & room chat",
    motion: "shine",
    intensity: 0.85,
    detail:
      "Talk over direct peer-to-peer WebRTC audio while keeping decisions, links, and message history inside the same room.",
    metrics: ["Direct peer audio", "Persistent room chat"],
    action: "Connect voice",
  },
];

function DrawingPlate({
  surface,
  label,
  fill,
  edgeFill,
  strokeDefault,
  fiducialColor,
  yOffset,
  active,
  dimmed,
  pulsing,
  onSelect,
  children,
}) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`Inspect ${label}`}
      aria-pressed={active}
      className={`cutaway-plate plate-${surface}${active ? " is-active" : ""}${
        dimmed ? " is-dimmed" : ""
      }${pulsing ? " is-pulsing" : ""}`}
      onClick={() => onSelect?.(surface)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect?.(surface);
        }
      }}
      style={{
        cursor: "pointer",
        transform: `translate(${active ? 26 : -10}px, ${yOffset}px)`,
      }}
    >
      <g transform="matrix(.94 .35 -.71 .49 226 26)" strokeLinejoin="round">
        <path d="M10 250H520V264H10Z" fill={edgeFill} />
        <path d="M520 6L530 16V254L520 264Z" fill={edgeFill} />
        <rect
          x="6"
          y="5"
          width="514"
          height="248"
          rx="10"
          fill={fill}
          stroke={pulsing ? LEMON : active ? RED : strokeDefault}
          strokeWidth={pulsing ? "4" : active ? "3" : "1.6"}
        />
        <g stroke="none">{children}</g>
        {[22, 504].flatMap((x) =>
          [20, 239].map((y) => (
            <circle
              key={`${x}-${y}`}
              cx={x}
              cy={y}
              r="3.2"
              fill={pulsing ? LEMON : active ? RED : fiducialColor}
            />
          ))
        )}
      </g>
    </g>
  );
}

function Cutaway({ spread, stacked, activeLayer, pulseLayer, onSelectLayer }) {
  const s = spread / 100;
  const boardY = Math.round(90 * (1 - s) - (activeLayer === "board" ? 12 : 0));
  const codeY = Math.round(124 - (activeLayer === "code" ? 10 : 0));
  const voiceY = Math.round(
    156 * (1 - s) + 252 * s - (activeLayer === "voice" ? 10 : 0)
  );

  return (
    <svg
      viewBox="0 0 776 640"
      className="cutaway"
      data-stacked={stacked}
      role="group"
      aria-label={`${
        stacked ? "Stacked" : "Exploded"
      } drawing of the whiteboard, shared code editor, and voice channel`}
    >
      <defs>
        <pattern
          id="vx-paper-dots"
          patternUnits="userSpaceOnUse"
          width="16"
          height="16"
        >
          <circle cx="2" cy="2" r="1" fill="rgba(10,10,12,0.14)" />
        </pattern>
      </defs>

      <g
        className="cutaway-guides"
        fill="none"
        style={{ opacity: Math.max(0, (s - 0.12) / 0.88) }}
      >
        <path
          d="M235 44V348 M688 216V522 M70 158V464 M527 332V606"
          stroke="#19191b"
          strokeWidth="1.2"
          strokeDasharray="4 6"
        />
        <circle
          className="sync-packet p1"
          cx="235"
          cy="90"
          r={pulseLayer ? "5" : "3.6"}
          fill={pulseLayer ? LEMON : RED}
        />
        <circle
          className="sync-packet p2"
          cx="688"
          cy="280"
          r={pulseLayer ? "4.6" : "3.4"}
          fill={PAPER}
        />
        <circle
          className="sync-packet p3"
          cx="527"
          cy="400"
          r={pulseLayer ? "5" : "3.6"}
          fill={pulseLayer ? LEMON : RED}
        />
      </g>

      {/* PLANE 03: WEBRTC VOICE + CHAT BUS */}
      <DrawingPlate
        surface="voice"
        label="Voice chat layer"
        fill={RED}
        edgeFill="#8F1D06"
        strokeDefault="rgba(250,244,236,0.35)"
        fiducialColor="rgba(250,244,236,0.65)"
        yOffset={voiceY}
        active={activeLayer === "voice"}
        dimmed={activeLayer !== "voice"}
        pulsing={pulseLayer === "voice"}
        onSelect={onSelectLayer}
      >
        <rect
          x="26"
          y="26"
          width="472"
          height="168"
          rx="6"
          fill="#0B0B0E"
          stroke="rgba(10,10,12,0.5)"
          strokeWidth="1.5"
        />
        <line
          x1="26"
          y1="110"
          x2="498"
          y2="110"
          stroke="rgba(244,239,230,0.12)"
          strokeWidth="1"
          strokeDasharray="3 5"
        />
        <g strokeLinecap="round">
          {Array.from({ length: 38 }, (_, i) => {
            const height =
              8 + 46 * Math.abs(Math.sin(i * 0.44) * Math.cos(i * 0.17));
            const isHot = i % 4 === 0 || i % 7 === 0;
            return (
              <line
                key={i}
                className="plate-audio-bar"
                x1={48 + i * 11.4}
                y1={110 - height}
                x2={48 + i * 11.4}
                y2={110 + height}
                stroke={isHot ? LEMON : PAPER}
                strokeWidth="4.2"
                style={{ "--bar-delay": `${((i * 73) % 900) / -1000}s` }}
              />
            );
          })}
        </g>
        <text x="30" y="226" fill={INK} className="plate-type">
          03 · WEBRTC VOICE &amp; CHAT
        </text>
        <text
          x="496"
          y="226"
          textAnchor="end"
          fill={PAPER}
          fontFamily="var(--font-mono)"
          fontSize="13"
          fontWeight="700"
        >
          P2P · DIRECT
        </text>
      </DrawingPlate>

      {/* PLANE 02: MATTE OBSIDIAN YJS CODE GLASS */}
      <DrawingPlate
        surface="code"
        label="Shared code editor layer"
        fill={PANEL_DARK}
        edgeFill="#040406"
        strokeDefault="rgba(244,239,230,0.22)"
        fiducialColor="rgba(244,239,230,0.34)"
        yOffset={codeY}
        active={activeLayer === "code"}
        dimmed={activeLayer !== "code"}
        pulsing={pulseLayer === "code"}
        onSelect={onSelectLayer}
      >
        <rect
          x="24"
          y="24"
          width="476"
          height="172"
          rx="6"
          fill="#09090C"
          stroke="rgba(244,239,230,0.12)"
          strokeWidth="1"
        />
        <rect x="26" y="76" width="472" height="28" fill="rgba(242,59,19,0.16)" />
        <g fontFamily="var(--font-mono)" fontSize="14.5">
          <text x="42" y="62" fill={ASH}>01</text>
          <text x="74" y="62" fill={RED} fontWeight="700">
            export function <tspan fill={BONE}>joinRoom(id)</tspan> {"{"}
          </text>
          <text x="42" y="95" fill={ASH}>02</text>
          <text x="92" y="95" fill={BONE}>
            const doc = yjs.connect(id);
          </text>
          <text x="42" y="128" fill={ASH}>03</text>
          <text x="92" y="128" fill="#FF896B">
            return doc.bindMonaco();
          </text>
          <text x="42" y="160" fill={ASH}>04</text>
          <text x="74" y="160" fill={BONE}>{"}"}</text>
        </g>
        <rect className="plate-code-caret" x="346" y="79" width="3" height="22" fill={LEMON} />
        <text x="30" y="226" fill={BONE} className="plate-type">
          02 · YJS CODE BUFFER
        </text>
        <text
          x="496"
          y="226"
          textAnchor="end"
          fill={ASH}
          fontFamily="var(--font-mono)"
          fontSize="13"
          fontWeight="700"
        >
          MONACO · CRDT
        </text>
      </DrawingPlate>

      {/* PLANE 01: WARM PAPER SHARED WHITEBOARD SHEET */}
      <DrawingPlate
        surface="board"
        label="Shared whiteboard layer"
        fill={PAPER}
        edgeFill="#B8AFA3"
        strokeDefault="rgba(10,10,12,0.42)"
        fiducialColor="rgba(10,10,12,0.35)"
        yOffset={boardY}
        active={activeLayer === "board"}
        dimmed={activeLayer !== "board"}
        pulsing={pulseLayer === "board"}
        onSelect={onSelectLayer}
      >
        <rect
          x="20"
          y="18"
          width="484"
          height="184"
          rx="6"
          fill="url(#vx-paper-dots)"
          stroke="rgba(10,10,12,0.16)"
          strokeWidth="1.2"
        />
        <g fill="none" stroke={INK} strokeWidth="2.2">
          <path className="plate-flow-line" d="M156 108H216V78H276" strokeDasharray="6 4" />
          <path className="plate-flow-line" d="M216 108V148H318" strokeDasharray="6 4" />
          <path d="M270 72L278 78L270 84" stroke={RED} strokeWidth="2.6" />
          <path d="M312 142L320 148L312 154" stroke={RED} strokeWidth="2.6" />
        </g>
        <rect
          x="44"
          y="80"
          width="112"
          height="56"
          rx="6"
          fill="#FFFFFF"
          stroke={INK}
          strokeWidth="2.2"
        />
        <text
          x="100"
          y="114"
          textAnchor="middle"
          fill={INK}
          fontFamily="var(--font-mono)"
          fontSize="15"
          fontWeight="700"
        >
          CLIENT
        </text>
        <rect x="280" y="52" width="124" height="52" rx="6" fill={INK} />
        <text
          x="342"
          y="83"
          textAnchor="middle"
          fill={PAPER}
          fontFamily="var(--font-mono)"
          fontSize="13.5"
          fontWeight="700"
        >
          SYNC ENGINE
        </text>
        <rect x="324" y="122" width="136" height="54" rx="6" fill={RED} />
        <text
          x="392"
          y="155"
          textAnchor="middle"
          fill={PAPER}
          fontFamily="var(--font-mono)"
          fontSize="13.5"
          fontWeight="700"
        >
          SHARED ROOM
        </text>
        {[
          [44, 80],
          [156, 80],
          [44, 136],
          [156, 136],
        ].map(([x, y]) => (
          <rect
            key={`${x}:${y}`}
            x={x - 4}
            y={y - 4}
            width="8"
            height="8"
            fill={RED}
            stroke={PAPER}
            strokeWidth="1.2"
          />
        ))}
        <g className="plate-mina-cursor">
          <path d="m146 132 7 22 4-9 9-2z" fill={RED} stroke={INK} strokeWidth="1.2" />
          <rect x="160" y="148" width="56" height="22" rx="4" fill={INK} />
          <text
            x="188"
            y="163"
            textAnchor="middle"
            fill={PAPER}
            fontFamily="var(--font-mono)"
            fontSize="11.5"
            fontWeight="700"
          >
            MINA
          </text>
        </g>
        <text x="30" y="226" fill={INK} className="plate-type">
          01 · SHARED WHITEBOARD
        </text>
        <text
          x="496"
          y="226"
          textAnchor="end"
          fill={RED}
          fontFamily="var(--font-mono)"
          fontSize="13"
          fontWeight="700"
        >
          FABRIC · LIVE
        </text>
      </DrawingPlate>
    </svg>
  );
}

export function ToolSpecimen({ id }) {
  if (id === "board") {
    return (
      <svg viewBox="0 0 88 52" className="tool-specimen is-board" aria-hidden="true">
        <path
          className="spec-stroke-ghost"
          d="M12 37 C22 14 36 14 45 27 S66 39 76 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          className="spec-stroke"
          d="M12 37 C22 14 36 14 45 27 S66 39 76 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="12" cy="37" r="3.4" fill="currentColor" />
        <circle className="spec-accent" cx="45" cy="27" r="3.4" />
        <path
          className="spec-cursor"
          d="M62 24 L69 40 L72 33 L79 31 Z"
        />
      </svg>
    );
  }
  if (id === "wireframe") {
    return (
      <svg viewBox="0 0 88 52" className="tool-specimen is-wireframe" aria-hidden="true">
        <rect
          x="10"
          y="10"
          width="42"
          height="32"
          rx="4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        />
        <line x1="10" y1="19" x2="52" y2="19" stroke="currentColor" strokeWidth="1.8" />
        <rect className="spec-accent-box" x="16" y="25" width="18" height="11" rx="2" />
        <line className="spec-guide" x1="56" y1="8" x2="56" y2="44" strokeWidth="1.4" strokeDasharray="3 3" />
        <rect
          className="spec-snap"
          x="60"
          y="14"
          width="20"
          height="24"
          rx="4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        />
      </svg>
    );
  }
  if (id === "code") {
    return (
      <svg viewBox="0 0 88 52" className="tool-specimen is-code" aria-hidden="true">
        <path
          d="M23 15 L12 26 L23 37 M65 15 L76 26 L65 37"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line className="spec-code-1" x1="30" y1="19" x2="55" y2="19" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <line className="spec-code-2" x1="30" y1="26" x2="48" y2="26" strokeWidth="2.6" strokeLinecap="round" />
        <line className="spec-code-3" x1="30" y1="33" x2="60" y2="33" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2.4" strokeLinecap="round" />
        <rect className="spec-caret" x="51" y="21.5" width="2.8" height="9" rx="1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 88 52" className="tool-specimen is-chat" aria-hidden="true">
      {[
        { x: 16, h: 12, delay: "0s", dur: "0.95s" },
        { x: 25, h: 24, delay: "-0.32s", dur: "0.78s" },
        { x: 34, h: 34, hot: true, delay: "-0.18s", dur: "0.86s" },
        { x: 43, h: 20, delay: "-0.48s", dur: "0.72s" },
        { x: 52, h: 30, hot: true, delay: "-0.1s", dur: "0.92s" },
        { x: 61, h: 18, delay: "-0.36s", dur: "0.82s" },
      ].map(({ x, h, hot, delay, dur }) => (
        <rect
          key={x}
          className={`spec-wave${hot ? " is-hot" : ""}`}
          x={x}
          y={26 - h / 2}
          width="4.4"
          height={h}
          rx="2.2"
          style={{ "--wave-delay": delay, "--wave-dur": dur }}
        />
      ))}
      <circle className="spec-live-ring" cx="72" cy="14" r="3.4" />
      <circle className="spec-live-dot" cx="72" cy="14" r="3.4" />
    </svg>
  );
}

export function RoomAnatomy({ children }) {
  const [heading, drawUnderline] = useFirstView(0.35);

  return (
    <section className="vx-atlas" id="why-voxa" aria-labelledby="vx-atlas-title">
      <div className="vx-wrap">
        <div className="poster-spread vx-anatomy-spread">
          <div className="poster-copy">
            <h2 id="vx-atlas-title" ref={heading}>
              <span className="jam-title" data-draw={drawUnderline}>
                <TextMotion text="One room," preset="curtain" delay={0.04} duration={0.64} />
                <svg viewBox="0 0 364 42" preserveAspectRatio="none" aria-hidden="true">
                  <path pathLength="1" d="M5 17C88 13 249 7 357 8C241 18 119 25 22 33C118 30 227 24 316 26" />
                </svg>
                <span className="jam-underline" aria-hidden="true">
                  <span className="jam-pointer"><b>Mina</b></span>
                </span>
              </span>
              <br />
              <TextMotion text="many" preset="slide" delay={0.18} duration={0.58} />{" "}
              <em className="ink-stop">
                <TextMotion text="hands." preset="stretch" delay={0.26} duration={0.64} stagger={0.028} />
              </em>
            </h2>
            <p>
              <TextMotion
                text="Mina sketches a request. Lee writes the handler. Sam talks them through the edge cases. Select a teammate to follow their part of the work."
                preset="fade"
                delay={0.32}
                duration={0.52}
                stagger={0.016}
              />
            </p>
            <a href="#the-room" className="poster-action">
              Try the workbench <ArrowDownRight aria-hidden="true" />
            </a>
          </div>

          <CollaborationSketch />
        </div>
      </div>
      {children}
    </section>
  );
}

/**
 * "Inside the room"
 * Reworked from a hidden collapsed <details> into an always-visible interactive
 * architectural sync blueprint showing how canvas, code, chat, and voice coordinate.
 */
export function RoomLayers() {
  const [spread, setSpread] = useState(100);
  const [activeLayer, setActiveLayer] = useState("board");
  const [pulseLayer, setPulseLayer] = useState(null);
  const [pulseLog, setPulseLog] = useState(
    'Select a layer and send a sample event.'
  );
  const pulseTimerRef = useRef(null);
  const stacked = spread === 0;


  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const triggerSyncPulse = (spec) => {
    setActiveLayer(spec.id);
    if (stacked) setSpread(100);
    setPulseLayer(spec.id);
    setPulseLog(`socket.emit("${spec.event}", ${spec.payload})`);
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => {
      setPulseLayer(null);
    }, 1600);
  };

  const chooseLayer = (id) => {
    clearTimeout(pulseTimerRef.current);
    setActiveLayer(id);
    if (stacked) setSpread(100);
    setPulseLayer(null);
    setPulseLog('Send a sample event to see its payload.');
  };


  return (
    <section
      className="room-layers vx-blueprint"
      aria-labelledby="vx-layers-title"
    >
      <div className="vx-blueprint-header">
        <div>
          <span className="vx-blueprint-kicker">
            <Radio size={13} aria-hidden="true" />{" "}
            <TextMotion text="ROOM ARCHITECTURE" preset="scramble" delay={0.04} duration={0.36} stagger={0.018} />
          </span>
          <h3 id="vx-layers-title" tabIndex={-1}>
            <TextMotion text="Inside the" preset="rise" delay={0.08} duration={0.66} />{" "}
            <em>
              <TextMotion text="room." preset="wave" delay={0.22} duration={0.64} stagger={0.038} />
            </em>
          </h3>
        </div>
        <p className="vx-blueprint-intro">
          <TextMotion
            text="Slide the layers apart. Select a tool to trace a sample event through the room."
            preset="focus"
            delay={0.26}
            duration={0.62}
            stagger={0.008}
          />
        </p>
      </div>

      <div className="xray-vault">
        <div className="xray-grid">
          <div className="xray-deck" role="group" aria-label="Room architecture layers">
            {LAYER_SPECS.map((spec) => {
              const isActive = activeLayer === spec.id;
              return (
                <div
                  key={spec.id}
                  className={`xray-card-shell${isActive ? " is-active" : ""}`}
                >
                  <button
                    type="button"
                    className="xray-card"
                    aria-pressed={isActive}
                    onClick={() => chooseLayer(spec.id)}
                  >
                    <span className="xray-card-top">
                      <span className="xray-card-code">{spec.code}</span>
                      <span className="xray-card-engine">{spec.engine}</span>
                    </span>
                    <strong className="xray-card-title">
                      <TextMotion
                        text={spec.name}
                        preset={spec.motion}
                        intensity={spec.intensity}
                        delay={0.08 + Number(spec.code) * 0.06}
                      />
                    </strong>
                    <span className="xray-card-detail">{spec.detail}</span>
                    <span className="xray-card-metrics">
                      {spec.metrics.map((metric) => (
                        <span key={metric}>{metric}</span>
                      ))}
                    </span>
                  </button>
                  {isActive && (
                    <button
                      type="button"
                      className="xray-pulse-btn"
                      onClick={() => triggerSyncPulse(spec)}
                    >
                      <Radio size={13} aria-hidden="true" />
                      <span>{spec.action}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="atlas-model xray-stage" data-layer={activeLayer}>
            <span className="xray-corner tl" aria-hidden="true">+</span>
            <span className="xray-corner tr" aria-hidden="true">+</span>
            <span className="xray-corner bl" aria-hidden="true">+</span>
            <span className="xray-corner br" aria-hidden="true">+</span>

            <div className="xray-rig">
              {pulseLayer && (
                <svg className="event-orbit" aria-hidden="true" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="47" pathLength="100" />
                </svg>
              )}
              <Cutaway
                spread={spread}
                stacked={stacked}
                activeLayer={activeLayer}
                pulseLayer={pulseLayer}
                onSelectLayer={chooseLayer}
              />
            </div>

            <div className="xray-console">
              <div
                className="atlas-switch xray-switch"
                role="group"
                aria-label="Room drawing view"
              >
                <button
                  type="button"
                  aria-pressed={!stacked}
                  onClick={() => setSpread(100)}
                >
                  <Layers size={14} aria-hidden="true" /> Exploded
                </button>
                <button
                  type="button"
                  aria-pressed={stacked}
                  onClick={() => setSpread(0)}
                >
                  <Layers2 size={14} aria-hidden="true" /> Stacked
                </button>
              </div>

              <label className="xray-scrubber">
                <span>SPREAD</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={spread}
                  aria-label="Adjust layer explosion depth"
                  onChange={(e) => setSpread(Number(e.target.value))}
                />
                <output>{spread}%</output>
              </label>
            </div>

            <div className={`xray-event-log${pulseLayer ? " is-pulsing" : ""}`} aria-live="polite">
              <span>Sample</span>
              <code key={pulseLog}>
                <TextMotion text={pulseLog} preset="glitch" trigger="onMount" duration={0.26} stagger={0.005} />
              </code>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * The reverse of each print shows the corresponding in-room interaction.
 */
function StepSceneInvite() {
  return (
    <div className="vx-step-scene is-invite" aria-hidden="true">
      <div className="vx-scene-header">
        <span className="vx-scene-tag">ROOM INVITE PASS</span>
        <span className="vx-scene-code">ID: K7M2Q9</span>
      </div>
      <div className="vx-scene-linkbox">
        <Link2 size={15} />
        <code>voxa.studio/join/K7M2Q9</code>
        <span className="vx-scene-copy">INVITE</span>
      </div>
      <div className="vx-scene-roster">
        <div className="vx-scene-peer">
          <span className="vx-scene-av is-red">M</span>
          <div>
            <strong>Mina</strong>
            <small>Joined board · Editor</small>
          </div>
          <span className="vx-scene-state">LIVE</span>
        </div>
        <div className="vx-scene-peer">
          <span className="vx-scene-av is-ink">L</span>
          <div>
            <strong>Lee</strong>
            <small>Joined editor · Editor</small>
          </div>
          <span className="vx-scene-state">LIVE</span>
        </div>
        <div className="vx-scene-peer">
          <span className="vx-scene-av is-lemon">Y</span>
          <div>
            <strong>You</strong>
            <small>Room host · Voice ready</small>
          </div>
          <span className="vx-scene-state is-host">HOST</span>
        </div>
      </div>
    </div>
  );
}

function StepSceneSplit() {
  return (
    <div className="vx-step-scene is-split" aria-hidden="true">
      <div className="vx-scene-header is-dark">
        <span className="vx-scene-tag">SPLIT VIEW · LIVE</span>
        <span className="vx-scene-code">BOARD + CODE + VOICE</span>
      </div>
      <div className="vx-scene-split-grid">
        <div className="vx-scene-mini-board">
          <div className="vx-mini-node">Wireframe</div>
          <div className="vx-mini-arrow" />
          <div className="vx-mini-node is-accent">API Route</div>
          <span className="vx-mini-cursor">
            <MousePointer2 size={12} /> Mina
          </span>
        </div>
        <div className="vx-scene-mini-code">
          <div><span className="mc-kw">async</span> bindRoom() {"{"}</div>
          <div className="mc-hi">  syncCanvas(yDoc);</div>
          <div>  joinVoice(peers);</div>
          <div>{"}"}</div>
          <span className="vx-mini-peer-tag">Lee · ln 2</span>
        </div>
      </div>
      <div className="vx-scene-voicebar">
        <AudioLines size={14} />
        <span>WebRTC audio active · 3 peers</span>
        <span className="vx-scene-bars">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
      </div>
    </div>
  );
}

function StepSceneResume() {
  return (
    <div className="vx-step-scene is-resume" aria-hidden="true">
      <div className="vx-scene-header">
        <span className="vx-scene-tag">SAVED ROOM SNAPSHOT</span>
        <span className="vx-scene-code">ARCH-04</span>
      </div>
      <div className="vx-scene-snapshot">
        <div className="vx-snap-card">
          <span className="vx-snap-label">BOARD OBJECTS</span>
          <strong>14 shapes &amp; strokes</strong>
          <small>Last edit by Mina</small>
        </div>
        <div className="vx-snap-card">
          <span className="vx-snap-label">CODE BUFFER</span>
          <strong>socketRelay.ts</strong>
          <small>Yjs state preserved</small>
        </div>
      </div>
      <div className="vx-scene-thread-preview">
        <MessageSquare size={14} />
        <span>&ldquo;Voice pinned below board. Ready for Tuesday review.&rdquo;</span>
        <RotateCcw size={13} className="vx-snap-resume-icon" />
      </div>
    </div>
  );
}

const steps = [
  {
    title: "Invite the team",
    motion: "zoom",
    intensity: 0.42,
    eyebrow: "One link · Zero installs",
    art: inviteArt,
    Scene: StepSceneInvite,
    text: "Create a room and share one link. Teammates land on the same whiteboard, code editor, chat thread, and voice call.",
    tab: "board",
    action: "Explore the board",
  },
  {
    title: "Work side by side",
    motion: "shrink",
    intensity: 0.42,
    eyebrow: "Sketch, code & speak together",
    art: voiceArt,
    Scene: StepSceneSplit,
    text: "Sketch a screen while a teammate writes the code. Talk through changes on the room’s voice call.",
    tab: "wireframe",
    action: "Explore the wireframe",
  },
  {
    title: "Pick it back up",
    motion: "spin",
    intensity: 0.35,
    eyebrow: "Saved state · Same room",
    art: saveArt,
    Scene: StepSceneResume,
    text: "Return to the same room tomorrow and find your whiteboard objects, code buffer, and chat history waiting right where you stopped.",
    tab: "code",
    action: "Explore the editor",
  },
];

export function SessionNotebook({ onSelect }) {
  const [step, setStep] = useState(0);
  const selected = steps[step];
  const [example, setExample] = useState(false);
  const showStep = (index) => {
    setStep(index);
    setExample(false);
  };

  const handleKeyStep = (event) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      showStep((step + 1) % steps.length);
      event.currentTarget.children[(step + 1) % steps.length].focus();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      const index = (step + steps.length - 1) % steps.length;
      showStep(index);
      event.currentTarget.children[index].focus();
    }
  };

  return (
    <section
      className="vx-notebook"
      id="how-it-works"
      aria-labelledby="vx-guide-title"
    >
      <div className="vx-wrap">
        <div className="guide-heading">
          <div>
            <span className="vx-guide-kicker">
              <TextMotion text="START A SESSION" preset="shear" delay={0.04} duration={0.5} />
            </span>
            <h2 id="vx-guide-title">
              <TextMotion text="How it" preset="flip" delay={0.08} duration={0.66} />{" "}
              <em>
                <TextMotion text="works." preset="pop" delay={0.24} duration={0.56} stagger={0.03} />
              </em>
            </h2>
          </div>
          <div className="guide-controls">
            <button
              type="button"
              aria-label="Previous step"
              onClick={() => showStep((step + steps.length - 1) % steps.length)}
            >
              <ArrowLeft aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next step"
              onClick={() => showStep((step + 1) % steps.length)}
            >
              <ArrowRight aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          className="workflow-prints"
          role="group"
          aria-label="Session guide steps"
          onKeyDown={handleKeyStep}
        >
          {steps.map((item, i) => {
            const isSelected = step === i;
            const StepScene = item.Scene;

            return (
              <button
                type="button"
                key={item.title}
                className="workflow-print"
                aria-label={item.title}
                aria-description={isSelected ? (example ? 'Show illustration' : 'Show example') : item.eyebrow}
                aria-pressed={isSelected}
                aria-controls="notebook-page"
                onClick={() => isSelected ? setExample(!example) : showStep(i)}
              >
                <span className="print-frame">
                  {isSelected && example ? <StepScene /> : (
                    <img src={item.art} alt="" loading="lazy" />
                  )}
                </span>
                <span className="print-title">
                  <strong>
                    <TextMotion
                      text={item.title}
                      preset={item.motion}
                      intensity={item.intensity}
                      delay={0.08 + i * 0.08}
                      duration={0.58}
                    />
                  </strong>
                  {isSelected ? <span>{example ? "See sketch" : "See example"}</span> : <ArrowUpRight size={22} aria-hidden="true" />}
                </span>
              </button>
            );
          })}
        </div>

        <div id="notebook-page" aria-live="polite">
          <div className="notebook-caption" key={step}>
            <h3>{selected.title}</h3>
            <p>
              <TextMotion text={selected.text} preset="cascade" trigger="onMount" delay={0.04} duration={0.44} stagger={0.004} />
            </p>
            <button type="button" onClick={() => onSelect(selected.tab)}>
              {selected.action} <ArrowUpRight size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
