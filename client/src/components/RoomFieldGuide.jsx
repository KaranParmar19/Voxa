import { useState } from "react";
import { useFirstView } from "../hooks/useFirstView";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Layers,
  Layers2,
  Link2,
  MessageSquare,
  MousePointer2,
  Pencil,
  RotateCcw,
} from "lucide-react";

import inviteArt from "../assets/studio/invite.webp";
import RoomScene from "./RoomScene";
import "./room-story.css";
import GuideTrail from "./GuideTrail";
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
          02 · YJS CODE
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


const roomSteps = [
  { id: "board", name: "Whiteboard", author: "Mina", title: "What if saving fails?",
    text: "Mina draws a path back to Save. Lee can follow her cursor and see which step needs a retry." },
  { id: "code", name: "Code", author: "Lee", title: "Keep the draft.",
    text: "Lee links the error handler to Mina’s sketch. The draft stays put, and the button changes to “Try again”." },
  { id: "voice", name: "Voice & chat", author: "Sam", title: "The draft survives.",
    text: "Sam tests the fix on the call. Lee posts the result beside Mina’s sketch so the next teammate can find it." },
];

export function RoomLayers() {
  const [view, setView] = useState("Scene");
  const [active, setActive] = useState(0);
  const [spread, setSpread] = useState(100);
  const [replay, setReplay] = useState(0);
  const step = roomSteps[active];
  function choose(index) {
    setActive(index);
    setReplay(n => n + 1);
  }
  function changeView(name) {
    setView(name);
    if (name !== "Scene") setSpread(name === "Stacked" ? 0 : 100);
  }
  return (
    <section className="room-story" aria-labelledby="vx-layers-title">
      <div className="story-heading">
        <h3 id="vx-layers-title" tabIndex={-1}>Inside the <em>room.</em></h3>
        <div className="story-views" role="group" aria-label="Room drawing view">
          {["Scene", "Exploded", "Stacked"].map((name, i) => {
            const Icon = [Pencil, Layers, Layers2][i];
            return <button type="button" key={name} aria-pressed={view === name}
              onClick={() => changeView(name)}><Icon size={16} aria-hidden="true" />{name}</button>;
          })}
        </div>
      </div>
      <div className="story-spread">
        <div className="story-art">
          {view === "Scene" ? <RoomScene key={replay} step={step.id} /> : <>
            <Cutaway spread={spread} stacked={!spread} activeLayer={step.id}
              pulseLayer={null} onSelectLayer={id => choose(roomSteps.findIndex(item => item.id === id))} />
            <label>Layer spacing
              <input type="range" aria-label="Adjust layer explosion depth" min="0" max="100" value={spread} onChange={e => {
                const value = Number(e.target.value);
                setSpread(value);
                setView(value ? "Exploded" : "Stacked");
              }} />
              <output>{spread}%</output>
            </label>
          </>}
        </div>
        <div className="story-notes">
          <div className="story-index" role="group" aria-label="Follow the example">
            {roomSteps.map((item, i) => <button type="button" key={item.id} aria-pressed={active === i}
              onClick={() => choose(i)}><small aria-hidden="true">0{i+1}</small>{item.name}</button>)}
          </div>
          <div className="story-copy" aria-live="polite" aria-atomic="true">
            <div key={step.id}>
              <span>{step.author}</span>
              <h4>{step.title}</h4>
              <p>{step.text}</p>
            </div>
          </div>
          <button type="button" className="story-next" onClick={() => choose((active+1)%roomSteps.length)}>
            {active === 2 ? <>Start over <RotateCcw size={18}/></> :
              <>Follow {roomSteps[active+1].author} <ArrowRight size={19}/></>}
          </button>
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
        <span className="vx-scene-tag">ROOM INVITE</span>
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
            <small>On the board</small>
          </div>
          <span className="vx-scene-state">LIVE</span>
        </div>
        <div className="vx-scene-peer">
          <span className="vx-scene-av is-ink">L</span>
          <div>
            <strong>Lee</strong>
            <small>Editing code</small>
          </div>
          <span className="vx-scene-state">LIVE</span>
        </div>
        <div className="vx-scene-peer">
          <span className="vx-scene-av is-lemon">Y</span>
          <div>
            <strong>You</strong>
            <small>Room host</small>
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
        <span>3 people on the call</span>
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
        <span className="vx-scene-tag">SAVED ROOM</span>
        <span className="vx-scene-code">K7M2Q9</span>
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
          <small>Last edit by Lee</small>
        </div>
      </div>
      <div className="vx-scene-thread-preview">
        <MessageSquare size={14} />
        <span>&ldquo;Lee, can you check the wireframe before Tuesday?&rdquo;</span>
        <RotateCcw size={13} className="vx-snap-resume-icon" />
      </div>
    </div>
  );
}

const steps = [
  {
    title: "Invite the team",
    art: inviteArt,
    Scene: StepSceneInvite,
    text: "Create a room and send your teammates the invite link. Everyone opens the same board.",
    example: "Mina and Lee join your room as editors.",
    tab: "board",
    action: "Explore the board",
  },
  {
    title: "Work side by side",
    art: voiceArt,
    Scene: StepSceneSplit,
    text: "Sketch a screen while a teammate writes the code beside it. Talk through the changes on the room call.",
    example: "Mina sketches the wireframe while Lee edits the code on the same call.",
    tab: "wireframe",
    action: "Explore the wireframe",
  },
  {
    title: "Pick it back up",
    art: saveArt,
    Scene: StepSceneResume,
    text: "Open the room again from your dashboard. Check the chat for decisions, then carry on with the saved board and code.",
    example: "The board, file and chat note from the last session are ready for review.",
    tab: "code",
    action: "Explore the editor",
  },
];

function GuidePrint({ item, index, onSelect }) {
  const [flipped, setFlipped] = useState(false);
  const Scene = item.Scene;
  const titleId = "guide-title-" + item.tab;
  return (
    <article className="field-entry" id={"guide-" + item.tab} aria-labelledby={titleId}>
      <span className="field-number" aria-hidden="true">0{index + 1}</span>
      <div className="field-note">
        <h3 id={titleId}>{item.title}</h3>
        <p>{item.text}</p>
        <button className="field-demo" type="button" onClick={() => onSelect(item.tab)}>
          {item.action} <ArrowUpRight size={19} aria-hidden="true" />
        </button>
      </div>
      <button type="button" className="field-print" aria-label={item.title}
        aria-pressed={flipped} aria-description={flipped ? item.example + " Show sketch." : "Show example."}
        onClick={() => setFlipped(value => !value)}>
        <span className="field-sheet">
          <span className="field-front print-frame">
            <img src={item.art} alt="" loading="lazy" />
          </span>
          <span className="field-back print-frame"><Scene /></span>
        </span>
        <span className="field-turn">
          <RotateCcw size={16} aria-hidden="true" /> {flipped ? "See sketch" : "See example"}
        </span>
      </button>
    </article>
  );
}

export function SessionNotebook({ onSelect }) {
  function moveBetweenPrints(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const offset = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!offset || !event.target.matches(".field-print")) return;
    const prints = Array.from(event.currentTarget.querySelectorAll(".field-print"));
    event.preventDefault();
    prints[(prints.indexOf(event.target) + offset + prints.length) % prints.length].focus();
  }

  return (
    <section className="vx-notebook field-guide" id="how-it-works" aria-labelledby="vx-guide-title">
      <div className="vx-wrap">
        <div className="field-title">
          <h2 id="vx-guide-title">How it <em>works.</em></h2>
          <nav aria-label="Jump to a session step">
            {steps.map((item, i) => (
              <a key={item.tab} href={"#guide-" + item.tab} aria-label={item.title}>0{i + 1}</a>
            ))}
          </nav>
        </div>
        <div className="field-pages" role="group" aria-label="Session guide steps" onKeyDown={moveBetweenPrints}>
          <GuideTrail />
          {steps.map((item, index) => (
            <GuidePrint key={item.tab} item={item} index={index} onSelect={onSelect} />
          ))}
        </div>
      </div>
    </section>
  );
}
