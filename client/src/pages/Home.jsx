import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./home-posters.css";
import { RoomAnatomy, ToolTray, SessionNotebook } from "../components/RoomFieldGuide";
import SlideNavigation from "../components/SlideNavigation";
import RunnerPortal from "../components/RunnerPortal";
import Logo, { BrutalistMark } from "../components/Logo";
import { useSmoothScroll } from "../context/SmoothScrollContext";
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Check,
  Code2,
  Copy,
  Layout,
  MessageCircle,
  MessageSquare,
  Mic,
  MicOff,
  MousePointer2,
  Pencil,
  Play,
  Plus,
  Workflow,
} from "lucide-react";

const roomTabs = [
  { id: "board", label: "Whiteboard", icon: Pencil },
  { id: "wireframe", label: "Wireframes & Flow", icon: Layout },
  { id: "code", label: "Code", icon: Code2 },
  { id: "chat", label: "Chat", icon: MessageCircle },
];

const noteSurfaceCycle = [
  { bg: "#FFFFFF", border: "#0C0C0E", tag: "#F23B13", state: "Surface: Paper" },
  { bg: "#FEECE8", border: "#F23B13", tag: "#D92F0A", state: "Surface: Vermilion" },
  { bg: "#F2EAE0", border: "#0C0C0E", tag: "#0C0C0E", state: "Surface: Locked" },
];

function RoomPreview({ activeTab }) {
  const [extraNoteVisible, setExtraNoteVisible] = useState(false);
  const [noteOneIdx, setNoteOneIdx] = useState(0);
  const [noteTwoIdx, setNoteTwoIdx] = useState(1);
  const [inspectedNode, setInspectedNode] = useState("client");

  const [selectedStage, setSelectedStage] = useState("development");
  const [selectedWirePart, setSelectedWirePart] = useState("content");

  const [activeFile, setActiveFile] = useState("architecture.ts");
  const [codeOutput, setCodeOutput] = useState(null);

  const [ackCount, setAckCount] = useState(3);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState([
    {
      id: 1,
      author: "Mina",
      avatar: "M",
      time: "10:42",
      text: "Look at the relay diagram on the canvas, can we keep the Yjs handler this lean?",
      isYou: false,
    },
    {
      id: 2,
      author: "You",
      avatar: "J",
      time: "10:43",
      text: "Yes. Pushing the updated transaction block in socketRelay.ts now.",
      isYou: true,
    },
    {
      id: 3,
      author: "Lee",
      avatar: "L",
      time: "10:43",
      text: "Canvas and code state are synced across all three peers.",
      hasReaction: true,
      isYou: false,
    },
  ]);

  const handleRunCode = () => {
    setCodeOutput("Synced Y.Doc across 3 peers · 0 merge conflicts");
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        author: "You",
        avatar: "J",
        time: timeStr,
        text: chatInput.trim(),
        isYou: true,
      },
    ]);
    setChatInput("");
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
          label: "04 CRDT Sync",
          role: "Active",
          detail: "Liam editing live Yjs document bindings",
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

      const wireParts = {
        header: {
          title: "Top Bar Stencil",
          spec: "56px height · Room identity + active peer avatars + invite action",
          status: "Locked",
        },
        content: {
          title: "Primary Canvas Viewport",
          spec: "Flex 1 · Hardware-accelerated Fabric.js v7 stage + Monaco split",
          status: "In Progress",
        },
        nav: {
          title: "Floating Tool Dock",
          spec: "48px pill · Select, Pen, Wireframe Stencil, Flowchart, Comment Pin",
          status: "Verified",
        },
      };
      const activeWireObj = wireParts[selectedWirePart] || wireParts.content;

      return (
        <div
          className="wireframe-workspace"
          aria-label="Wireframes and sprint flow preview"
          style={{
            background:
              "radial-gradient(#C8BCAE 1px, transparent 1px) 0 0 / 20px 20px, #FAF4EC",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            minHeight: "360px",
            flex: 1,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "5px 12px",
                  borderRadius: "6px",
                  background: "#FFFFFF",
                  border: "1px solid #0C0C0E",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#0C0C0E",
                }}
              >
                <Workflow size={13} color="#F23B13" aria-hidden="true" />
                Architecture Flow &amp; UI Stencil
              </span>
              <span style={{ fontSize: "12px", color: "#52525B" }}>
                Select a stage or wireframe block to inspect specifications
              </span>
            </div>
          </div>

          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid #DFD5C7",
              borderRadius: "10px",
              padding: "14px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              {pipelineStages.map((stage, idx) => {
                const isSelected = selectedStage === stage.id;
                return (
                  <React.Fragment key={stage.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedStage(stage.id)}
                      style={{
                        border: isSelected
                          ? "1.5px solid #F23B13"
                          : "1px solid #DFD5C7",
                        background: isSelected ? "#FEECE8" : "#FAF4EC",
                        color: isSelected ? "#D92F0A" : "#0C0C0E",
                        fontSize: "12px",
                        fontWeight: 700,
                        padding: "6px 12px",
                        borderRadius: "6px",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                    >
                      {stage.label}
                    </button>
                    {idx < pipelineStages.length - 1 && (
                      <ArrowRight
                        size={13}
                        color="#52525B"
                        aria-hidden="true"
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            <div
              style={{
                marginTop: "12px",
                paddingTop: "10px",
                borderTop: "1px solid #F2EAE0",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                flexWrap: "wrap",
                fontSize: "12.5px",
              }}
            >
              <span style={{ color: "#27272A" }}>
                <strong style={{ color: "#0C0C0E" }}>
                  {activeStageObj.label}
                </strong>{" "}
                · {activeStageObj.detail}
              </span>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  color: "#FAF4EC",
                  background: "#F23B13",
                  padding: "2px 8px",
                  borderRadius: "4px",
                }}
              >
                {activeStageObj.role}
              </span>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "14px",
              alignItems: "stretch",
            }}
          >
            <div
              style={{
                background: "#FFFFFF",
                border: "1.5px solid #0C0C0E",
                borderRadius: "12px",
                padding: "12px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <div
                style={{
                  width: "32px",
                  height: "3px",
                  borderRadius: "999px",
                  background: "#0C0C0E",
                  margin: "0 auto 2px",
                }}
              />
              {[
                { key: "header", label: "Header Stencil", height: "32px" },
                { key: "content", label: "Workspace Stage", height: "76px" },
                { key: "nav", label: "Tool Dock", height: "30px" },
              ].map((block) => {
                const active = selectedWirePart === block.key;
                return (
                  <button
                    key={block.key}
                    type="button"
                    onClick={() => setSelectedWirePart(block.key)}
                    style={{
                      height: block.height,
                      borderRadius: "6px",
                      border: active
                        ? "1.5px solid #F23B13"
                        : "1px dashed #C8BCAE",
                      background: active ? "#FEECE8" : "#FAF4EC",
                      color: active ? "#D92F0A" : "#27272A",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {block.label}
                  </button>
                );
              })}
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: "10px",
              }}
            >
              <div
                style={{
                  background: "#FFFFFF",
                  border: "1px solid #DFD5C7",
                  borderRadius: "10px",
                  padding: "12px",
                  fontSize: "12.5px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: "4px",
                    gap: "6px",
                  }}
                >
                  <strong style={{ color: "#0C0C0E" }}>
                    {activeWireObj.title}
                  </strong>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 700,
                      color: "#D92F0A",
                      background: "#FEECE8",
                      padding: "2px 8px",
                      borderRadius: "4px",
                    }}
                  >
                    {activeWireObj.status}
                  </span>
                </div>
                <div style={{ color: "#52525B", fontSize: "12px" }}>
                  {activeWireObj.spec}
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    background: "#FFFFFF",
                    border: "1px solid #DFD5C7",
                    borderRadius: "8px",
                    padding: "8px 12px",
                    fontSize: "12px",
                  }}
                >
                  <span
                    style={{
                      width: "22px",
                      height: "22px",
                      borderRadius: "50%",
                      background: "#F23B13",
                      color: "#FAF4EC",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 700,
                      fontSize: "10.5px",
                      flexShrink: 0,
                    }}
                  >
                    A
                  </span>
                  <span style={{ color: "#27272A" }}>
                    <strong style={{ color: "#0C0C0E" }}>Aisha:</strong> Pinning
                    the WebRTC audio island to top-center
                  </span>
                  <MessageSquare
                    size={13}
                    color="#52525B"
                    aria-hidden="true"
                    style={{ marginLeft: "auto", flexShrink: 0 }}
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    background: "#FFFFFF",
                    border: "1px solid #DFD5C7",
                    borderRadius: "8px",
                    padding: "8px 12px",
                    fontSize: "12px",
                  }}
                >
                  <span
                    style={{
                      width: "22px",
                      height: "22px",
                      borderRadius: "50%",
                      background: "#0C0C0E",
                      color: "#FAF4EC",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 700,
                      fontSize: "10.5px",
                      flexShrink: 0,
                    }}
                  >
                    S
                  </span>
                  <span style={{ color: "#27272A" }}>
                    <strong style={{ color: "#0C0C0E" }}>Sarah:</strong>{" "}
                    Wireframe geometry matches the React component props
                  </span>
                  <Check
                    size={13}
                    color="#F23B13"
                    aria-hidden="true"
                    style={{ marginLeft: "auto", flexShrink: 0 }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (activeTab === "code") {
      return (
        <div
          className="code-workspace"
          aria-label="Shared code editor preview"
          style={{ minHeight: "360px", flex: 1 }}
        >
          <div className="code-filebar">
            <button
              type="button"
              onClick={() => {
                setActiveFile("architecture.ts");
                setCodeOutput(null);
              }}
              className={`code-file-tab${activeFile === "architecture.ts" ? " is-active" : ""}`}
            >
              <span className="code-file-dot" />
              <span>architecture.ts</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveFile("socketRelay.ts");
                setCodeOutput(null);
              }}
              className={`code-file-tab${activeFile === "socketRelay.ts" ? " is-active" : ""}`}
            >
              <span
                className="code-file-dot"
                style={{ background: "#0C0C0E" }}
              />
              <span>socketRelay.ts</span>
            </button>

            <div className="code-filebar-status" style={{ color: "#047857" }}>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  padding: "2px 8px",
                  borderRadius: "999px",
                  background: "#ECFDF5",
                  color: "#047857",
                }}
              >
                Yjs CRDT synced
              </span>
              <span
                className="hidden sm:inline-block"
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  color: "#D92F0A",
                  background: "#FEECE8",
                  padding: "2px 8px",
                  borderRadius: "999px",
                }}
              >
                Liam &amp; Mina editing
              </span>
              <button
                type="button"
                onClick={handleRunCode}
                className="code-run-btn"
              >
                <Play size={10} aria-hidden="true" /> Run verify
              </button>
            </div>
          </div>

          {activeFile === "architecture.ts" ? (
            <pre className="code-editor">
              <code>
                <span style={{ color: "#52525B" }}>
                  // Synchronize Fabric.js canvas objects with Yjs room state
                </span>
                {"\n"}
                <span style={{ color: "#F23B13", fontWeight: 700 }}>
                  export async function
                </span>{" "}
                bindRoomSession(room) {"{"}
                {"\n  "}
                <span style={{ color: "#0C0C0E", fontWeight: 700 }}>
                  const
                </span>{" "}
                state ={" "}
                <span style={{ color: "#F23B13" }}>await</span>{" "}
                room.connectMesh({"{ "}
                audio: <span style={{ color: "#D92F0A" }}>true</span>, crdt:{" "}
                <span style={{ color: "#D92F0A" }}>true</span> {"}"});
                {"\n\n  "}
                <span style={{ color: "#52525B" }}>
                  // Broadcast cursor and stroke deltas
                </span>
                {"\n  "}
                <span style={{ color: "#F23B13", fontWeight: 700 }}>
                  return
                </span>{" "}
                state.subscribeCanvas();
                {"\n"}
                {"}"}
              </code>
            </pre>
          ) : (
            <pre className="code-editor">
              <code>
                <span style={{ color: "#52525B" }}>
                  // Binary Yjs update relay over Socket.IO room channel
                </span>
                {"\n"}
                <span style={{ color: "#F23B13", fontWeight: 700 }}>
                  export function
                </span>{" "}
                syncRoomState(doc, update) {"{"}
                {"\n  "}
                Y.applyUpdate(doc,{" "}
                <span style={{ color: "#F23B13" }}>new</span>{" "}
                Uint8Array(update));
                {"\n  "}
                socket.to(roomId).emit(
                <span style={{ color: "#0C0C0E" }}>&apos;yjs-update&apos;</span>
                , update);
                {"\n  "}
                <span style={{ color: "#F23B13", fontWeight: 700 }}>
                  return
                </span>{" "}
                doc.getText(
                <span style={{ color: "#0C0C0E" }}>&apos;monaco&apos;</span>);
                {"\n"}
                {"}"}
              </code>
            </pre>
          )}

          {codeOutput && (
            <div className="code-output-drawer">
              <span>{codeOutput}</span>
              <button
                type="button"
                onClick={() => setCodeOutput(null)}
                style={{
                  background: "none",
                  border: "none",
                  color: "inherit",
                  cursor: "pointer",
                  fontSize: "11px",
                  fontWeight: 700,
                }}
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
          className="chat-workspace"
          aria-label="Team chat preview"
          style={{ minHeight: "360px", flex: 1 }}
        >
          <div className="chat-messages-scroll">
            <div className="chat-date">
              <span /> Room thread <span />
            </div>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`chat-message${msg.isYou ? " chat-message-you" : ""}`}
              >
                <span
                  className="avatar"
                  style={{
                    background: msg.isYou ? "#F23B13" : "#0C0C0E",
                    color: "#FAF4EC",
                    border: "1px solid #0C0C0E",
                  }}
                >
                  {msg.avatar}
                </span>
                <div className="chat-message-content">
                  <span className="chat-author">
                    {msg.author} <small>{msg.time}</small>
                  </span>
                  <p>
                    {msg.hasReaction && (
                      <button
                        type="button"
                        onClick={() => setAckCount((c) => c + 1)}
                        className="chat-reaction"
                        title="Acknowledge note"
                        style={{
                          background: "#FEECE8",
                          color: "#D92F0A",
                          border: "1px solid #F23B13",
                        }}
                      >
                        +1 · {ackCount}
                      </button>
                    )}
                    {msg.text}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleSendMessage} className="chat-compose-form">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Write a message to the room thread..."
              className="chat-compose-input"
              aria-label="Send a message to the preview room"
            />
            <button
              type="submit"
              className="chat-compose-send"
              aria-label="Send message"
              style={{ background: "#F23B13", color: "#FAF4EC" }}
            >
              <ArrowUpRight aria-hidden="true" />
            </button>
          </form>
        </div>
      );
    }

    const nodes = [
      { id: "client", title: "Client canvas", icon: <Layout size={22} aria-hidden="true" />, surface: noteSurfaceCycle[noteOneIdx], user: "Mina", detail: "Fabric.js draws the shapes and freehand strokes on the whiteboard." },
      { id: "sync", title: "Sync engine", icon: <Workflow size={22} aria-hidden="true" />, surface: noteSurfaceCycle[noteTwoIdx], user: "Lee", detail: "Yjs updates travel over Socket.IO so teammates can edit the same code." },
    ];
    if (extraNoteVisible) {
      nodes.push({ id: "audio", title: "Voice channel", icon: <AudioLines size={22} aria-hidden="true" />, surface: noteSurfaceCycle[2], detail: "WebRTC connects the room’s microphones directly between browsers." });
    }
    const selected = nodes.find((node) => node.id === inspectedNode) || nodes[0];

    return (
      <div className="flow-board" aria-label="Interactive whiteboard preview / Collaborative whiteboard preview">
        <div className="flow-toolbar">
          <span><Workflow size={17} aria-hidden="true" /> Room architecture</span>
          <button type="button" onClick={() => {
            setExtraNoteVisible(!extraNoteVisible);
            setInspectedNode(extraNoteVisible ? "client" : "audio");
          }}><Plus size={15} aria-hidden="true" />{extraNoteVisible ? "Reset canvas nodes" : "Add architecture node"}</button>
        </div>
        <div className="flow-stage">
          {nodes.map(({ id, title, icon, surface, user }) => (
            <div className="flow-stop" key={id}>
              <button type="button" className="flow-node" style={{ backgroundColor: surface.bg }} aria-pressed={id === selected.id}
                onClick={() => {
                  setInspectedNode(id);
                  if (id === "client") setNoteOneIdx((index) => (index + 1) % noteSurfaceCycle.length);
                  if (id === "sync") setNoteTwoIdx((index) => (index + 1) % noteSurfaceCycle.length);
                }}>
                {icon}<strong>{title}</strong>
              </button>
              {user && <span aria-hidden="true" className="flow-cursor"><MousePointer2 size={18}/>{user}</span>}
            </div>
          ))}
        </div>
        <div className="flow-inspector" aria-live="polite">
          <strong>{selected.title}</strong><span>{selected.detail}</span>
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
  const [hasOpenedChat, setHasOpenedChat] = useState(false);
  const [muted, setMuted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 820 : false
  );

  useEffect(() => {
    if (user) navigate("/dashboard");
  }, [user, navigate]);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 820);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handleTabSelect = (id) => {
    setActiveTab(id);
    if (id === "chat") setHasOpenedChat(true);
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
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/signup`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.location.hash = "room-preview";
    }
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
      className="voxa-site"
      style={{
        background: "#FAF4EC",
        color: "#0C0C0E",
        minHeight: "100vh",
      }}
    >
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
                fontSize: isMobile ? "clamp(88px, 18.5vw, 268px)" : "min(28.5vw, 56vh)",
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

      <main className="vx-posters">
        <RoomAnatomy />

        <section className="vx-sheet vx-workbench" id="the-room" aria-labelledby="vx-demo-title">
          <div className="wrap vx-wrap">
            <div className="vx-heading-row">
              <h2 className="vx-display" id="vx-demo-title">Workbench<span>.</span></h2>
              <p>Switch tools, inspect a node, or run the code. This room is yours to try.</p>
            </div>
            <div className="room-frame" id="room-preview">
            <div
              className="room-toolbar"
              style={{
                flexWrap: "wrap",
                paddingBlock: "10px",
                gap: "12px",
                backgroundColor: "#FAF4EC",
                borderBottom: "1.5px solid #0C0C0E",
              }}
            >
              <div className="room-identity">
                <Logo iconOnly />
                <span style={{ fontWeight: 700, color: "#0C0C0E" }}>
                  architecture-sync
                </span>
              </div>

              {/* Centered Voice Preview Bar */}
              <div
                className="hidden md:flex"
                style={{
                  alignItems: "center",
                  gap: "8px",
                  padding: "4px 12px 4px 10px",
                  borderRadius: "999px",
                  background: "#0C0C0E",
                  color: "#FAF4EC",
                  fontSize: "11px",
                  fontWeight: 700,
                }}
              >
                <AudioLines size={13} color="#F23B13" aria-hidden="true" />
                <span style={{ paddingInline: "4px", color: "#FAF4EC" }}>
                  Voice
                </span>
                {["Mina", "Lee", "You"].map((name) => (
                  <span
                    key={name}
                    style={{
                      padding: "2px 8px",
                      borderRadius: "999px",
                      background:
                        name === "You" && !muted
                          ? "#F23B13"
                          : "rgba(250, 244, 236, 0.12)",
                      color: "#FAF4EC",
                      fontSize: "10.5px",
                    }}
                  >
                    {name}
                  </span>
                ))}
              </div>

              <div
                className="room-toolbar-actions"
                style={{ display: "flex", alignItems: "center", gap: "10px" }}
              >
                <div className="room-people">
                  <span
                    className="avatar"
                    style={{ background: "#F23B13", color: "#FAF4EC" }}
                  >
                    M
                  </span>
                  <span
                    className="avatar"
                    style={{ background: "#0C0C0E", color: "#FAF4EC" }}
                  >
                    J
                  </span>
                  <span
                    className="avatar"
                    style={{ background: "#F2EAE0", color: "#0C0C0E" }}
                  >
                    L
                  </span>
                  <span className="people-count" style={{ color: "#27272A" }}>
                    3 collaborators
                  </span>
                </div>

                <button
                  type="button"
                  aria-label="Copy room invite link"
                  onClick={copyInvite}
                  className="invite-button"
                  style={{
                    border: "1px solid #0C0C0E",
                    background: "#FFFFFF",
                    color: "#0C0C0E",
                  }}
                >
                  {copied ? (
                    <Check aria-hidden="true" />
                  ) : (
                    <Copy aria-hidden="true" />
                  )}
                  <span>{copied ? "Copied" : "Copy invite"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/signup")}
                  className="launch-room-btn"
                  style={{
                    background: "#F23B13",
                    color: "#FAF4EC",
                    borderRadius: "6px",
                  }}
                >
                  <span>Open live room</span>
                  <ArrowUpRight aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="room-body">
              <div
                className="room-tabs"
                role="tablist"
                aria-label="Room tools"
                style={{
                  background: "#FAF4EC",
                  borderRight: "1.5px solid #0C0C0E",
                }}
              >
                {roomTabs.map((tab, index) => {
                  const TabIcon = tab.icon;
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
                      className={`room-tab${active ? " is-active" : ""}`}
                      onClick={() => handleTabSelect(tab.id)}
                      style={{
                        background: active ? "#0C0C0E" : "transparent",
                        color: active ? "#FAF4EC" : "#27272A",
                        fontWeight: active ? 700 : 600,
                      }}
                    >
                      <TabIcon aria-hidden="true" />
                      <span>{tab.label}</span>
                      {tab.id === "chat" && !hasOpenedChat && (
                        <span
                          className="chat-unread"
                          aria-label="1 new message"
                          style={{ background: "#F23B13" }}
                        />
                      )}
                    </button>
                  );
                })}
                <div className="room-tool-spacer" />
                <span
                  className="room-saved"
                  style={{ color: "#27272A", fontSize: "11px", fontWeight: 600 }}
                >
                  Room saved
                </span>
              </div>

              <RoomPreview activeTab={activeTab} />
            </div>

            <div
              className="room-bottom-bar"
              style={{
                background: "#FAF4EC",
                borderTop: "1.5px solid #0C0C0E",
                color: "#0C0C0E",
              }}
            >
              <span className="voice-label">
                <AudioLines
                  aria-hidden="true"
                  style={{ color: "#F23B13" }}
                />
                <span style={{ fontWeight: 700 }}>
                  {muted
                    ? "Microphone muted"
                    : "WebRTC P2P voice channel active"}
                </span>
              </span>
              <span
                style={{
                  fontSize: "12px",
                  color: "#27272A",
                }}
              >
                Peer-to-peer audio
              </span>
              <button
                type="button"
                aria-label={muted ? "Unmute microphone" : "Mute microphone"}
                title={muted ? "Unmute microphone" : "Mute microphone"}
                onClick={() => setMuted((value) => !value)}
                className={`mute-button${muted ? " is-muted" : ""}`}
                style={{
                  border: "1px solid #0C0C0E",
                  background: muted ? "#FEECE8" : "#FFFFFF",
                  color: muted ? "#D92F0A" : "#0C0C0E",
                }}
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
        </section>

        <ToolTray onSelect={selectToolAndScroll} />
        <SessionNotebook onSelect={selectToolAndScroll} />

        <section className="vx-close" id="start" aria-labelledby="vx-close-title">
          <div className="wrap vx-wrap">
            <div className="room-pass">
              <div className="pass-face">
                <BrutalistMark size={52} />
                <h2 id="vx-close-title">Make room<br /><em>for your team.</em></h2>
                <p>Bring a rough sketch and the first line of code.</p>
              </div>
              <div className="pass-stub">
                <RunnerPortal
                  to="/signup"
                  accessibleName="Open a room"
                  calloutText="Click him to jump in!"
                  figureColor="#0C0C0E"
                  wipeColor="#FAF4EC"
                  figureSize={114}
                  jumpPoint={58}
                />
              </div>
            </div>
            <div className="vx-more"><Link to="/docs">Documentation <ArrowUpRight size={15}/></Link><Link to="/changelog">Changelog <ArrowUpRight size={15}/></Link></div>
          </div>
        </section>
      </main>

      <footer className="vx-footer">
        <div className="wrap vx-wrap">
          <div className="vx-footer-grid">
            <a className="vx-footer-brand" href="#home" aria-label="Voxa home"><BrutalistMark size={36} /><span>Voxa.</span></a>
            <nav aria-label="Product"><strong>Product</strong><a href="#why-voxa">Why Voxa</a><a href="#the-room">Workbench</a><a href="#tools">Room tools</a><a href="#how-it-works">How it works</a></nav>
            <nav aria-label="Resources"><strong>Resources</strong><Link to="/docs">Documentation</Link><Link to="/changelog">Changelog</Link><a href="https://github.com/KaranParmar19/Voxa">GitHub</a></nav>
            <nav aria-label="Workspace"><strong>Workspace</strong><Link to="/login">Sign in</Link><Link to="/signup">Create account</Link><Link to="/dashboard">Dashboard</Link><Link to="/settings">Preferences</Link></nav>
          </div>
          <div className="vx-footer-base"><span>© 2026 Voxa</span><Link to="/privacy">Privacy policy</Link><Link to="/terms">Terms of service</Link></div>
        </div>
      </footer>
    </div>
  );
}
