import React, { useState } from "react";
import SlideNavigation from "../components/SlideNavigation";
import {
  Code2,
  Cpu,
  Layers,
  Terminal,
  FileCode,
  Copy,
  Check,
} from "lucide-react";

export default function Docs() {
  const [activeSection, setActiveSection] = useState("quickstart");
  const [copiedSnippet, setCopiedSnippet] = useState(null);

  const copyCode = (code, id) => {
    navigator.clipboard.writeText(code);
    setCopiedSnippet(id);
    setTimeout(() => setCopiedSnippet(null), 2000);
  };

  const navItems = [
    { id: "quickstart", label: "Quickstart", icon: Terminal },
    { id: "architecture", label: "Architecture", icon: Cpu },
    { id: "crdt", label: "Yjs Synchronization", icon: Layers },
    { id: "webrtc", label: "WebRTC Audio", icon: Code2 },
    { id: "api", label: "REST & Socket API", icon: FileCode },
  ];

  return (
    <div
      style={{
        background: "#FAF4EC",
        color: "#0C0C0E",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <header role="banner" style={{ background: "#0C0C0E" }}>
        <SlideNavigation onVermilion={false} />
      </header>

      <main
        className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-8 md:gap-12 items-start"
        style={{
          width: "min(100% - 32px, 1380px)",
          marginInline: "auto",
          paddingBlock: "48px 80px",
        }}
      >
        <aside
          className="md:sticky md:top-6"
          style={{
            background: "#0C0C0E",
            color: "#FAF4EC",
            borderRadius: "16px",
            padding: "24px",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          <div>
            <div
              style={{
                fontFamily: "var(--font-poster)",
                fontSize: "24px",
                letterSpacing: "0.02em",
                textTransform: "uppercase",
              }}
            >
              Voxa Docs
            </div>
          </div>

          <nav
            aria-label="Documentation sections"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "6px",
            }}
          >
            {navItems.map((item) => {
              const active = activeSection === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => setActiveSection(item.id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    minHeight: "44px",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    border: "none",
                    background: active ? "#F23B13" : "transparent",
                    color: active ? "#FAF4EC" : "#D4D4D8",
                    fontFamily: "var(--font-sans)",
                    fontSize: "14px",
                    fontWeight: 600,
                    textAlign: "left",
                    cursor: "pointer",
                    transition: "background 0.15s ease, color 0.15s ease",
                  }}
                >
                  <Icon size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <article
          style={{
            background: "#FFFFFF",
            border: "1.5px solid #DFD5C7",
            borderRadius: "20px",
            padding: "clamp(24px, 4vw, 48px)",
            boxShadow: "4px 4px 0 #DFD5C7",
            minWidth: 0,
          }}
        >
          {activeSection === "quickstart" && (
            <div>
              <h1
                style={{
                  margin: "0 0 16px",
                  fontFamily: "var(--font-poster)",
                  fontSize: "clamp(32px, 5vw, 44px)",
                  textTransform: "uppercase",
                  color: "#0C0C0E",
                }}
              >
                Quickstart
              </h1>
              <p style={{ fontSize: "15px", lineHeight: 1.6, color: "#3F3F46" }}>
                Every Voxa room bundles a shared whiteboard, collaborative code editor,
                text chat, and peer-to-peer WebRTC voice signaling under one room ID.
              </p>

              <h2
                style={{
                  margin: "32px 0 12px",
                  fontFamily: "var(--font-poster)",
                  fontSize: "26px",
                  textTransform: "uppercase",
                }}
              >
                1. Create a room via the API
              </h2>

              <div
                style={{
                  background: "#0C0C0E",
                  color: "#FAF4EC",
                  borderRadius: "10px",
                  padding: "12px 16px 16px",
                  fontFamily: "var(--font-mono)",
                  fontSize: "13px",
                  marginBottom: "20px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "8px" }}>
                  <button
                    type="button"
                    aria-label="Copy curl command"
                    onClick={() =>
                      copyCode(
                        'curl -X POST http://localhost:5000/api/rooms/create \\\n  -H "Authorization: Bearer <TOKEN>" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"name": "Architecture Session"}\'',
                        "curl1"
                      )
                    }
                    style={{
                      background: "rgba(250, 244, 236, 0.15)",
                      border: "none",
                      borderRadius: "6px",
                      padding: "6px 10px",
                      color: "#FAF4EC",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                      fontSize: "11px",
                    }}
                  >
                    {copiedSnippet === "curl1" ? (
                      <Check size={12} color="#10B981" aria-hidden="true" />
                    ) : (
                      <Copy size={12} aria-hidden="true" />
                    )}
                    <span>{copiedSnippet === "curl1" ? "Copied" : "Copy"}</span>
                  </button>
                </div>
                <pre style={{ margin: 0, overflowX: "auto" }}>
                  <code>{`curl -X POST http://localhost:5000/api/rooms/create \\
  -H "Authorization: Bearer <TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"name": "Architecture Session"}'`}</code>
                </pre>
              </div>

              <h2
                style={{
                  margin: "32px 0 12px",
                  fontFamily: "var(--font-poster)",
                  fontSize: "26px",
                  textTransform: "uppercase",
                }}
              >
                2. Share an invite link
              </h2>
              <p style={{ fontSize: "14px", lineHeight: 1.55, color: "#3F3F46" }}>
                Room owners can generate invite tokens through{" "}
                <code>/api/invites/create</code> and manage participant roles
                directly from the room toolbar.
              </p>
            </div>
          )}

          {activeSection === "architecture" && (
            <div>
              <h1
                style={{
                  margin: "0 0 16px",
                  fontFamily: "var(--font-poster)",
                  fontSize: "clamp(32px, 5vw, 44px)",
                  textTransform: "uppercase",
                  color: "#0C0C0E",
                }}
              >
                System Architecture
              </h1>
              <p style={{ fontSize: "15px", lineHeight: 1.6, color: "#3F3F46" }}>
                Voxa separates state transport into dedicated channels so drawing,
                code editing, chat, and audio run cleanly side by side.
              </p>

              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-6"
              >
                <div
                  style={{
                    background: "#FAF4EC",
                    border: "1px solid #DFD5C7",
                    borderRadius: "12px",
                    padding: "20px",
                  }}
                >
                  <h2
                    style={{
                      margin: "0 0 8px",
                      fontFamily: "var(--font-poster)",
                      fontSize: "20px",
                      textTransform: "uppercase",
                    }}
                  >
                    Fabric.js Canvas
                  </h2>
                  <p style={{ margin: 0, fontSize: "13.5px", lineHeight: 1.5, color: "#3F3F46" }}>
                    HTML5 canvas stage with grid snapping, freehand strokes, wireframe
                    stencils, and multi-user cursor presence over Socket.IO.
                  </p>
                </div>

                <div
                  style={{
                    background: "#FAF4EC",
                    border: "1px solid #DFD5C7",
                    borderRadius: "12px",
                    padding: "20px",
                  }}
                >
                  <h2
                    style={{
                      margin: "0 0 8px",
                      fontFamily: "var(--font-poster)",
                      fontSize: "20px",
                      textTransform: "uppercase",
                    }}
                  >
                    Socket.IO Relay
                  </h2>
                  <p style={{ margin: 0, fontSize: "13.5px", lineHeight: 1.5, color: "#3F3F46" }}>
                    Room-scoped events sync canvas objects, Yjs CRDT document deltas,
                    and persisted room chat messages across connected participants.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeSection === "crdt" && (
            <div>
              <h1
                style={{
                  margin: "0 0 16px",
                  fontFamily: "var(--font-poster)",
                  fontSize: "clamp(32px, 5vw, 44px)",
                  textTransform: "uppercase",
                  color: "#0C0C0E",
                }}
              >
                Yjs CRDT Synchronization
              </h1>
              <p style={{ fontSize: "15px", lineHeight: 1.6, color: "#3F3F46" }}>
                Concurrent edits in the Monaco code editor merge through Yjs
                Conflict-free Replicated Data Types without central locking.
              </p>
              <div
                style={{
                  background: "#0C0C0E",
                  color: "#FAF4EC",
                  borderRadius: "10px",
                  padding: "16px",
                  fontFamily: "var(--font-mono)",
                  fontSize: "13px",
                  marginTop: "20px",
                }}
              >
                <pre style={{ margin: 0, overflowX: "auto" }}>
                  <code>{`import * as Y from "yjs";

const ydoc = new Y.Doc();
const ytext = ydoc.getText("monaco");

ydoc.on("update", (update) => {
  socket.emit("yjs-update", { roomId, update });
});`}</code>
                </pre>
              </div>
            </div>
          )}

          {activeSection === "webrtc" && (
            <div>
              <h1
                style={{
                  margin: "0 0 16px",
                  fontFamily: "var(--font-poster)",
                  fontSize: "clamp(32px, 5vw, 44px)",
                  textTransform: "uppercase",
                  color: "#0C0C0E",
                }}
              >
                WebRTC Audio
              </h1>
              <p style={{ fontSize: "15px", lineHeight: 1.6, color: "#3F3F46" }}>
                Room audio runs peer-to-peer over WebRTC using Socket.IO only for
                session signaling (`sending-signal` and `returning-signal`). Voice
                streams travel directly between browsers without server recording.
              </p>
            </div>
          )}

          {activeSection === "api" && (
            <div>
              <h1
                style={{
                  margin: "0 0 16px",
                  fontFamily: "var(--font-poster)",
                  fontSize: "clamp(32px, 5vw, 44px)",
                  textTransform: "uppercase",
                  color: "#0C0C0E",
                }}
              >
                REST &amp; Socket API
              </h1>
              <div style={{ overflowX: "auto", marginTop: "20px" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontFamily: "var(--font-mono)",
                    fontSize: "13px",
                  }}
                >
                  <thead>
                    <tr style={{ background: "#FAF4EC", textAlign: "left" }}>
                      <th style={{ padding: "12px", border: "1px solid #DFD5C7" }}>METHOD</th>
                      <th style={{ padding: "12px", border: "1px solid #DFD5C7" }}>ENDPOINT</th>
                      <th style={{ padding: "12px", border: "1px solid #DFD5C7" }}>DESCRIPTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ padding: "10px 12px", border: "1px solid #DFD5C7", color: "#F23B13", fontWeight: 700 }}>POST</td>
                      <td style={{ padding: "10px 12px", border: "1px solid #DFD5C7" }}>/api/rooms/create</td>
                      <td style={{ padding: "10px 12px", border: "1px solid #DFD5C7" }}>Create collaborative room</td>
                    </tr>
                    <tr>
                      <td style={{ padding: "10px 12px", border: "1px solid #DFD5C7", color: "#047857", fontWeight: 700 }}>GET</td>
                      <td style={{ padding: "10px 12px", border: "1px solid #DFD5C7" }}>/api/rooms/:roomId</td>
                      <td style={{ padding: "10px 12px", border: "1px solid #DFD5C7" }}>Retrieve room state and participants</td>
                    </tr>
                    <tr>
                      <td style={{ padding: "10px 12px", border: "1px solid #DFD5C7", color: "#1D4ED8", fontWeight: 700 }}>POST</td>
                      <td style={{ padding: "10px 12px", border: "1px solid #DFD5C7" }}>/api/invites/create</td>
                      <td style={{ padding: "10px 12px", border: "1px solid #DFD5C7" }}>Generate room invite link</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </article>
      </main>
    </div>
  );
}
