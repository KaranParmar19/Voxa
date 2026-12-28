import React, { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./home-posters.css";
import footerPilot from "../assets/studio/pilot.webp";
import { RoomAnatomy, RoomLayers, SessionNotebook, ToolSpecimen } from "../components/RoomFieldGuide";
import SlideNavigation from "../components/SlideNavigation";
import RunnerPortal from "../components/RunnerPortal";
import GradientReveal from "../components/GradientReveal";
import WaveFrame from "../components/WaveFrame";
import Logo from "../components/Logo";
import { useSmoothScroll } from "../context/SmoothScrollContext";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  AudioLines,
  Check,
  Copy,
  Layout,
  MessageSquare,
  Mic,
  MicOff,
  MousePointer2,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Undo2,
  Workflow,
} from "lucide-react";

const roomTabs = [
  { id: "board", label: "Whiteboard" },
  { id: "wireframe", label: "Wireframes" },
  { id: "code", label: "Code editor" },
  { id: "chat", label: "Room chat" },
];

const noteSurfaceCycle = [
  { key: "yellow", state: "Surface: Lemon" },
  { key: "vermilion", state: "Surface: Vermilion" },
  { key: "bone", state: "Surface: Bone" },
];

const INK_COLORS = [
  { id: "ink", label: "Ink Black", hex: "#0A0A0C" },
  { id: "vermilion", label: "Vermilion", hex: "#F23B13" },
  { id: "cobalt", label: "Cobalt Blue", hex: "#3447DB" },
];

const BRUSH_WIDTHS = [
  { id: "fine", label: "Fine", size: 2.5 },
  { id: "bold", label: "Bold", size: 5.5 },
];

const WIREFRAME_STATUS_CYCLE = ["Draft", "In Progress", "Verified", "Locked"];

const WIREFRAME_PRESETS = [
  {
    id: "studio",
    label: "Split Studio",
    grid: "12-col · 56px bar",
    blocks: [
      {
        id: "header",
        label: "Header",
        height: 34,
        title: "Room header",
        spec: "56px height · Room identity + active peer avatars + invite action",
        status: "Locked",
      },
      {
        id: "content",
        label: "Canvas",
        height: 78,
        title: "Canvas",
        spec: "Draw on the board with the code editor alongside it.",
        status: "In Progress",
      },
      {
        id: "nav",
        label: "Tool Dock",
        height: 32,
        title: "Tool dock",
        spec: "48px pill · Select, Pen, Wireframe Stencil, Flowchart, Comment Pin",
        status: "Verified",
      },
    ],
  },
  {
    id: "focus",
    label: "Focus Board",
    grid: "Full-bleed · 0 chrome",
    blocks: [
      {
        id: "header",
        label: "Compact Bar",
        height: 28,
        title: "Compact bar",
        spec: "40px minimal rail · Room code pill and quick mute button",
        status: "Verified",
      },
      {
        id: "content",
        label: "Infinite Canvas",
        height: 112,
        title: "Infinite canvas",
        spec: "Full-viewport Fabric.js board with floating zoom HUD and grid toggle",
        status: "In Progress",
      },
    ],
  },
  {
    id: "pair",
    label: "Pair Code",
    grid: "50/50 Split · Yjs live",
    blocks: [
      {
        id: "header",
        label: "Session Bar",
        height: 30,
        title: "Session bar",
        spec: "48px top bar · Branch selector, peer cursors, and split-pane lock",
        status: "Locked",
      },
      {
        id: "content",
        label: "Board + Code",
        height: 76,
        title: "Split canvas & Monaco",
        spec: "Draggable 50/50 split combining whiteboard diagrams with live Yjs Monaco buffer",
        status: "In Progress",
      },
      {
        id: "voice",
        label: "Voice Strip",
        height: 30,
        title: "WebRTC voice strip",
        spec: "36px audio footer · Direct peer mesh with speaking rings and instant mute",
        status: "Verified",
      },
    ],
  },
];

const EXTRA_WIRE_BLOCKS = [
  {
    id: "voice-bar",
    label: "Voice Bar",
    height: 30,
    title: "Voice channel strip",
    spec: "38px dock · Active speakers, live level meter, and 1-click mute toggle",
    status: "In Progress",
  },
  {
    id: "inspector",
    label: "Spec Drawer",
    height: 34,
    title: "Live inspector drawer",
    spec: "260px side sheet · Token spacing, layer order, and cursor presence",
    status: "Draft",
  },
];

const INITIAL_CODE_FILES = {
  "architecture.ts": {
    lang: "TypeScript",
    content: [
      "// Synchronize Fabric.js canvas objects with Yjs room state",
      "export async function bindRoomSession(room) {",
      "  const state = await room.connectMesh({ audio: true, crdt: true });",
      "",
      "  // Broadcast cursor and stroke deltas",
      '  console.log("Mesh ready:", state.peers.length, "peers");',
      "  return state.subscribeCanvas();",
      "}",
    ].join("\n"),
  },
  "socketRelay.ts": {
    lang: "TypeScript",
    content: [
      "// Binary Yjs update relay over Socket.IO room channel",
      "export function syncRoomState(doc, update) {",
      "  Y.applyUpdate(doc, new Uint8Array(update));",
      '  socket.to(roomId).emit("yjs-update", update);',
      '  return doc.getText("monaco");',
      "}",
    ].join("\n"),
  },
  "roomPolicy.js": {
    lang: "JavaScript",
    content: [
      "// Dry-run room latency and peer verification check",
      'export function verifyRoomHealth(peers = ["Mina", "Lee", "You"]) {',
      "  const latencyMs = 12;",
      '  console.log("Peers online:", peers.join(", "));',
      "  return { ok: latencyMs < 40, peers: peers.length, latencyMs };",
      "}",
    ].join("\n"),
  },
};

const CODE_FILE_NAMES = Object.keys(INITIAL_CODE_FILES);

const CHAT_QUICK_REPLIES = [
  "Drop the voice strip beside code?",
  "Looks clean on 390px mobile",
  "Ship this layout",
];

function formatNowTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function getTeammateReply(text) {
  const lower = text.toLowerCase();
  if (/voice|mic|audio|sound|call/.test(lower)) {
    return {
      author: "Mina",
      avatar: "M",
      text: "Good call. WebRTC audio is pinned right under the canvas so nobody hunts for mute.",
    };
  }
  if (/code|editor|ts|js|sync|yjs|crdt|bug/.test(lower)) {
    return {
      author: "Lee",
      avatar: "L",
      text: "Just tested Yjs updates across 3 tabs. Zero merge conflicts on socketRelay.ts.",
    };
  }
  if (/mobile|390|responsive|layout|wireframe|grid/.test(lower)) {
    return {
      author: "Mina",
      avatar: "M",
      text: "Verified at 390px too. Every block stacks cleanly with zero horizontal scroll.",
    };
  }
  if (/ship|launch|ready|done|looks good|nice|great/.test(lower)) {
    return {
      author: "Lee",
      avatar: "L",
      text: "Locked in on my end. Ready to open the live room whenever you are.",
    };
  }
  return {
    author: "Mina",
    avatar: "M",
    text: "Got it! Updating the board node now so the whole room stays in sync.",
  };
}

function analyzeAndDryRunCode(filename, source) {
  const trimmed = source.trim();
  if (!trimmed) {
    return {
      ok: false,
      summary: `${filename} is empty. Add a function to run a dry check.`,
      detail: "0 lines · 0B delta",
    };
  }

  // Strip comments and string literals before checking delimiter balance
  const stripped = source
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g, '""');

  const pairs = { "(": ")", "{": "}", "[": "]" };
  const closers = new Set([")", "}", "]"]);
  const stack = [];
  for (const ch of stripped) {
    if (pairs[ch]) {
      stack.push(pairs[ch]);
    } else if (closers.has(ch)) {
      const expected = stack.pop();
      if (expected !== ch) {
        return {
          ok: false,
          summary: `Syntax check failed in ${filename}: unexpected "${ch}"`,
          detail: "Fix delimiter balance before syncing to peers",
        };
      }
    }
  }
  if (stack.length > 0) {
    return {
      ok: false,
      summary: `Syntax check failed in ${filename}: missing closing "${stack[stack.length - 1]}"`,
      detail: "Fix delimiter balance before syncing to peers",
    };
  }

  const lines = source.split("\n").length;
  const bytes = source.length;
  const fnMatches = [...source.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]);
  const logMatches = [...source.matchAll(/console\.log\(([^)\n]+)\)/g)].map((m) =>
    m[1].replace(/["'`]/g, "").trim()
  );

  const symbolText = fnMatches.length
    ? `${fnMatches.join(", ")}()`
    : `${lines} lines checked`;
  const logPreview = logMatches.length ? ` · log: ${logMatches[0]}` : "";

  return {
    ok: true,
    summary: `Synced Y.Doc across 3 peers · 0 merge conflicts`,
    detail: `${filename} · ${symbolText} · ${bytes}B delta · 12ms relay${logPreview}`,
  };
}

// The two edges frame the dark workbench without covering interactive content.
function WorkbenchEdge({ side }) {
  return (
    <div className="vx-curtain" aria-hidden="true">
      <GradientReveal
        look="custom"
        behind={side === "top" ? "#FAF4EC" : "transparent"}
        colors={{
          curtain: "#0A0A0C",
          stops: "3",
          glow: "#811D0B",
          glow2: "#F23B13",
          glow3: "#FFE600",
        }}
        grain={13}
        play={{ trigger: "fixed" }}
        edge={{ side, shape: "wave", rest: 55, width: 116, curve: 108, softness: 84 }}
        life={{ breathe: 28, speed: 0.65, follow: 85 }}
      />
    </div>
  );
}

// Keep the preview ink in board coordinates so it survives resizing and tab changes.
function SketchLayer({ enabled, strokes, activeColor, activeWidth, onFinish }) {
  const drawing = useRef(null);
  const line = useRef(null);

  function addPoint(event) {
    if (drawing.current !== event.pointerId || !line.current) return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const x = Math.round(((event.clientX - left) / Math.max(1, width)) * 1000);
    const y = Math.round(((event.clientY - top) / Math.max(1, height)) * 500);
    const points = line.current.getAttribute("points") || "";
    line.current.setAttribute("points", points ? `${points} ${x},${y}` : `${x},${y}`);
  }

  function finishStroke(event) {
    if (drawing.current !== event.pointerId) return;
    drawing.current = null;
    try {
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore synthetic pointer capture release errors
    }
    if (!line.current) return;
    let points = (line.current.getAttribute("points") || "").trim();
    line.current.removeAttribute("points");
    if (points) {
      if (!points.includes(" ")) {
        const [px, py] = points.split(",").map(Number);
        points = `${px},${py} ${px + 2},${py + 1}`;
      }
      onFinish({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        points,
        color: activeColor,
        width: activeWidth,
      });
    }
  }

  return (
    <svg
      className="flow-ink"
      aria-hidden="true"
      data-enabled={enabled}
      viewBox="0 0 1000 500"
      preserveAspectRatio="none"
      onPointerDown={(event) => {
        if (!enabled || event.button !== 0 || drawing.current !== null) return;
        drawing.current = event.pointerId;
        try {
          event.currentTarget.setPointerCapture?.(event.pointerId);
        } catch {
          // Allow drawing even when synthetic pointer events do not support capture
        }
        addPoint(event);
      }}
      onPointerMove={addPoint}
      onPointerUp={finishStroke}
      onPointerCancel={finishStroke}
      onLostPointerCapture={finishStroke}
    >
      {strokes.map((stroke) => (
        <polyline
          key={stroke.id}
          points={stroke.points}
          stroke={stroke.color}
          strokeWidth={stroke.width}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <polyline
        ref={line}
        stroke={activeColor}
        strokeWidth={activeWidth}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function RoomPreview({ activeTab }) {
  // Whiteboard state
  const [pen, setPen] = useState(false);
  const [inkColor, setInkColor] = useState(INK_COLORS[2]);
  const [brushWidth, setBrushWidth] = useState(BRUSH_WIDTHS[0]);
  const [strokes, setStrokes] = useState([]);
  const [extraNoteVisible, setExtraNoteVisible] = useState(false);
  const [noteOneIdx, setNoteOneIdx] = useState(0);
  const [noteTwoIdx, setNoteTwoIdx] = useState(1);
  const [inspectedNode, setInspectedNode] = useState("client");
  const [nodeOffsets, setNodeOffsets] = useState({
    client: { x: 0, y: 0 },
    sync: { x: 0, y: 0 },
    audio: { x: 0, y: 0 },
  });
  const [draggingNodeId, setDraggingNodeId] = useState(null);
  const [boardNotice, setBoardNotice] = useState("");
  const dragStateRef = useRef(null);
  const suppressClickRef = useRef(false);

  // Wireframes state
  const [selectedStage, setSelectedStage] = useState("development");
  const [wirePresetId, setWirePresetId] = useState("studio");
  const [wireBlocks, setWireBlocks] = useState(() => WIREFRAME_PRESETS[0].blocks);
  const [selectedWirePart, setSelectedWirePart] = useState("content");
  const [draggedWireId, setDraggedWireId] = useState(null);
  const [resolvedComments, setResolvedComments] = useState({ aisha: false, sarah: true });

  // Code editor state
  const [activeFile, setActiveFile] = useState("architecture.ts");
  const [codeBuffers, setCodeBuffers] = useState(() => ({
    "architecture.ts": INITIAL_CODE_FILES["architecture.ts"].content,
    "socketRelay.ts": INITIAL_CODE_FILES["socketRelay.ts"].content,
    "roomPolicy.js": INITIAL_CODE_FILES["roomPolicy.js"].content,
  }));
  const [codeOutput, setCodeOutput] = useState(null);
  const [codeCopied, setCodeCopied] = useState(false);
  const codeTextareaRef = useRef(null);
  const codeGutterRef = useRef(null);

  // Chat state
  const threadRef = useRef(null);
  const chatTimersRef = useRef([]);
  const [chatInput, setChatInput] = useState("");
  const [typingPeer, setTypingPeer] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: 1,
      author: "Mina",
      avatar: "M",
      time: "10:42",
      text: "Can we add voice to the diagram?",
      isYou: false,
      acks: 1,
      ackedByYou: false,
    },
    {
      id: 2,
      author: "You",
      avatar: "J",
      time: "10:43",
      text: "Yes! Let's put it next to the sync engine.",
      isYou: true,
      acks: 2,
      ackedByYou: false,
    },
    {
      id: 3,
      author: "Lee",
      avatar: "L",
      time: "10:43",
      text: "I'll try it on the board.",
      isYou: false,
      acks: 3,
      ackedByYou: false,
    },
  ]);

  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [messages, typingPeer, activeTab]);

  useEffect(() => {
    const timers = chatTimersRef.current;
    return () => {
      timers.forEach(clearTimeout);
    };
  }, []);

  const handleRunCode = () => {
    const currentSource = codeBuffers[activeFile] ?? "";
    const result = analyzeAndDryRunCode(activeFile, currentSource);
    setCodeOutput({
      ...result,
      time: formatNowTime(),
    });
  };

  const handleCopyCode = async () => {
    const text = codeBuffers[activeFile] ?? "";
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback still confirms copy feedback in preview environments
    }
    setCodeCopied(true);
    const id = window.setTimeout(() => setCodeCopied(false), 1800);
    chatTimersRef.current.push(id);
  };

  const handleCodeKeyDown = (event) => {
    if (event.key === "Tab") {
      event.preventDefault();
      const target = event.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const value = codeBuffers[activeFile] ?? "";
      const next = `${value.slice(0, start)}  ${value.slice(end)}`;
      setCodeBuffers((prev) => ({ ...prev, [activeFile]: next }));
      requestAnimationFrame(() => {
        if (codeTextareaRef.current) {
          codeTextareaRef.current.selectionStart = start + 2;
          codeTextareaRef.current.selectionEnd = start + 2;
        }
      });
    }
  };

  const handleCodeScroll = (event) => {
    if (codeGutterRef.current) {
      codeGutterRef.current.scrollTop = event.currentTarget.scrollTop;
    }
  };

  const sendChatMessage = (rawText) => {
    const clean = rawText.trim();
    if (!clean) return;
    const timeStr = formatNowTime();
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        author: "You",
        avatar: "J",
        time: timeStr,
        text: clean,
        isYou: true,
        acks: 0,
        ackedByYou: false,
      },
    ]);
    setChatInput("");

    const reply = getTeammateReply(clean);
    setTypingPeer({ author: reply.author, avatar: reply.avatar });
    const timerId = window.setTimeout(() => {
      setTypingPeer(null);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          author: reply.author,
          avatar: reply.avatar,
          time: formatNowTime(),
          text: reply.text,
          isYou: false,
          acks: 1,
          ackedByYou: false,
        },
      ]);
    }, 700);
    chatTimersRef.current.push(timerId);
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    sendChatMessage(chatInput);
  };

  const toggleMessageAck = (msgId) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId) return m;
        const nextAcked = !m.ackedByYou;
        return {
          ...m,
          ackedByYou: nextAcked,
          acks: Math.max(0, m.acks + (nextAcked ? 1 : -1)),
        };
      })
    );
  };

  const handleSelectPreset = (preset) => {
    setWirePresetId(preset.id);
    setWireBlocks(preset.blocks);
    setSelectedWirePart(preset.blocks[1]?.id || preset.blocks[0].id);
  };

  const handleAddOrResetWireBlock = () => {
    const existingIds = new Set(wireBlocks.map((b) => b.id));
    const nextExtra = EXTRA_WIRE_BLOCKS.find((b) => !existingIds.has(b.id));
    if (nextExtra) {
      setWireBlocks((prev) => [...prev, nextExtra]);
      setSelectedWirePart(nextExtra.id);
    } else {
      const preset = WIREFRAME_PRESETS.find((p) => p.id === wirePresetId) || WIREFRAME_PRESETS[0];
      setWireBlocks(preset.blocks);
      setSelectedWirePart(preset.blocks[1]?.id || preset.blocks[0].id);
    }
  };

  const moveWireBlock = (blockId, direction) => {
    setWireBlocks((prev) => {
      const index = prev.findIndex((b) => b.id === blockId);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, moved);
      return copy;
    });
  };

  const reorderWireBlocks = (fromId, toId) => {
    if (!fromId || !toId || fromId === toId) return;
    setWireBlocks((prev) => {
      const fromIdx = prev.findIndex((b) => b.id === fromId);
      const toIdx = prev.findIndex((b) => b.id === toId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  };

  const cycleWireBlockStatus = (blockId) => {
    setWireBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== blockId) return b;
        const idx = WIREFRAME_STATUS_CYCLE.indexOf(b.status);
        const nextStatus = WIREFRAME_STATUS_CYCLE[(idx + 1) % WIREFRAME_STATUS_CYCLE.length];
        return { ...b, status: nextStatus };
      })
    );
  };

  const renderTabContent = () => {
    if (activeTab === "wireframe") {
      const pipelineStages = [
        {
          id: "start",
          label: "01 Brief",
          role: "Spec",
          detail: "System requirements and room topology locked",
        },
        {
          id: "planning",
          label: "02 Schema",
          role: "Data",
          detail: "MongoDB room & message collections indexed",
        },
        {
          id: "design",
          label: "03 Wireframe",
          role: "Interface",
          detail: "Responsive viewport stencils placed on canvas",
        },
        {
          id: "development",
          label: "04 Sync",
          role: "Active",
          detail: "Mina is connecting the shared editor.",
        },
        {
          id: "review",
          label: "05 Verify",
          role: "QA",
          detail: "Multi-cursor latency and audio mesh verified",
        },
      ];
      const activeStageObj =
        pipelineStages.find((s) => s.id === selectedStage) || pipelineStages[3];

      const activePreset =
        WIREFRAME_PRESETS.find((p) => p.id === wirePresetId) || WIREFRAME_PRESETS[0];
      const activeWireIndex = Math.max(
        0,
        wireBlocks.findIndex((b) => b.id === selectedWirePart)
      );
      const activeWireObj = wireBlocks[activeWireIndex] || wireBlocks[0];
      const canAddMoreBlocks = EXTRA_WIRE_BLOCKS.some(
        (extra) => !wireBlocks.some((b) => b.id === extra.id)
      );

      return (
        <div
          className="wireframe-workspace vx-wf"
          aria-label="Wireframes and sprint flow preview"
        >
          <div className="vx-wf-top">
            <span className="vx-wf-title">
              <Workflow size={13} color="#FFE600" aria-hidden="true" />
              Architecture Flow &amp; UI Stencil
            </span>

            <div className="vx-wf-presets" role="group" aria-label="Layout presets">
              {WIREFRAME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={wirePresetId === preset.id}
                  onClick={() => handleSelectPreset(preset)}
                  className={`vx-wf-preset-btn${wirePresetId === preset.id ? " is-active" : ""}`}
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleAddOrResetWireBlock}
                className="vx-wf-add-btn"
              >
                {canAddMoreBlocks ? (
                  <>
                    <Plus size={12} aria-hidden="true" /> Add block
                  </>
                ) : (
                  <>
                    <RotateCcw size={12} aria-hidden="true" /> Reset blocks
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="vx-wf-card">
            <div className="vx-wf-stages">
              {pipelineStages.map((stage, idx) => {
                const isSelected = selectedStage === stage.id;
                return (
                  <React.Fragment key={stage.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedStage(stage.id)}
                      className={`vx-wf-stage-btn${isSelected ? " is-active" : ""}`}
                    >
                      {stage.label}
                    </button>
                    {idx < pipelineStages.length - 1 && (
                      <ArrowRight
                        size={13}
                        className="vx-wf-sep"
                        aria-hidden="true"
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            <div className="vx-wf-detail">
              <span>
                <strong>{activeStageObj.label}</strong> · {activeStageObj.detail}
              </span>
              <span className="vx-wf-role">{activeStageObj.role}</span>
            </div>
          </div>

          <div className="vx-wf-grid">
            <div className="vx-wf-device" aria-label="Interactive wireframe layout preview">
              <div className="vx-wf-device-bar">
                <div className="vx-wf-notch" />
                <span className="vx-wf-grid-meta">{activePreset.grid}</span>
              </div>
              {wireBlocks.map((block, idx) => {
                const active = activeWireObj.id === block.id;
                return (
                  <button
                    key={block.id}
                    type="button"
                    draggable
                    onDragStart={() => setDraggedWireId(block.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      reorderWireBlocks(draggedWireId, block.id);
                      setDraggedWireId(null);
                    }}
                    onDragEnd={() => setDraggedWireId(null)}
                    onClick={() => setSelectedWirePart(block.id)}
                    className={`vx-wf-zone${active ? " is-active" : ""}${draggedWireId === block.id ? " is-dragging" : ""}`}
                    style={{ minHeight: `${block.height}px` }}
                    aria-pressed={active}
                  >
                    <span className="vx-wf-zone-slot">0{idx + 1}</span>
                    <span>{block.label}</span>
                    <span className="vx-wf-zone-px">{block.height}px</span>
                  </button>
                );
              })}
            </div>

            <div className="vx-wf-side">
              <div className="vx-wf-card" aria-live="polite">
                <div className="vx-wf-spec-head">
                  <strong>{activeWireObj.title}</strong>
                  <button
                    type="button"
                    onClick={() => cycleWireBlockStatus(activeWireObj.id)}
                    className="vx-wf-status-btn"
                    title="Click to cycle component status"
                  >
                    {activeWireObj.status}
                  </button>
                </div>
                <div className="vx-wf-spec-body">{activeWireObj.spec}</div>
                <div className="vx-wf-spec-foot">
                  <span className="vx-wf-slot-meta">
                    Slot 0{activeWireIndex + 1} of 0{wireBlocks.length} · {activeWireObj.height}px
                  </span>
                  <div className="vx-wf-order-btns" role="group" aria-label="Reorder wireframe block">
                    <button
                      type="button"
                      aria-label={`Move ${activeWireObj.label} up`}
                      disabled={activeWireIndex === 0}
                      onClick={() => moveWireBlock(activeWireObj.id, -1)}
                    >
                      <ArrowUp size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${activeWireObj.label} down`}
                      disabled={activeWireIndex === wireBlocks.length - 1}
                      onClick={() => moveWireBlock(activeWireObj.id, 1)}
                    >
                      <ArrowDown size={12} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="vx-wf-comments">
                <button
                  type="button"
                  onClick={() =>
                    setResolvedComments((prev) => ({ ...prev, aisha: !prev.aisha }))
                  }
                  className={`vx-wf-comment${resolvedComments.aisha ? " is-resolved" : ""}`}
                  aria-pressed={resolvedComments.aisha}
                >
                  <span className="vx-wf-av is-red">A</span>
                  <span>
                    <strong>Aisha:</strong> Keep the mic close to the board.
                  </span>
                  {resolvedComments.aisha ? (
                    <Check
                      size={13}
                      color="#FFE600"
                      className="vx-wf-meta-icon"
                      aria-hidden="true"
                    />
                  ) : (
                    <MessageSquare
                      size={13}
                      className="vx-wf-meta-icon"
                      aria-hidden="true"
                    />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setResolvedComments((prev) => ({ ...prev, sarah: !prev.sarah }))
                  }
                  className={`vx-wf-comment${resolvedComments.sarah ? " is-resolved" : ""}`}
                  aria-pressed={resolvedComments.sarah}
                >
                  <span className="vx-wf-av is-bone">S</span>
                  <span>
                    <strong>Sarah:</strong> Looks good on mobile too!
                  </span>
                  {resolvedComments.sarah ? (
                    <Check
                      size={13}
                      color="#FFE600"
                      className="vx-wf-meta-icon"
                      aria-hidden="true"
                    />
                  ) : (
                    <MessageSquare
                      size={13}
                      className="vx-wf-meta-icon"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (activeTab === "code") {
      const currentCode = codeBuffers[activeFile] ?? "";
      const fileMeta = INITIAL_CODE_FILES[activeFile];
      const lineCount = Math.max(1, currentCode.split("\n").length);
      const isDirty = currentCode !== fileMeta.content;

      return (
        <div
          className="code-workspace vx-code-ide"
          aria-label="Shared code editor preview"
        >
          <div className="code-filebar vx-code-bar">
            <div className="vx-code-tabs" role="tablist" aria-label="Code files">
              {CODE_FILE_NAMES.map((fileName) => {
                const isSelected = activeFile === fileName;
                const fileEdited =
                  codeBuffers[fileName] !== INITIAL_CODE_FILES[fileName].content;
                return (
                  <button
                    key={fileName}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      setActiveFile(fileName);
                      setCodeOutput(null);
                    }}
                    className={`code-file-tab vx-code-tab${isSelected ? " is-active" : ""}`}
                  >
                    <span className="code-file-dot" />
                    <span>{fileName}</span>
                    {fileEdited && <span className="vx-code-dirty" title="Edited" />}
                  </button>
                );
              })}
            </div>

            <div className="code-filebar-status vx-code-status">
              <span className="vx-code-pill is-sync">Yjs CRDT synced</span>
              {isDirty && (
                <button
                  type="button"
                  onClick={() => {
                    setCodeBuffers((prev) => ({
                      ...prev,
                      [activeFile]: fileMeta.content,
                    }));
                    setCodeOutput(null);
                  }}
                  className="vx-code-action-btn"
                  aria-label={`Reset ${activeFile}`}
                >
                  <RotateCcw size={11} aria-hidden="true" /> Reset
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyCode}
                className="vx-code-action-btn"
                aria-label="Copy code snippet"
              >
                {codeCopied ? (
                  <>
                    <Check size={11} aria-hidden="true" /> Copied
                  </>
                ) : (
                  <>
                    <Copy size={11} aria-hidden="true" /> Copy
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleRunCode}
                className="code-run-btn vx-run-btn"
              >
                <Play size={11} aria-hidden="true" /> Run sample
              </button>
            </div>
          </div>

          <div className="vx-code-surface">
            <div className="vx-code-gutter" ref={codeGutterRef} aria-hidden="true">
              {Array.from({ length: lineCount }, (_, idx) => (
                <span key={idx}>{String(idx + 1).padStart(2, "0")}</span>
              ))}
            </div>
            <textarea
              ref={codeTextareaRef}
              value={currentCode}
              onChange={(e) =>
                setCodeBuffers((prev) => ({
                  ...prev,
                  [activeFile]: e.target.value,
                }))
              }
              onKeyDown={handleCodeKeyDown}
              onScroll={handleCodeScroll}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              aria-label={`Edit ${activeFile}`}
              className="vx-code-textarea"
            />
          </div>

          <div className="vx-code-statusbar">
            <span>{fileMeta.lang} · UTF-8</span>
            <span>
              {lineCount} {lineCount === 1 ? "line" : "lines"} · {currentCode.length} chars
            </span>
            <span className="vx-code-live-peers">Liam &amp; Mina editing</span>
          </div>

          {codeOutput && (
            <div
              className={`code-output-drawer vx-code-output${codeOutput.ok ? "" : " is-error"}`}
              aria-live="polite"
            >
              <div className="vx-code-output-copy">
                <strong>
                  [{codeOutput.time}] {codeOutput.summary}
                </strong>
                <span>{codeOutput.detail}</span>
              </div>
              <button
                type="button"
                onClick={() => setCodeOutput(null)}
                className="vx-code-clear"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      );
    }

    if (activeTab === "chat") {
      return (
        <div
          className="bench-thread"
          aria-label="Team chat preview"
        >
          <div className="bench-messages" role="log" aria-label="Room conversation" ref={threadRef}>
            <div className="bench-date">
              <span /> Room thread <span />
            </div>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`chat-message${msg.isYou ? " chat-message-you" : ""}`}
              >
                <span className={`avatar ${msg.isYou ? "vx-av-red" : "vx-av-paper"}`}>
                  {msg.avatar}
                </span>
                <div className="chat-message-content">
                  <span className="chat-author">
                    {msg.author} <small>{msg.time}</small>
                  </span>
                  <div className="vx-chat-bubble-row">
                    <p>{msg.text}</p>
                    <button
                      type="button"
                      onClick={() => toggleMessageAck(msg.id)}
                      className={`chat-reaction vx-chat-react${msg.ackedByYou ? " is-acked" : ""}`}
                      aria-pressed={msg.ackedByYou}
                      aria-label={`Acknowledge ${msg.author}'s message (${msg.acks})`}
                      title="Toggle +1 acknowledgement"
                    >
                      +1{msg.acks > 0 ? ` · ${msg.acks}` : ""}
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {typingPeer && (
              <div className="vx-chat-typing" aria-live="polite">
                <span className="avatar vx-av-paper">{typingPeer.avatar}</span>
                <span className="vx-typing-pill">
                  {typingPeer.author} is typing
                  <i className="vx-typing-dots" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </i>
                </span>
              </div>
            )}
          </div>

          <div className="vx-chat-quick" role="group" aria-label="Quick replies">
            {CHAT_QUICK_REPLIES.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendChatMessage(chip)}
                className="vx-quick-chip"
              >
                {chip}
              </button>
            ))}
          </div>

          <form onSubmit={handleSendMessage} className="bench-compose">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Write a message..."
              className="bench-input"
              aria-label="Send a message to the preview room"
            />
            <button
              type="submit"
              className="bench-send"
              aria-label="Send message"
            >
              <ArrowUpRight aria-hidden="true" />
            </button>
          </form>
        </div>
      );
    }

    const nodes = [
      {
        id: "client",
        code: "NODE 01",
        title: "Client canvas",
        icon: <Layout size={18} aria-hidden="true" />,
        surface: noteSurfaceCycle[noteOneIdx],
        user: "Mina",
        detail: "Fabric.js draws the shapes and freehand strokes on the whiteboard.",
      },
      {
        id: "sync",
        code: "NODE 02",
        title: "Sync engine",
        icon: <Workflow size={18} aria-hidden="true" />,
        surface: noteSurfaceCycle[noteTwoIdx],
        user: "Lee",
        detail: "Yjs updates travel over Socket.IO so teammates can edit the same code.",
      },
    ];
    if (extraNoteVisible) {
      nodes.push({
        id: "audio",
        code: "NODE 03",
        title: "Voice channel",
        icon: <AudioLines size={18} aria-hidden="true" />,
        surface: noteSurfaceCycle[1],
        detail: "WebRTC connects the room's microphones directly between browsers.",
      });
    }
    const selected = nodes.find((node) => node.id === inspectedNode) || nodes[0];
    const hasMovedNodes = Object.values(nodeOffsets).some((o) => o.x !== 0 || o.y !== 0);

    const handleNodePointerDown = (event, id) => {
      if (pen || event.button !== 0) return;
      if (typeof window !== "undefined" && window.innerWidth <= 720) return;
      const orig = nodeOffsets[id] || { x: 0, y: 0 };
      dragStateRef.current = {
        id,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        origX: orig.x,
        origY: orig.y,
        moved: false,
      };
      try {
        event.currentTarget.setPointerCapture?.(event.pointerId);
      } catch {
        // Ignore synthetic pointer capture errors
      }
    };

    const handleNodePointerMove = (event, id) => {
      const drag = dragStateRef.current;
      if (!drag || drag.id !== id || drag.pointerId !== event.pointerId) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) > 4) {
        drag.moved = true;
        setDraggingNodeId(id);
      }
      if (!drag.moved) return;
      const nextX = Math.max(-88, Math.min(88, Math.round(drag.origX + dx)));
      const nextY = Math.max(-42, Math.min(42, Math.round(drag.origY + dy)));
      setNodeOffsets((prev) => ({ ...prev, [id]: { x: nextX, y: nextY } }));
    };

    const handleNodePointerEnd = (event, id, title) => {
      const drag = dragStateRef.current;
      if (!drag || drag.id !== id || drag.pointerId !== event.pointerId) return;
      dragStateRef.current = null;
      try {
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore synthetic pointer capture release errors
      }
      if (drag.moved) {
        suppressClickRef.current = true;
        setInspectedNode(id);
        setBoardNotice(`Moved ${title}`);
      }
      setDraggingNodeId(null);
    };

    return (
      <div className="flow-board" aria-label="Interactive whiteboard preview / Collaborative whiteboard preview">
        <div className="flow-toolbar">
          <div className="flow-pens">
            <button type="button" aria-pressed={!pen} onClick={() => setPen(false)}>
              <MousePointer2 size={15} aria-hidden="true" /> Select
            </button>
            <button type="button" aria-pressed={pen} onClick={() => setPen(true)}>
              <Pencil size={15} aria-hidden="true" /> Draw
            </button>

            <div className="flow-swatches" role="group" aria-label="Ink color">
              {INK_COLORS.map((swatch) => {
                const isSelected = inkColor.id === swatch.id;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    className={`flow-swatch${isSelected ? " is-selected" : ""}`}
                    aria-label={`${swatch.label} ink`}
                    aria-pressed={pen && isSelected}
                    title={`${swatch.label} ink`}
                    onClick={() => {
                      setInkColor(swatch);
                      setPen(true);
                      setBoardNotice(`${swatch.label} ink ready`);
                    }}
                  >
                    <span style={{ backgroundColor: swatch.hex }} aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            <div className="flow-widths" role="group" aria-label="Brush width">
              {BRUSH_WIDTHS.map((width) => (
                <button
                  key={width.id}
                  type="button"
                  className="flow-width-btn"
                  aria-pressed={brushWidth.id === width.id}
                  onClick={() => {
                    setBrushWidth(width);
                    setPen(true);
                    setBoardNotice(`${width.label} brush selected`);
                  }}
                >
                  <i
                    className="flow-width-dot"
                    style={{ width: `${width.size * 1.8}px`, height: `${width.size * 1.8}px` }}
                    aria-hidden="true"
                  />
                  <span>{width.label}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-label="Undo last stroke"
              title="Undo last stroke"
              onClick={() => {
                setStrokes((prev) => prev.slice(0, -1));
                setBoardNotice("Undid last stroke");
              }}
              disabled={!strokes.length}
            >
              <Undo2 size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Clear ink"
              title="Clear all ink strokes"
              onClick={() => {
                setStrokes([]);
                setBoardNotice("Cleared ink");
              }}
              disabled={!strokes.length}
            >
              <Trash2 size={15} aria-hidden="true" />
              <span className="flow-btn-label">Clear</span>
            </button>
          </div>

          <div className="flow-node-actions">
            {hasMovedNodes && (
              <button
                type="button"
                aria-label="Reset node positions"
                onClick={() => {
                  setNodeOffsets({
                    client: { x: 0, y: 0 },
                    sync: { x: 0, y: 0 },
                    audio: { x: 0, y: 0 },
                  });
                  setBoardNotice("Reset node positions");
                }}
              >
                <RotateCcw size={14} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setPen(false);
                setExtraNoteVisible((prev) => {
                  const next = !prev;
                  setInspectedNode(next ? "audio" : "client");
                  setBoardNotice(next ? "Added Voice channel node" : "Reset board nodes");
                  return next;
                });
              }}
            >
              <Plus size={14} aria-hidden="true" />
              {extraNoteVisible ? "Reset nodes" : "Add node"}
            </button>
          </div>
        </div>

        <div className="flow-stage">
          <SketchLayer
            enabled={pen}
            strokes={strokes}
            activeColor={inkColor.hex}
            activeWidth={brushWidth.size}
            onFinish={(stroke) => {
              setStrokes((prev) => [...prev, stroke]);
              setBoardNotice("");
            }}
          />
          {!extraNoteVisible && !strokes.length && (
            <span className="flow-prompt" aria-hidden="true" style={{ color: inkColor.hex }}>
              {pen ? "Sketch here!" : "Try the pen!"}
              <svg viewBox="0 0 97 61" fill="none">
                <path d="M94 56C44 53 17 29 9 5M4 31L8 4L32 17" />
              </svg>
            </span>
          )}
          {nodes.map(({ id, code, title, icon, surface, user }, i) => {
            const offset = nodeOffsets[id] || { x: 0, y: 0 };
            const isDragging = draggingNodeId === id;
            return (
              <div
                className={`flow-stop${isDragging ? " is-dragging" : ""}`}
                key={id}
                style={{
                  transform:
                    offset.x || offset.y
                      ? `translate3d(${offset.x}px, ${offset.y}px, 0)`
                      : undefined,
                }}
              >
                {i > 0 && (
                  <svg className="flow-arrow" viewBox="0 0 154 56" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M3 37Q60 -4 149 28M131 6L150 28L124 41" />
                  </svg>
                )}
                <button
                  type="button"
                  disabled={pen}
                  className={`flow-node tone-${surface.key}${isDragging ? " is-dragging" : ""}`}
                  aria-pressed={id === selected.id}
                  onPointerDown={(e) => handleNodePointerDown(e, id)}
                  onPointerMove={(e) => handleNodePointerMove(e, id)}
                  onPointerUp={(e) => handleNodePointerEnd(e, id, title)}
                  onPointerCancel={(e) => handleNodePointerEnd(e, id, title)}
                  onLostPointerCapture={(e) => handleNodePointerEnd(e, id, title)}
                  onClick={() => {
                    if (suppressClickRef.current) {
                      suppressClickRef.current = false;
                      return;
                    }
                    setInspectedNode(id);
                    if (id === "client") setNoteOneIdx((index) => (index + 1) % noteSurfaceCycle.length);
                    if (id === "sync") setNoteTwoIdx((index) => (index + 1) % noteSurfaceCycle.length);
                    setBoardNotice("");
                  }}
                >
                  <span className="flow-node-meta">{code}</span>
                  <span className="flow-node-head">
                    {icon}
                    <strong>{title}</strong>
                  </span>
                </button>
                {user && <span aria-hidden="true" className="flow-cursor"><MousePointer2 size={15} />{user}</span>}
              </div>
            );
          })}
        </div>

        <div className="flow-inspector" aria-live="polite">
          <strong>{selected.title}</strong>
          <span>{boardNotice || selected.detail}</span>
          <span className="flow-telemetry">
            {strokes.length > 0
              ? `${strokes.length} ${strokes.length === 1 ? "stroke" : "strokes"}`
              : pen
                ? `${inkColor.label} · ${brushWidth.label}`
                : "Drag or click nodes"}
          </span>
          <small>{selected.surface.state}</small>
        </div>
      </div>
    );
  };

  return (
    <div key={activeTab} id="vx-room-panel" className="vx-room-panel" role="tabpanel" tabIndex={0} aria-labelledby={`vx-tab-${activeTab}`}>
      {renderTabContent()}
    </div>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { scrollTo } = useSmoothScroll();

  const [activeTab, setActiveTab] = useState("board");
  const [muted, setMuted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [inviteAnnouncement, setInviteAnnouncement] = useState("");
  const siteRef = useRef(null);
  const footerRef = useRef(null);
  const copyTimerRef = useRef(null);
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 820 : false
  );

  useEffect(() => {
    if (user) navigate("/dashboard");
  }, [user, navigate]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const footer = footerRef.current;
    if (!footer) return;
    const observer = new IntersectionObserver(([entry]) => {
      footer.toggleAttribute("data-visible", entry.isIntersecting);
    });
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  // Subtle progressive scroll-reveal choreography (never hides elements when IO or motion is off)
  useEffect(() => {
    const root = siteRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return undefined;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return undefined;

    const targets = Array.from(root.querySelectorAll("[data-reveal]"));
    if (!targets.length) return undefined;

    root.setAttribute("data-reveal-ready", "true");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-inview", "true");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );

    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.95) {
        el.setAttribute("data-inview", "true");
      } else {
        observer.observe(el);
      }
    });

    return () => {
      observer.disconnect();
      root.removeAttribute("data-reveal-ready");
    };
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 820);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handleTabSelect = (id) => {
    setActiveTab(id);
  };

  const moveTabFocus = (event, index) => {
    const last = roomTabs.length - 1;
    const target = {
      ArrowRight: (index + 1) % roomTabs.length,
      ArrowLeft: (index + last) % roomTabs.length,
      ArrowDown: (index + 1) % roomTabs.length,
      ArrowUp: (index + last) % roomTabs.length,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const nextTab = roomTabs[target].id;
    handleTabSelect(nextTab);
    document.getElementById(`vx-tab-${nextTab}`)?.focus();
  };

  const copyInvite = async () => {
    const inviteUrl = `${window.location.origin}/signup`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
    } catch {
      window.location.hash = "room-preview";
    }
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    setCopied(true);
    setInviteAnnouncement("Room invite link copied to clipboard");
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      setInviteAnnouncement("");
    }, 2000);
  };

  const selectToolAndScroll = (tabId) => {
    handleTabSelect(tabId);
    const preview = document.getElementById("room-preview");
    if (preview) {
      scrollTo(preview, { offset: -24 });
    }
  };

  return (
    <div
      ref={siteRef}
      className="voxa-site"
      style={{
        background: "#FAF4EC",
        color: "#0C0C0E",
        minHeight: "100vh",
      }}
    >
      <a className="vx-skip-link" href="#the-room">
        Skip to workbench
      </a>

      {/* Hidden SVG Filter for Authentic Linocut / Stamp Distressed Poster Type */}
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        style={{ position: "absolute", pointerEvents: "none" }}
      >
        <defs>
          <filter id="voxa-stamp-distress" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.065"
              numOctaves="3"
              seed="11"
              result="noise"
            />
            <feColorMatrix
              in="noise"
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 8 -2.3"
              result="grainMask"
            />
            <feComposite in="SourceGraphic" in2="grainMask" operator="in" />
          </filter>
        </defs>
      </svg>

      {/* ═══════════════ PLATE 01: FULL-BLEED VERMILION HERO POSTER (EDGE-TO-EDGE) ═══════════════ */}
      <section
        className="hero"
        id="home"
        data-enter=""
        style={{
          position: "relative",
          width: "100%",
          minHeight: isMobile ? "680px" : "100vh",
          margin: 0,
          padding: 0,
          borderRadius: 0,
          backgroundColor: "#F23B13",
          color: "#FAF4EC",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          overflow: "hidden",
        }}
      >
        {/* Navigation at top of full-bleed vermilion hero */}
        <header role="banner" style={{ position: "relative", zIndex: 50, width: "100%" }}>
          <button type="button" className="vx-start-room" onClick={() => navigate("/signup")}>
            Start a room <ArrowUpRight size={18} aria-hidden="true" />
          </button>
          <SlideNavigation onSelectTool={selectToolAndScroll} onVermilion={true} />
        </header>

        {/* Hero Poster Inner Content Container */}
        <div
          style={{
            position: "relative",
            zIndex: 3,
            width: "100%",
            maxWidth: "100%",
            padding: isMobile ? "14px 20px 36px" : "0 clamp(28px, 4.3vw, 68px) clamp(20px, 3vh, 32px)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            flex: 1,
            gap: isMobile ? "28px" : "24px",
          }}
        >
          {/* Poster Display Group matched 1:1 to exact Figma Hero */}
          <div
            className="hero-copy"
            style={
              isMobile
                ? {
                    position: "relative",
                    zIndex: 3,
                    marginBlock: "auto",
                    userSelect: "none",
                    width: "100%",
                    display: "flex",
                    justifyContent: "center",
                    paddingBlock: 0,
                  }
                : {
                    position: "absolute",
                    inset: 0,
                    zIndex: 3,
                    userSelect: "none",
                    pointerEvents: "none",
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "flex-end",
                    paddingTop: 0,
                    paddingBottom: 0,
                    paddingLeft: 0,
                    paddingRight: "clamp(48px, 10.2vw, 220px)",
                  }
            }
          >
            <h1
              style={{
                margin: 0,
                position: "relative",
                display: "inline-flex",
                flexDirection: "column",
                alignItems: "flex-end",
                fontSize: isMobile ? "min(32vw, 224px)" : "min(28.5vw, 56vh)",
                lineHeight: 0.84,
                marginTop: isMobile ? 0 : "-0.015em",
              }}
            >
              {/* Line 1: DIGITAL with Workspace script counterpoint */}
              <div
                style={{
                  position: "relative",
                  display: "inline-block",
                  lineHeight: 0.84,
                }}
              >
                <span
                  style={{
                    display: "block",
                    fontFamily: "var(--font-poster)",
                    fontSize: "1em",
                    fontWeight: 400,
                    lineHeight: 0.84,
                    letterSpacing: "-0.015em",
                    textTransform: "uppercase",
                    color: "#FAF4EC",
                    userSelect: "none",
                  }}
                >
                  DIGITAL
                </span>

                {/* Yellow Calligraphic Script Counterpoint with visible 10px outer black outline */}
                <span
                  style={{
                    position: "absolute",
                    top: "86.5%",
                    left: "63%",
                    zIndex: 2,
                    transform: "translate(-50%, -50%) rotate(-6deg)",
                    fontFamily: "var(--font-script)",
                    fontSize: "0.395em",
                    fontWeight: 700,
                    color: "#FFE600",
                    WebkitTextStroke: isMobile ? "12px #0C0C0E" : "0.145em #0C0C0E",
                    paintOrder: "stroke fill",
                    whiteSpace: "nowrap",
                    lineHeight: 1,
                    textShadow: "2px 2px 0 #0C0C0E, 4px 4px 0 #0C0C0E",
                  }}
                >
                  Workspace
                </span>
              </div>

              {/* Line 2: VOXA aligned cleanly beneath I-T-A-L */}
              <span
                style={{
                  display: "block",
                  fontFamily: "var(--font-poster)",
                  fontSize: "0.693em",
                  fontWeight: 400,
                  lineHeight: 0.84,
                  letterSpacing: "-0.015em",
                  textTransform: "uppercase",
                  color: "#FAF4EC",
                  marginTop: isMobile ? "8px" : "0.055em",
                  marginRight: isMobile ? 0 : "0.025em",
                  userSelect: "none",
                  textAlign: "right",
                }}
              >
                VOXA
              </span>
            </h1>
          </div>

          {/* Bottom Row: Positioned cleanly in the bottom-left alongside lower VOXA */}
          <div
            style={{
              position: "relative",
              zIndex: 4,
              marginTop: "auto",
              paddingBottom: 0,
              paddingLeft: 0,
              display: "flex",
              flexWrap: "wrap",
              alignItems: "flex-end",
              justifyContent: "flex-start",
              gap: "24px",
              width: "100%",
            }}
          >
            <div
              style={{
                maxWidth: isMobile ? "600px" : "min(560px, 37.8vw)",
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                textAlign: "left",
              }}
            >
              <p
                className="hero-description"
                style={{
                  margin: 0,
                  color: "#FAF4EC",
                  fontSize: isMobile ? "18px" : "clamp(16px, 1.485vw, 22px)",
                  fontWeight: 600,
                  lineHeight: 1.5,
                  maxWidth: "100%",
                  textAlign: "left",
                  letterSpacing: "-0.01em",
                }}
              >
                Shared rooms where engineering teams sketch system architecture,
                edit code together, and talk over browser audio in one tab.
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="vx-wave-bridge vx-wave-hero-to-paper" aria-hidden="true">
        <WaveFrame
          edge="top"
          fillColor="#FAF4EC"
          backgroundColor="#F23B13"
          topIntensity={76}
          topSpeed={1.65}
          topInvert={false}
        />
      </div>

      <main className="vx-posters">
        <RoomAnatomy>
          <WorkbenchEdge side="bottom" />
        </RoomAnatomy>

        <section className="vx-sheet vx-workbench" id="the-room" aria-labelledby="vx-demo-title">
          <div className="wrap vx-wrap">
            <div className="bench-layout" id="room-preview">
              <div className="bench-menu" data-reveal="">
                <h2 id="vx-demo-title">Your <em>turn.</em></h2>
                <p>Pick a tool and play. Everything you try stays in this browser.</p>
                <div
                  id="tools"
                  className="bench-tabs"
                  role="tablist"
                  aria-label="Room tools"
                >
                  {roomTabs.map((tab, index) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        id={`vx-tab-${tab.id}`}
                        aria-label={tab.label}
                        aria-controls="vx-room-panel"
                        aria-selected={active}
                        tabIndex={active ? 0 : -1}
                        onKeyDown={(event) => moveTabFocus(event, index)}
                        className="bench-tab tool-plate"
                        onClick={() => handleTabSelect(tab.id)}
                      >
                        <small>0{index + 1}</small>
                        <span>{tab.label}</span>
                        <ToolSpecimen id={tab.id} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="room-frame" data-reveal="">
                <div className="room-toolbar vx-studio-toolbar">
                  <div className="room-identity">
                    <Logo iconOnly variant="light" />
                    <span className="vx-room-name">Voxa Playground</span>
                  </div>

                  <div className="room-toolbar-actions vx-toolbar-actions">
                    <div className="room-people" aria-label="3 collaborators in room">
                      <span className="avatar vx-av-red" title="Mina (Active)">M</span>
                      <span className="avatar vx-av-ash" title="You">J</span>
                      <span className="avatar vx-av-paper" title="Lee (Active)">L</span>
                    </div>

                    <button
                      type="button"
                      aria-label="Copy room invite link"
                      onClick={copyInvite}
                      className={`invite-button vx-invite-btn${copied ? " is-copied" : ""}`}
                    >
                      {copied ? (
                        <Check aria-hidden="true" />
                      ) : (
                        <Copy aria-hidden="true" />
                      )}
                      <span>{copied ? "Copied" : "Copy invite"}</span>
                    </button>
                    <span className="vx-sr-only" role="status" aria-live="polite">
                      {inviteAnnouncement}
                    </span>

                    <button
                      type="button"
                      onClick={() => navigate("/signup")}
                      className="launch-room-btn vx-launch-btn"
                    >
                      <span>Open live room</span>
                      <ArrowUpRight aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="room-body">
                  <RoomPreview activeTab={activeTab} />
                </div>

                <div className="room-bottom-bar vx-studio-foot">
                  <span className="voice-label">
                    <AudioLines aria-hidden="true" color={muted ? "#7A736A" : "#F23B13"} />
                    <span
                      className={`vx-voice-wave${muted ? " is-paused" : ""}`}
                      aria-hidden="true"
                    >
                      <i />
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                    <span>
                      {muted
                        ? "Microphone muted"
                        : "Voice preview on"}
                    </span>
                  </span>
                  <span className="vx-studio-foot-meta">
                    {muted ? "Audio paused · No mic access needed" : "3 peers in voice · No mic access needed"}
                  </span>
                  <button
                    type="button"
                    aria-label={muted ? "Unmute microphone" : "Mute microphone"}
                    aria-pressed={muted}
                    title={muted ? "Unmute microphone" : "Mute microphone"}
                    onClick={() => setMuted((value) => !value)}
                    className={`mute-button vx-mute-btn${muted ? " is-muted" : ""}`}
                  >
                    {muted ? (
                      <MicOff aria-hidden="true" />
                    ) : (
                      <Mic aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>
            <RoomLayers />
          </div>
        </section>

        <WorkbenchEdge side="top" />
        <SessionNotebook onSelect={selectToolAndScroll} />

        <div className="vx-wave-bridge vx-wave-paper-to-finale" aria-hidden="true">
          <WaveFrame
            edge="top"
            fillColor="#F23B13"
            backgroundColor="#FAF4EC"
            topIntensity={72}
            topSpeed={1.55}
            topInvert={true}
          />
        </div>

        <section className="vx-close" id="start" aria-labelledby="vx-close-title">
          <div className="wrap vx-wrap">
            <div className="room-pass" data-reveal="">
              <div className="pass-face">
                <h2 id="vx-close-title">Make room<span>.</span></h2>
              </div>
              <div className="pass-stub">
                <RunnerPortal
                  to="/signup"
                  accessibleName="Create a room with Voxa"
                  calloutText="to start a room!"
                  figureColor="#0C0C0E"
                  wipeColor="#FAF4EC"
                  figureSize={114}
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="vx-footer" ref={footerRef}>
        <div className="vx-wrap">
          <div className="vx-footer-grid">
            <a className="vx-footer-brand" href="#home" aria-label="Voxa home">
              <Logo interactive />
            </a>
            <div className="vx-index">
              <nav aria-label="Product">
                <strong>Product</strong>
                <a href="#why-voxa">Why Voxa</a>
                <a href="#the-room">Workbench</a>
                <a href="#tools">Room tools</a>
                <a href="#how-it-works">How it works</a>
              </nav>
              <nav aria-label="Resources">
                <strong>Resources</strong>
                <Link to="/docs">Documentation</Link>
                <Link to="/changelog">Changelog</Link>
                <a
                  href="https://github.com/KaranParmar19/Voxa"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub <ArrowUpRight aria-hidden="true" size={16} />
                </a>
              </nav>
              <nav aria-label="Workspace">
                <strong>Workspace</strong>
                <Link to="/login">Sign in</Link>
                <Link to="/signup">Create account</Link>
                <Link to="/dashboard">Dashboard</Link>
                <Link to="/settings">Preferences</Link>
              </nav>
            </div>
            <a className="vx-to-top" href="#home" aria-label="Back to top">
              <svg viewBox="0 0 240 164" fill="none" aria-hidden="true">
                <path className="vx-flight" d="M8 119C6 75 84 79 70 105C56 131 1 62 91 29"
                  stroke="currentColor" strokeWidth="2" strokeDasharray="6 6" strokeLinecap="round" />
                <path d="M75 25L94 27L87 44" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                <path fill="#F23B13" d="M23 12Q26 35 43 36Q25 37 23 57Q21 38 4 36Q21 34 23 12Z" />
                <path fill="currentColor" d="M198 4Q200 17 211 18Q200 19 198 32Q196 19 185 18Q196 17 198 4Z" />
              </svg>
              <img src={footerPilot} width="1280" height="1280" alt="" loading="lazy" />
              <span>Back to top!</span>
            </a>
          </div>
          <div className="vx-footer-base">
            <span>© 2026 Voxa</span>
            <Link to="/privacy">Privacy policy</Link>
            <Link to="/terms">Terms of service</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
