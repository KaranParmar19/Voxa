import { useEffect, useState } from "react";
import { Braces, Check, Copy, Headphones, Keyboard, Layers, Network, Terminal } from "lucide-react";
import Library from "./Library";
import { API_URL } from "../services/api";

const chapters = [
  {
    id: "quickstart", label: "Quickstart", icon: Terminal,
    intro: "Start a room to sketch, write code and talk with your team. Everyone joins the same workspace through one link.",
    parts: [
      ["Create a room", "Sign in, open your dashboard and pick a Quick-Start template or enter a custom room name. To create one from the command line, replace <TOKEN> with your access token and run this request."],
      ["Invite your team", "Open the room and select Invite in the toolbar to copy its link. Send it to your teammates. For a time-limited invite, the room host can use /api/invites/create."],
      ["Start working", "Choose Whiteboard to draw, Code to edit together, or Split view to keep diagramming and code open side by side. Use the sidebar button to open chat without leaving your work."],
    ],
    example: ["cURL", `curl -X POST ${API_URL}/rooms/create \\
  -H "Authorization: Bearer <TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"name": "Architecture Session"}'`],
  },
  {
    id: "architecture", label: "Architecture", icon: Network,
    intro: "A room ID connects the canvas, editor, chat and voice call. Each tool handles its own kind of data.",
    parts: [
      ["Fabric.js canvas", "Fabric.js represents each stroke, shape and wireframe as an object. Snap guides help you align objects. Live cursors show where teammates are working."],
      ["Socket.IO relay", "The server routes drawing events, chat messages and editor updates to participants in the same room. It also helps browsers set up voice connections."],
      ["Room history", "When you reopen a room, the client loads the saved board and requests recent messages. Scroll up in chat to load older messages."],
    ],
  },
  {
    id: "crdt", label: "Yjs synchronization", icon: Layers,
    intro: "Two people can edit the same file at once. Yjs uses a conflict-free replicated data type (CRDT) to merge their edits without locking the file.",
    parts: [
      ["Send local changes", "Monaco binds to a shared text named monaco. Each local change produces a binary update. The client sends it to the room as an array of bytes."],
      ["Apply incoming changes", "When the relay delivers an update, convert it back to a Uint8Array. Mark its origin as remote so the listener won’t send it back to the server."],
    ],
    example: ["JavaScript", `import * as Y from "yjs";

const doc = new Y.Doc();
const text = doc.getText("monaco");

doc.on("update", (update, origin) => {
  if (origin === "remote") return;
  socket.emit("yjs-update", {
    roomId, update: Array.from(update)
  });
});

socket.on("yjs-update", bytes => {
  Y.applyUpdate(doc, new Uint8Array(bytes), "remote");
});`],
  },
  {
    id: "webrtc", label: "WebRTC audio", icon: Headphones,
    intro: "Use the microphone control to mute or unmute yourself. The headphones button plays your own microphone back to you so you can check your audio.",
    parts: [
      ["How a call connects", "Browsers exchange connection details through Socket.IO using sending-signal and returning-signal. Once the connection is ready, WebRTC carries the audio between peers."],
      ["If nobody can hear you", "Open Settings to run the live microphone check, verify site permissions in your browser, and confirm the room microphone is unmuted."],
    ],
  },
  {
    id: "api", label: "REST & Socket API", icon: Braces,
    intro: "Send your access token in the Authorization header as Bearer <TOKEN>. Replace :roomId with the ID returned when you create a room.",
    tables: [
      ["REST endpoints", [
        ["POST", "/api/rooms/create", "Create a room with an optional name."],
        ["POST", "/api/rooms/join", "Join a room by ID."],
        ["PATCH", "/api/rooms/:roomId", "Rename a room as its host."],
        ["GET", "/api/rooms/:roomId", "Load the board and participant list."],
        ["GET", "/api/rooms/:roomId/messages", "Read a page of chat history."],
        ["POST", "/api/invites/create", "Create an invite as the host with optional role, expiry, and max uses."],
        ["PUT", "/api/invites/role", "Update a participant’s role."],
      ]],
      ["Socket.IO events", [
        ["draw-data", "Send a canvas object or clear the board."],
        ["yjs-update", "Relay a shared editor update."],
        ["chat-message", "Send a message to the room."],
        ["sending-signal", "Send a WebRTC connection offer."],
        ["returning-signal", "Return the peer’s answer."],
      ]],
    ],
  },
  {
    id: "shortcuts", label: "Keyboard shortcuts", icon: Keyboard,
    intro: "Move between sketching, coding, and room navigation without lifting your hands from the keyboard.",
    shortcuts: [
      ["Open Command Palette", "Ctrl + K"],
      ["Switch Whiteboard / Split / Code", "Alt + 1 / 2 / 3"],
      ["Cycle canvas grid", "G"],
      ["Toggle microphone", "Shift + M"],
      ["Focus Dashboard search", "/"],
      ["Focus New Room input", "N"],
      ["Select tool", "V"],
      ["Pen tool", "P"],
      ["Object eraser", "E"],
      ["Rectangle / Circle", "R / O"],
      ["Text / Sticky note", "T / S"],
      ["Undo / Redo canvas action", "Ctrl + Z / Y"],
      ["Show shortcuts overlay", "?"],
    ],
  },
].map((chapter) => ({
  ...chapter,
  search: [
    chapter.label,
    chapter.intro,
    ...(chapter.parts || []).flat(),
    ...(chapter.example || []),
    ...(chapter.tables || []).flat(3),
    ...(chapter.shortcuts || []).flat(),
  ].join(" "),
}));

function Example({ example: [language, source] }) {
  const [status, setStatus] = useState("Copy");
  useEffect(() => {
    if (status === "Copy") return;
    const timer = setTimeout(() => setStatus("Copy"), 2400);
    return () => clearTimeout(timer);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(source);
      setStatus("Copied");
    } catch {
      setStatus("Select code to copy");
    }
  }

  return (
    <div className="library-example">
      <div>
        <Terminal size={16} aria-hidden="true" /> {language}
        <button type="button" onClick={copy} aria-live="polite">
          {status === "Copied" ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />} {status}
        </button>
      </div>
      <pre tabIndex={0}><code>{source}</code></pre>
    </div>
  );
}

function CopyTokenButton({ value }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      /* Ignore clipboard errors */
    }
  }

  return (
    <button
      type="button"
      className="library-api-copy"
      onClick={handleCopy}
      title={`Copy ${value}`}
      aria-label={`Copy ${value}`}
    >
      {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
    </button>
  );
}

export default function Docs() {
  return (
    <Library entries={chapters}>
      {(visibleChapters) =>
        visibleChapters.map(({ id, label, intro, parts, example, tables, shortcuts }) => {
          const chapterNum = chapters.findIndex((c) => c.id === id) + 1;
          return (
            <article className="library-entry" id={id} key={id} tabIndex={-1} aria-labelledby={id + "-title"}>
              <div className="chapter-heading">
                <span aria-hidden="true">0{chapterNum}</span>
                <h2 id={id + "-title"}>{label}</h2>
              </div>
              <p>{intro}</p>
              {parts?.map(([heading, body], step) => (
                <section key={heading}>
                  <h3>{heading}</h3>
                  <p>{body}</p>
                  {example && step === 0 && <Example example={example} />}
                </section>
              ))}
              {tables?.map(([heading, rows]) => (
                <section key={heading}>
                  <h3>{heading}</h3>
                  <dl className="library-api">
                    {rows.map((row) => {
                      const pathOrEvent = row.at(-2);
                      return (
                        <div key={row[0] + row[1]}>
                          <dt>
                            {row.length === 3 && <b>{row[0]}</b>}
                            <code>{pathOrEvent}</code>
                            <CopyTokenButton value={pathOrEvent} />
                          </dt>
                          <dd>{row.at(-1)}</dd>
                        </div>
                      );
                    })}
                  </dl>
                </section>
              ))}
              {shortcuts && (
                <div className="docs-kbd-grid">
                  {shortcuts.map(([action, combo]) => (
                    <div className="docs-kbd-row" key={action}>
                      <span>{action}</span>
                      <kbd>{combo}</kbd>
                    </div>
                  ))}
                </div>
              )}
            </article>
          );
        })
      }
    </Library>
  );
}
