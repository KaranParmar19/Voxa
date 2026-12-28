import { useState } from "react";
import {
  ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Layers, Layers2,
  MousePointer2, Plus,
} from "lucide-react";
import cursor from "../assets/studio/cursor.webp";
import invite from "../assets/studio/invite.webp";
import voice from "../assets/studio/voice.webp";
import save from "../assets/studio/save.webp";

const ink = "#0A0A0C";
const paper = "#FAF4EC";
const panelDark = "#121217";
const bone = "#F4EFE6";
const ash = "#8E8A82";
const red = "#F23B13";

const layerSpecs = [
  {
    id: "board",
    code: "01",
    engine: "FABRIC.JS v7",
    material: "Warm paper canvas",
    name: "Shared whiteboard",
    detail: "Sketch with a pen, drop in a wireframe, and follow your teammates’ cursors.",
    metrics: ["60fps vector ink", "Live peer cursors"],
  },
  {
    id: "code",
    code: "02",
    engine: "MONACO + YJS",
    material: "CRDT code glass",
    name: "Shared editor",
    detail: "Edit the same file in Monaco. Yjs merges your changes as you type.",
    metrics: ["Conflict-free CRDT", "Binary room relay"],
  },
  {
    id: "voice",
    code: "03",
    engine: "WEBRTC MESH",
    material: "Direct audio bus",
    name: "Voice chat",
    detail: "Talk while you draw over a direct WebRTC audio connection.",
    metrics: ["Peer-to-peer audio", "Zero installs"],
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
  onSelect,
  children,
}) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`Inspect ${label}`}
      aria-pressed={active}
      className={`cutaway-plate plate-${surface}${active ? " is-active" : ""}${dimmed ? " is-dimmed" : ""}`}
      onClick={() => onSelect?.(surface)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect?.(surface);
        }
      }}
      style={{
        cursor: "pointer",
        transform: `translateY(${yOffset}px)`,
      }}
    >
      <g
        transform="matrix(.94 .35 -.71 .49 226 26)"
        strokeLinejoin="round"
      >
        {/* Milled hardware thickness extrusion */}
        <path d="M10 250H520V264H10Z" fill={edgeFill} />
        <path d="M520 6L530 16V254L520 264Z" fill={edgeFill} />
        {/* Main plane surface */}
        <rect
          x="6"
          y="5"
          width="514"
          height="248"
          rx="10"
          fill={fill}
          stroke={active ? red : strokeDefault}
          strokeWidth={active ? "3" : "1.6"}
        />
        <g stroke="none">{children}</g>
        {/* Corner registration rivets */}
        {[22, 504].flatMap((x) =>
          [20, 239].map((y) => (
            <circle
              key={`${x}-${y}`}
              cx={x}
              cy={y}
              r="3.2"
              fill={active ? red : fiducialColor}
            />
          ))
        )}
      </g>
    </g>
  );
}

function Cutaway({ spread, stacked, activeLayer, onSelectLayer }) {
  const s = spread / 100;
  const boardY = Math.round(92 * (1 - s) - (activeLayer === "board" ? 12 : 0));
  const codeY = Math.round(124 - (activeLayer === "code" ? 10 : 0));
  const voiceY = Math.round(
    156 * (1 - s) + 252 * s - (activeLayer === "voice" ? 10 : 0)
  );

  return (
    <svg
      viewBox="0 0 776 640"
      className="cutaway"
      data-stacked={stacked}
      role="img"
      aria-label={`${stacked ? "Stacked" : "Exploded"} drawing of the whiteboard, shared code editor, and voice channel`}
    >
      <defs>
        <pattern
          id="vx-paper-dots"
          patternUnits="userSpaceOnUse"
          width="16"
          height="16"
        >
          <circle cx="2" cy="2" r="1" fill="rgba(10,10,12,0.16)" />
        </pattern>
      </defs>

      {/* Vertical fiber-optic sync conduits linking all 3 layers */}
      <g
        className="cutaway-guides"
        fill="none"
        style={{ opacity: Math.max(0, (s - 0.12) / 0.88) }}
      >
        <path
          d="M235 44V348 M688 216V522 M70 158V464 M527 332V606"
          stroke="rgba(244,239,230,0.22)"
          strokeWidth="1.2"
          strokeDasharray="4 6"
        />
        {/* Animated vertical data-sync pulses */}
        <circle className="sync-packet p1" cx="235" cy="90" r="3.6" fill={red} />
        <circle className="sync-packet p2" cx="688" cy="280" r="3.4" fill={paper} />
        <circle className="sync-packet p3" cx="527" cy="400" r="3.6" fill={red} />
      </g>

      {/* PLANE 03: VERMILION WEBRTC VOICE HARDWARE */}
      <DrawingPlate
        surface="voice"
        label="Voice chat layer"
        fill={red}
        edgeFill="#8F1D06"
        strokeDefault="rgba(250,244,236,0.35)"
        fiducialColor="rgba(250,244,236,0.65)"
        yOffset={voiceY}
        active={activeLayer === "voice"}
        dimmed={activeLayer !== "voice"}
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
                stroke={isHot ? red : paper}
                strokeWidth="4.2"
                style={{ "--bar-delay": `${((i * 73) % 900) / -1000}s` }}
              />
            );
          })}
        </g>
        <text x="30" y="226" fill={ink} className="plate-type">
          03 · WEBRTC VOICE MESH
        </text>
        <text
          x="496"
          y="226"
          textAnchor="end"
          fill={paper}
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
        fill={panelDark}
        edgeFill="#040406"
        strokeDefault="rgba(244,239,230,0.22)"
        fiducialColor="rgba(244,239,230,0.34)"
        yOffset={codeY}
        active={activeLayer === "code"}
        dimmed={activeLayer !== "code"}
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
        {/* Active collaborative edit highlight */}
        <rect x="26" y="76" width="472" height="28" fill="rgba(242,59,19,0.14)" />
        <g fontFamily="var(--font-mono)" fontSize="14.5">
          <text x="42" y="62" fill={ash}>01</text>
          <text x="74" y="62" fill={red} fontWeight="700">
            export function <tspan fill={bone}>joinRoom(id)</tspan> {"{"}
          </text>
          <text x="42" y="95" fill={ash}>02</text>
          <text x="92" y="95" fill={bone}>
            const doc = yjs.connect(id);
          </text>
          <text x="42" y="128" fill={ash}>03</text>
          <text x="92" y="128" fill="#FF896B">
            return doc.bindMonaco();
          </text>
          <text x="42" y="160" fill={ash}>04</text>
          <text x="74" y="160" fill={bone}>{"}"}</text>
        </g>
        <rect className="plate-code-caret" x="346" y="79" width="3" height="22" fill={red} />
        <text x="30" y="226" fill={bone} className="plate-type">
          02 · YJS CODE BUFFER
        </text>
        <text
          x="496"
          y="226"
          textAnchor="end"
          fill={ash}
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
        fill={paper}
        edgeFill="#B8AFA3"
        strokeDefault="rgba(10,10,12,0.42)"
        fiducialColor="rgba(10,10,12,0.35)"
        yOffset={boardY}
        active={activeLayer === "board"}
        dimmed={activeLayer !== "board"}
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
        {/* Animated architecture routing lines */}
        <g fill="none" stroke={ink} strokeWidth="2.2">
          <path className="plate-flow-line" d="M156 108H216V78H276" strokeDasharray="6 4" />
          <path className="plate-flow-line" d="M216 108V148H318" strokeDasharray="6 4" />
          <path d="M270 72L278 78L270 84" stroke={red} strokeWidth="2.6" />
          <path d="M312 142L320 148L312 154" stroke={red} strokeWidth="2.6" />
        </g>
        {/* Node 1: Client */}
        <rect
          x="44"
          y="80"
          width="112"
          height="56"
          rx="6"
          fill="#FFFFFF"
          stroke={ink}
          strokeWidth="2.2"
        />
        <text
          x="100"
          y="114"
          textAnchor="middle"
          fill={ink}
          fontFamily="var(--font-mono)"
          fontSize="15"
          fontWeight="700"
        >
          CLIENT
        </text>
        {/* Node 2: Sync */}
        <rect
          x="280"
          y="52"
          width="124"
          height="52"
          rx="6"
          fill={ink}
        />
        <text
          x="342"
          y="83"
          textAnchor="middle"
          fill={paper}
          fontFamily="var(--font-mono)"
          fontSize="13.5"
          fontWeight="700"
        >
          SYNC ENGINE
        </text>
        {/* Node 3: Room */}
        <rect
          x="324"
          y="122"
          width="136"
          height="54"
          rx="6"
          fill={red}
        />
        <text
          x="392"
          y="155"
          textAnchor="middle"
          fill={paper}
          fontFamily="var(--font-mono)"
          fontSize="13.5"
          fontWeight="700"
        >
          SHARED ROOM
        </text>
        {/* Selection handles on Client node */}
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
            fill={red}
            stroke={paper}
            strokeWidth="1.2"
          />
        ))}
        {/* Live moving collaborator pointer */}
        <g className="plate-mina-cursor">
          <path d="m146 132 7 22 4-9 9-2z" fill={red} stroke={ink} strokeWidth="1.2" />
          <rect x="160" y="148" width="56" height="22" rx="4" fill={ink} />
          <text
            x="188"
            y="163"
            textAnchor="middle"
            fill={paper}
            fontFamily="var(--font-mono)"
            fontSize="11.5"
            fontWeight="700"
          >
            MINA
          </text>
        </g>
        <text x="30" y="226" fill={ink} className="plate-type">
          01 · SHARED WHITEBOARD
        </text>
        <text
          x="496"
          y="226"
          textAnchor="end"
          fill={red}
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
      <svg className="tool-specimen is-board" viewBox="0 0 84 44" fill="none" aria-hidden="true">
        <path
          className="spec-stroke-ghost"
          d="M6 34C18 10 30 34 44 18C52 9 61 12 68 20"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          className="spec-stroke"
          d="M6 34C18 10 30 34 44 18C52 9 61 12 68 20"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle className="spec-node" cx="6" cy="34" r="3" fill="currentColor" />
        <circle className="spec-accent" cx="44" cy="18" r="3.2" />
        <path className="spec-cursor" d="M68 18L73 33L76 26.5L82 24.5L68 18Z" />
      </svg>
    );
  }
  if (id === "wireframe") {
    return (
      <svg className="tool-specimen is-wireframe" viewBox="0 0 84 44" fill="none" aria-hidden="true">
        <rect x="4" y="6" width="44" height="32" rx="3" stroke="currentColor" strokeWidth="1.8" />
        <line x1="4" y1="15" x2="48" y2="15" stroke="currentColor" strokeWidth="1.4" opacity="0.55" />
        <rect className="spec-accent-box" x="10" y="20" width="18" height="12" rx="2" />
        <line className="spec-guide" x1="53" y1="4" x2="53" y2="40" strokeDasharray="3 3" strokeWidth="1.4" />
        <rect className="spec-snap" x="58" y="10" width="22" height="24" rx="3" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (id === "code") {
    return (
      <svg className="tool-specimen is-code" viewBox="0 0 84 44" fill="none" aria-hidden="true">
        <path d="M16 14L6 22L16 30" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M68 14L78 22L68 30" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <line className="spec-code-1" x1="25" y1="15" x2="52" y2="15" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <line className="spec-code-2" x1="25" y1="22" x2="44" y2="22" strokeWidth="2.4" strokeLinecap="round" />
        <line className="spec-code-3" x1="25" y1="29" x2="58" y2="29" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
        <rect className="spec-caret" x="48" y="17.5" width="2.6" height="9" rx="1" />
      </svg>
    );
  }
  return (
    <svg className="tool-specimen is-chat" viewBox="0 0 84 44" fill="none" aria-hidden="true">
      {[
        { x: 12, h: 12, d: "0s", dur: "1.05s" },
        { x: 22, h: 24, d: "-0.32s", dur: "0.88s" },
        { x: 32, h: 34, d: "-0.14s", dur: "1.18s" },
        { x: 42, h: 20, d: "-0.48s", dur: "0.94s" },
        { x: 52, h: 30, d: "-0.22s", dur: "1.12s" },
        { x: 62, h: 16, d: "-0.4s", dur: "0.86s" },
      ].map((bar, idx) => (
        <rect
          key={bar.x}
          className={`spec-wave${idx === 2 || idx === 4 ? " is-hot" : ""}`}
          x={bar.x}
          y={22 - bar.h / 2}
          width="4.5"
          height={bar.h}
          rx="2.25"
          style={{ "--wave-delay": bar.d, "--wave-dur": bar.dur }}
        />
      ))}
      <circle className="spec-live-ring" cx="75" cy="11" r="3.5" />
      <circle className="spec-live-dot" cx="75" cy="11" r="3.5" />
    </svg>
  );
}

export function RoomAnatomy({ children }) {
  return (
    <section className="vx-atlas" id="about" aria-labelledby="vx-about-title">
      <div className="vx-wrap poster-spread" id="why-voxa">
        <div className="poster-copy" data-reveal="">
          <h2 id="vx-about-title">
            One room.<br />Many <span>hands<span className="ink-stop">.</span>
              <svg aria-hidden="true" viewBox="0 0 340 36" preserveAspectRatio="none">
                <path d="M3 29Q134 0 332 9Q164 10 77 29Q208 12 310 19" />
              </svg>
            </span>
          </h2>
          <p>Sketch a flow while a teammate writes the code. Talk through the tricky parts without leaving the board.</p>
          <a className="poster-action" href="#the-room">
            Try the workbench <ArrowDownRight aria-hidden="true" />
          </a>
        </div>
        <div className="poster-print" data-reveal="" aria-hidden="true">
          <img src={cursor} alt="" width="1122" height="1402" />
          <span className="print-pointer mina"><MousePointer2 />Mina</span>
          <span className="print-pointer lee"><MousePointer2 />Lee</span>
        </div>
      </div>
      {children}
    </section>
  );
}

export function RoomLayers() {
  const [spread, setSpread] = useState(100);
  const [activeLayer, setActiveLayer] = useState("board");
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const stacked = spread < 20;
  const activeSpec =
    layerSpecs.find((item) => item.id === activeLayer) || layerSpecs[0];

  const handleStageMove = (e) => {
    if (e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    setTilt({ x: +(ny * -9).toFixed(2), y: +(nx * 11).toFixed(2) });
  };

  return (
    <details className="room-layers">
      <summary className="xray-trigger">
        <span className="xray-trigger-lead">
          <Layers aria-hidden="true" />
          <span className="xray-trigger-title">Inside the room</span>
          <em className="xray-trigger-script" aria-hidden="true">
            under the hood
          </em>
        </span>
        <span className="xray-trigger-meta" aria-hidden="true">
          <span>FABRIC</span>
          <span>YJS</span>
          <span>WEBRTC</span>
        </span>
        <span className="xray-trigger-orb" aria-hidden="true">
          <Plus size={20} strokeWidth={2.4} />
        </span>
      </summary>

      <div className="xray-vault">
        <div className="xray-vault-head">
          <span className="xray-folio">
            <span className="xray-live-dot" aria-hidden="true" />
            FIG. 03 // LIVE ROOM ARCHITECTURE
          </span>
          <span className="xray-active-tag">
            LAYER {activeSpec.code} · {activeSpec.engine}
          </span>
        </div>

        <div className="layer-spread xray-grid">
          <div
            className="atlas-layer-list xray-deck"
            role="group"
            aria-label="Inspect room layers"
          >
            {layerSpecs.map(({ id, code, engine, name, detail, metrics }) => {
              const isActive = activeLayer === id;
              return (
                <button
                  type="button"
                  key={id}
                  className="xray-card"
                  aria-pressed={isActive}
                  onClick={() => setActiveLayer(id)}
                >
                  <span className="xray-card-top">
                    <span className="xray-card-code">{code}</span>
                    <span className="xray-card-engine">{engine}</span>
                  </span>
                  <strong className="xray-card-title">{name}</strong>
                  <span className="xray-card-detail">{detail}</span>
                  <span className="xray-card-metrics" aria-hidden={!isActive}>
                    {metrics.map((metric) => (
                      <span key={metric}>{metric}</span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className="atlas-model xray-stage"
            onPointerMove={handleStageMove}
            onPointerLeave={() => setTilt({ x: 0, y: 0 })}
          >
            <span className="xray-corner tl" aria-hidden="true">+</span>
            <span className="xray-corner tr" aria-hidden="true">+</span>
            <span className="xray-corner bl" aria-hidden="true">+</span>
            <span className="xray-corner br" aria-hidden="true">+</span>

            <div
              className="xray-rig"
              style={{
                transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
              }}
            >
              <Cutaway
                spread={spread}
                stacked={stacked}
                activeLayer={activeLayer}
                onSelectLayer={setActiveLayer}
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
          </div>
        </div>
      </div>
    </details>
  );
}

const steps = [
  {
    title: "Invite the team",
    photo: invite,
    text: "Create a room and send the link. Everyone opens the same board, editor, and conversation.",
    tab: "board",
    action: "Explore the board",
  },
  {
    title: "Work side by side",
    photo: voice,
    text: "Draw the next screen together. Talk through the layout while a teammate starts building it.",
    tab: "wireframe",
    action: "Explore the wireframe",
  },
  {
    title: "Pick it back up",
    photo: save,
    text: "Come back to the same room for the sketches, code, and messages you left there.",
    tab: "code",
    action: "Explore the editor",
  },
];

export function SessionNotebook({ onSelect }) {
  const [step, setStep] = useState(0);
  const selected = steps[step];
  const handleKeyStep = (event) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setStep((prev) => (prev + 1) % steps.length);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setStep((prev) => (prev + steps.length - 1) % steps.length);
    }
  };
  return (
    <section className="vx-notebook" id="how-it-works" aria-labelledby="vx-guide-title">
      <div className="vx-wrap">
        <div className="guide-heading">
          <h2 id="vx-guide-title">How it <em>works.</em></h2>
          <div className="guide-controls">
            <button type="button" aria-label="Previous step"
              onClick={() => setStep((step + steps.length - 1) % steps.length)}>
              <ArrowLeft aria-hidden="true" />
            </button>
            <button type="button" aria-label="Next step"
              onClick={() => setStep((step + 1) % steps.length)}>
              <ArrowRight aria-hidden="true" />
            </button>
          </div>
        </div>
        <div
          className="contact-sheet"
          data-reveal=""
          role="group"
          aria-label="Session guide steps"
          onKeyDown={handleKeyStep}
        >
          {steps.map(({ title, photo }, i) => (
            <button type="button" key={title} aria-label={title} aria-pressed={step === i}
              aria-controls="notebook-page" onClick={() => setStep(i)}>
              <img src={photo} loading="lazy" width="1600" height="900" alt="" />
              <span>0{i + 1}</span>
            </button>
          ))}
        </div>
        <div id="notebook-page" aria-live="polite">
          <div className="notebook-caption" key={step}>
            <h3>{selected.title}</h3>
            <p>{selected.text}</p>
            <button type="button" onClick={() => onSelect(selected.tab)}>
              {selected.action} <ArrowUpRight size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
