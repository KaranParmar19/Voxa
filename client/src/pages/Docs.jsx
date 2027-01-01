import { useEffect, useState } from "react";
import {
  ArrowRight,
  Braces,
  Check,
  Container,
  Copy,
  Database,
  ExternalLink,
  Headphones,
  Keyboard,
  Layers,
  Network,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import Library from "./Library";
import { API_URL } from "../services/api";
import "./docs.css";

const API_GROUPS = [
  {
    id: "auth",
    label: "Auth",
    rows: [
      ["GET", "/api/auth/providers", "Public", "Returns enabled sign-in methods (Google OAuth, Google token auth, and Cloudflare Turnstile site key when active)."],
      ["POST", "/api/auth/signup", "Public", "Creates an email/password account, validates input, applies signup rate limits and optional Turnstile checks, and returns a 30-day JWT."],
      ["POST", "/api/auth/login", "Public", "Verifies credentials with bcrypt and returns a 30-day JWT. Accounts created through Google reject password login with a clear hint."],
      ["GET", "/api/auth/google", "Public", "Starts Google OAuth 2.0 with an HMAC-SHA256 signed state parameter carrying the sanitized next path and origin page."],
      ["GET", "/api/auth/google/callback", "Public", "Verifies the signed state, stores a SHA-256 hashed 256-bit one-time code in MongoDB (60s TTL), and redirects to the frontend with ?code=."],
      ["POST", "/api/auth/exchange-code", "Public", "Atomically consumes the one-time code via findOneAndDelete and returns the user profile, JWT, and safe next path."],
      ["GET", "/api/auth/me", "Bearer JWT", "Returns the authenticated user profile and linked sign-in providers."],
      ["PUT", "/api/auth/me", "Bearer JWT", "Updates the current user's display name (1 to 60 characters)."],
    ],
  },
  {
    id: "rooms",
    label: "Rooms",
    rows: [
      ["POST", "/api/rooms/create", "Bearer JWT", "Creates a room with an optional name and starter templateId (architecture, wireframe, pair-coding, or blank)."],
      ["POST", "/api/rooms/join", "Bearer JWT", "Joins an open room by its 6-character roomId and adds the user to participants."],
      ["GET", "/api/rooms/my-rooms", "Bearer JWT", "Lists rooms where the authenticated user is a participant, ordered by most recently updated."],
      ["GET", "/api/rooms/:roomId", "Bearer JWT", "Loads room metadata, whiteboardObjects, participant list, and role map (excludes binary Yjs snapshots)."],
      ["PATCH", "/api/rooms/:roomId", "Bearer JWT", "Renames a room (host only)."],
      ["DELETE", "/api/rooms/:roomId", "Bearer JWT", "Deletes a room (host only) or removes the caller from participants."],
      ["GET", "/api/rooms/:roomId/messages", "Bearer JWT", "Cursor-paginates chat history or object-anchored threads (?before, ?objectId, ?pins=1) using compound indexes."],
    ],
  },
  {
    id: "invites",
    label: "Invites & Uploads",
    rows: [
      ["POST", "/api/invites/create", "Bearer JWT", "Creates a host-scoped invite token with role (editor or viewer), expiry hours, and optional max uses."],
      ["POST", "/api/invites/join", "Bearer JWT", "Validates an invite token, enforces expiry and atomic max-use limits, and joins the room with the assigned role."],
      ["PUT", "/api/invites/access", "Bearer JWT", "Toggles invite-only room locking (host only)."],
      ["PUT", "/api/invites/role", "Bearer JWT", "Changes a participant's role between editor and viewer live (host only)."],
      ["DELETE", "/api/invites/kick", "Bearer JWT", "Removes a participant from the room (host only)."],
      ["DELETE", "/api/invites/:token", "Bearer JWT", "Revokes an invite link without removing existing room members."],
      ["POST", "/api/upload", "Bearer JWT", "Uploads a single raster image, PDF, or text/JSON file (10 MB cap). Blocks SVG and assigns server-controlled extensions."],
    ],
  },
  {
    id: "system",
    label: "System",
    rows: [
      ["GET", "/api/health", "Public", "Reports HTTP liveness, uptimeSeconds, and MongoDB connection state (200 connected, 503 disconnected)."],
      ["GET", "/api/ready", "Public", "Readiness probe matching /api/health for container orchestrators and reverse proxies."],
      ["GET", "/metrics", "Bearer METRICS_TOKEN", "Exposes Prometheus counters and active Socket.IO gauges. Disabled (404) in production when METRICS_TOKEN is unset."],
    ],
  },
  {
    id: "socket",
    label: "Socket Events",
    rows: [
      ["WS", "join-room", "Socket JWT", "Verifies room membership, registers live presence, and replays current whiteboard state and participant roster."],
      ["WS", "draw-data", "Socket JWT", "Broadcasts Fabric.js object additions, moves, deletes, or clears to room peers and persists changes to MongoDB."],
      ["WS", "cursor-move", "Socket JWT", "Broadcasts live cursor coordinates using socket.volatile.emit so slow clients drop stale pointer frames."],
      ["WS", "yjs-update", "Socket JWT", "Relays binary Yjs CRDT code deltas across the room and persists debounced Buffer snapshots to Room.codeState."],
      ["WS", "chat-message", "Socket JWT", "Persists and broadcasts room chat or object-anchored threads. Uses clientId for idempotent retry deduplication."],
      ["WS", "sending-signal", "Socket JWT", "Forwards an initiator's WebRTC SDP offer or ICE signal to a target peer socket."],
      ["WS", "returning-signal", "Socket JWT", "Returns the receiving peer's WebRTC answer signal to complete the direct audio connection."],
    ],
  },
];

const SCHEMA_ROWS = [
  ["User", "email (unique), googleId (sparse)", "Stores display name, email, optional bcrypt password hash, Google link status, and avatar URL."],
  ["Room", "roomId (unique), { participants, updatedAt }, { host, isActive }", "Stores room metadata, participant role map, inviteOnly lock, whiteboardObjects array, and binary Yjs codeState (select: false)."],
  ["Message", "{ roomId, createdAt, _id }, { roomId, anchor.objectId, createdAt, _id }, unique partial { roomId, senderId, clientId }", "Dedicated collection avoiding MongoDB's 16 MB document ceiling, supporting deterministic pagination and idempotent chat retries."],
  ["Invite", "token (unique), roomId", "Stores role-scoped invite tokens, expiration timestamps, revocation state, and atomic use counters."],
  ["AuthCode", "codeHash (unique), expiresAt (TTL: 0s)", "Stores only the SHA-256 hash of single-use OAuth exchange codes for 60 seconds; consumed atomically via findOneAndDelete."],
];

const ENV_ROWS = [
  ["MONGO_URI", "Required", "MongoDB connection URI (Atlas SRV URI in production). Startup fails fast if missing or placeholder."],
  ["JWT_SECRET", "Required", "Signing secret for 30-day session JWTs. Must be at least 32 characters in production."],
  ["SESSION_SECRET", "Recommended", "HMAC-SHA256 signing key for OAuth state CSRF tokens. Falls back to JWT_SECRET with a startup warning."],
  ["CLIENT_URL", "Required", "Comma-separated allowed frontend origins for CORS and OAuth redirects (e.g. https://voxa.kp5336464.workers.dev)."],
  ["SERVER_URL", "Recommended", "Public backend origin for OAuth callback and upload URLs. Automatically falls back to RENDER_EXTERNAL_URL."],
  ["GOOGLE_CLIENT_ID / SECRET", "Optional", "Enables Google OAuth 2.0 and GIS token sign-in. Omit to run with email and password only."],
  ["TURNSTILE_SITE_KEY / SECRET", "Optional", "Enables fail-closed Cloudflare Turnstile verification on signup and login, checked against TURNSTILE_HOSTNAMES."],
  ["METRICS_TOKEN", "Optional", "Protects GET /metrics with timing-safe Bearer auth. When unset in production, /metrics returns 404."],
];

const SHORTCUT_GROUPS = [
  {
    title: "Workspace & Navigation",
    items: [
      ["Open Command Palette", "Ctrl + K"],
      ["Switch Whiteboard / Split / Code", "Alt + 1 / 2 / 3"],
      ["Toggle microphone", "Shift + M"],
      ["Focus Dashboard search", "/"],
      ["Focus New Room input", "N"],
      ["Show shortcuts overlay", "?"],
    ],
  },
  {
    title: "Canvas & Drawing Tools",
    items: [
      ["Select tool", "V"],
      ["Pencil tool", "P"],
      ["Object eraser", "E"],
      ["Rectangle / Circle", "R / O"],
      ["Text / Sticky note", "T / S"],
      ["Cycle canvas grid", "G"],
      ["Undo / Redo canvas action", "Ctrl + Z / Y"],
    ],
  },
];

const chapters = [
  {
    id: "quickstart",
    label: "Quickstart",
    icon: Terminal,
    intro: "Create a room, share one invite link, and move between whiteboard diagramming, collaborative code editing, room chat, and peer-to-peer voice in the same browser tab.",
    parts: [
      ["1. Open a room from templates or the API", "Sign in via email or Google OAuth, then pick one of four starter templates on the Dashboard (System Architecture, Sprint Wireframe, Pair Coding, or Blank Studio). You can also provision a room directly through the REST API using your Bearer token."],
      ["2. Share access with role-scoped links", "Select Invite in the room toolbar to copy the room link or generate a role-scoped invitation (editor or viewer) with an expiration window and optional max-use cap."],
      ["3. Work side by side without tab switching", "Use Alt + 1 for full Whiteboard, Alt + 2 for Split view (board + Monaco code editor), and Alt + 3 for focused Code mode. Pin chat messages directly to board objects or selected code ranges so discussion stays tied to context."],
    ],
    figure: {
      src: "/docs/screen-dashboard.png",
      width: 1920,
      height: 1080,
      chrome: "voxa / dashboard",
      alt: "Voxa Studio Dashboard showing New Room, Join a Room, Quick-Start Templates, and searchable Recent Rooms list",
      captionTitle: "Studio Dashboard.",
      caption: "Launch from starter templates, join by 6-character code or pasted link, and filter recent rooms by name or participant.",
    },
    codeTabs: [
      {
        label: "cURL",
        source: `curl -X POST ${API_URL}/rooms/create \\
  -H "Authorization: Bearer <TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"name": "Checkout API Review", "templateId": "architecture"}'`,
      },
      {
        label: "JavaScript",
        source: `const response = await fetch("${API_URL}/rooms/create", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${token}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    name: "Checkout API Review",
    templateId: "architecture",
  }),
});
const room = await response.json(); // { roomId: "AB12CD", ... }`,
      },
    ],
  },
  {
    id: "architecture",
    label: "System architecture",
    icon: Network,
    intro: "Voxa separates static edge delivery from stateful real-time synchronization. A single room ID ties together the Fabric.js canvas, Yjs document state, Socket.IO room channel, and WebRTC voice mesh. Switch focus layers below to trace each runtime path.",
    interactiveArchitecture: true,
    flowCards: [
      ["01 · CLIENT LAYER", "Off-React canvas & split bundles", "Fabric.js canvas mutations run on direct refs and a dual 2D pencil overlay so drawing never triggers React re-renders. Room and Monaco submodules split via Vite manualChunks for fast edge loads."],
      ["02 · EDGE LAYER", "Cloudflare Workers + Keepalive", "Serves the Vite SPA globally with SPA fallback routing, Cross-Origin-Opener-Policy headers for OAuth, optional Turnstile checks, and a */10 Cron worker pinging /api/health to keep the backend warm."],
      ["03 · REALTIME ORIGIN", "Express 5 + Socket.IO relay", "Authenticates every WebSocket handshake with JWT, isolates traffic by room ID, routes volatile cursor updates, and relays SDP/ICE signaling without carrying voice audio."],
      ["04 · DURABLE STATE", "MongoDB Atlas + TTL collections", "Persists whiteboard objects, binary Yjs snapshots, normalized chat history, atomic invite counts, and 60-second SHA-256 OAuth codes with compound indexes."],
    ],
    secondaryFigure: {
      src: "/docs/screen-whiteboard.png",
      width: 1920,
      height: 1080,
      chrome: "voxa / room / whiteboard",
      alt: "Voxa collaborative whiteboard displaying a System Architecture node diagram, drawing tool rail, top status bar with voice controls, and docked Room Chat",
      captionTitle: "Infinite whiteboard workspace.",
      caption: "Fabric.js manages vector objects, snapping, undo/redo, and raster image drops while live presence and chat stay docked alongside.",
    },
  },
  {
    id: "crdt",
    label: "Live code & Yjs CRDT",
    icon: Layers,
    intro: "Multiple engineers can edit the same Monaco buffer simultaneously without file locks or manual merges. Yjs encodes local edits as compact binary deltas and merges concurrent updates deterministically.",
    parts: [
      ["Binary delta relay", "Monaco binds to a shared Y.Text named monaco. Local edits emit Uint8Array deltas over yjs-update; incoming deltas apply with origin 'remote' so listeners never echo updates back to the server."],
      ["Snapshot recovery", "The server merges incoming deltas into an in-memory room Y.Doc and persists debounced binary snapshots to Room.codeState (Buffer). Reconnecting peers receive the full document state on join."],
      ["Synchronized code execution", "The Code tab runs C++, Python, JavaScript, Rust, and Go snippets against Wandbox with live compiler resolution and retry recovery, falls back to an isolated browser Worker sandbox for JavaScript when remote rate limits hit, and broadcasts stdout, stderr, and execution timing to the room."],
    ],
    figure: {
      src: "/docs/screen-split-code.png",
      width: 1920,
      height: 1080,
      chrome: "voxa / room / split-view (Alt + 2)",
      alt: "Voxa split workspace showing the System Architecture whiteboard on the left, Monaco C++ editor with Live Sync badge and console output in the middle, and Room Chat on the right",
      captionTitle: "Split board and code view.",
      caption: "Switch with Alt + 2 to keep diagrams visible beside the Yjs-synchronized Monaco editor and shared execution console.",
    },
    codeTabs: [
      {
        label: "Yjs + Socket.IO",
        source: `import * as Y from "yjs";

const doc = new Y.Doc();
const yText = doc.getText("monaco");

// Emit only local changes to avoid echo loops
doc.on("update", (update, origin) => {
  if (origin === "remote") return;
  socket.emit("yjs-update", {
    roomId,
    update: Array.from(update),
  });
});

// Apply binary deltas arriving from room peers
socket.on("yjs-update", (bytes) => {
  Y.applyUpdate(doc, new Uint8Array(bytes), "remote");
});`,
      },
    ],
  },
  {
    id: "webrtc",
    label: "Peer-to-peer WebRTC voice",
    icon: Headphones,
    intro: "Voice channels connect directly between participant browsers using simple-peer. Socket.IO only coordinates the handshake so audio packets never route through the Node.js server.",
    flowCards: [
      ["01 · PEER DISCOVERY", "Room roster handshake", "When a participant enables their microphone, the server shares active voice socket IDs in the room so peers initiate WebRTC offers cleanly."],
      ["02 · SIGNALING BRIDGE", "SDP & ICE via Socket.IO", "Browsers exchange connection offers through sending-signal and answers through returning-signal over the authenticated Socket.IO channel."],
      ["03 · DIRECT MEDIA", "Peer-to-peer audio mesh", "Once connected, Opus audio streams flow directly browser to browser. Live speaking rings update presence avatars across the room header."],
      ["04 · AUDIO SELF-CHECK", "Loopback & mic diagnostics", "Use Shift + M to mute or unmute, click the Headphones button for local loopback monitoring, or run the live input meter on the Settings page."],
    ],
    callout: {
      tone: "note",
      title: "Mesh scaling note",
      body: "Full-mesh peer-to-peer audio works best for small engineering rooms (2 to 6 active speakers) because each browser maintains one uplink per peer. Larger calls require an SFU such as LiveKit or mediasoup.",
    },
  },
  {
    id: "security",
    label: "Auth, invites & security",
    icon: ShieldCheck,
    intro: "Voxa never places bearer JWTs in browser redirect URLs and validates every trust boundary on the server, including OAuth CSRF state, atomic one-time codes, role checks, and file uploads.",
    parts: [
      ["Zero-token-in-URL Google OAuth 2.0", "GET /api/auth/google attaches an HMAC-SHA256 signed state parameter (10-minute expiry, verified with crypto.timingSafeEqual) to block login-CSRF. After Google confirms identity, the callback persists only the SHA-256 hash of a 256-bit random code in MongoDB (60-second TTL) and redirects with ?code=. The client exchanges that code once over POST /api/auth/exchange-code, which consumes it atomically via AuthCode.findOneAndDelete."],
      ["Role-scoped room invites", "Room hosts can lock a room to invite-only, generate links scoped to editor or viewer roles with expiry and max-use caps, change participant roles live, or revoke links without kicking existing members."],
      ["Edge & API hardening", "Express runs with Helmet (production HSTS, nosniff, frame restrictions), CF-Connecting-IP aware per-endpoint rate limiting (rate-limiter-flexible), bounded payload parsers (512 KB JSON), optional fail-closed Cloudflare Turnstile verification on signup and login, SVG upload blocking with server-controlled extensions, and Bearer-gated /metrics."],
    ],
    figure: {
      src: "/docs/screen-invite.png",
      width: 1920,
      height: 1080,
      chrome: "voxa / room / share-dialog",
      alt: "Voxa Share Room modal displaying room code copy controls, room access selector, and role-scoped time-limited invitation creator",
      captionTitle: "Role-scoped room sharing.",
      caption: "Issue view-only or editor invite links with expiration windows, or lock the room so only invited teammates can enter.",
    },
    callout: {
      tone: "warn",
      title: "Upload sandboxing",
      body: "POST /api/upload rejects image/svg+xml to prevent stored XSS, derives filenames strictly from an allowlisted MIME map, and serves /uploads with X-Content-Type-Options: nosniff and Content-Security-Policy: default-src 'none'; sandbox.",
    },
  },
  {
    id: "data-model",
    label: "Data model & indexing",
    icon: Database,
    intro: "MongoDB collections are normalized around read patterns, pagination stability, and duplicate prevention under flaky connections.",
    schemaRows: SCHEMA_ROWS,
    callout: {
      tone: "note",
      title: "Idempotent chat delivery",
      body: "Each chat send carries a client-generated clientId. A unique partial compound index on { roomId, senderId, clientId } guarantees socket retries acknowledge one durable document instead of inserting duplicates.",
    },
  },
  {
    id: "api",
    label: "REST & Socket API",
    icon: Braces,
    intro: "Protected REST routes expect Authorization: Bearer <TOKEN>. Socket.IO connections pass the same JWT in handshake auth ({ token }). Filter by group below or click any route to copy it.",
    apiReference: true,
  },
  {
    id: "deployment",
    label: "Self-hosting & Docker",
    icon: Container,
    intro: "Run the entire stack locally with Node 22 and MongoDB, build the hardened non-root Docker image for any container host, or deploy the split Cloudflare Workers + Render architecture directly from Git.",
    codeTabs: [
      {
        label: "Docker",
        source: `# Build and run the non-root Node 22 Alpine backend container
cd server
docker build -t voxa-server .
docker run --rm -p 5001:5001 --env-file .env voxa-server

# Built-in HEALTHCHECK probes http://127.0.0.1:5001/api/health every 30s`,
      },
      {
        label: "Local dev",
        source: `# Terminal 1: Express 5 + Socket.IO backend (port 5001)
cd server && npm install && cp .env.example .env && npm run dev

# Terminal 2: React 19 + Vite frontend (port 5173, proxies /api & /socket.io)
cd client && npm install && cp .env.example .env && npm run dev`,
      },
      {
        label: "Cloudflare Workers",
        source: `# Build static assets pointed at your live backend and deploy to Cloudflare edge
cd client
VITE_SERVER_URL="https://voxa-server-g9at.onrender.com" npm run build
npx wrangler deploy`,
      },
    ],
    envRows: ENV_ROWS,
  },
  {
    id: "shortcuts",
    label: "Keyboard shortcuts",
    icon: Keyboard,
    intro: "Move between sketching, code editing, and room controls without leaving the keyboard.",
    shortcutGroups: SHORTCUT_GROUPS,
  },
].map((chapter) => ({
  ...chapter,
  search: [
    chapter.label,
    chapter.intro,
    ...(chapter.parts || []).flat(),
    ...(chapter.flowCards || []).flat(),
    ...(chapter.codeTabs || []).flatMap((t) => [t.label, t.source]),
    ...(chapter.schemaRows || []).flat(),
    ...(chapter.envRows || []).flat(),
    ...(chapter.apiReference ? API_GROUPS.flatMap((g) => [g.label, ...g.rows.flat()]) : []),
    ...(chapter.shortcutGroups || []).flatMap((g) => [g.title, ...g.items.flat()]),
    chapter.callout ? `${chapter.callout.title} ${chapter.callout.body}` : "",
  ].join(" "),
}));

function CopyEndpointButton({ value }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 1800);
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
      className="docs-endpoint-copy"
      onClick={handleCopy}
      aria-live="polite"
    >
      {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      {copied ? "Copied" : "Copy URL"}
    </button>
  );
}

function CodeBlock({ tabs }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [status, setStatus] = useState("Copy");
  const current = tabs[activeIndex] || tabs[0];

  useEffect(() => {
    if (status === "Copy") return undefined;
    const timer = setTimeout(() => setStatus("Copy"), 2200);
    return () => clearTimeout(timer);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(current.source);
      setStatus("Copied");
    } catch {
      setStatus("Select code to copy");
    }
  }

  return (
    <div className="library-example">
      <div>
        {tabs.length > 1 ? (
          <div className="docs-code-tabs" role="tablist" aria-label="Code example format">
            {tabs.map((tab, idx) => (
              <button
                key={tab.label}
                type="button"
                role="tab"
                className="docs-code-tab"
                aria-selected={activeIndex === idx}
                onClick={() => {
                  setActiveIndex(idx);
                  setStatus("Copy");
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : (
          <>
            <Terminal size={15} aria-hidden="true" /> {current.label}
          </>
        )}
        <button type="button" onClick={copy} aria-live="polite">
          {status === "Copied" ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />} {status}
        </button>
      </div>
      <pre tabIndex={0}><code>{current.source}</code></pre>
    </div>
  );
}

function CopyTokenButton({ value }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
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

const ARCH_VIEWS = [
  {
    id: "all",
    label: "Full topology",
    summary: "Complete production layout: Cloudflare Workers serves static assets and runs the 10-minute health keepalive, Node 22 handles REST and Socket.IO state with MongoDB Atlas, and peers stream audio directly over WebRTC.",
    active: ["clientA", "clientB", "edge", "server", "keepalive", "mongo", "external", "edgeLink", "apiLink", "peerSignal", "p2pVoice", "keepaliveLink", "mongoLink", "extLink"],
  },
  {
    id: "sync",
    label: "Realtime sync",
    summary: "Canvas strokes, binary Yjs CRDT deltas, volatile cursors, and clientId-deduplicated chat flow from Client A through Express 5 + Socket.IO into MongoDB Atlas and fan out to Client B in the same room.",
    active: ["clientA", "clientB", "server", "mongo", "apiLink", "peerSignal", "mongoLink"],
  },
  {
    id: "auth",
    label: "Auth & OAuth",
    summary: "Cloudflare Edge delivers the SPA with COOP headers; Express verifies Turnstile and Google OAuth 2.0 via HMAC-SHA256 state, stores a 60-second SHA-256 AuthCode in MongoDB, and exchanges it once for a 30-day JWT.",
    active: ["clientA", "edge", "server", "mongo", "external", "edgeLink", "apiLink", "mongoLink", "extLink"],
  },
  {
    id: "voice",
    label: "P2P voice & code",
    summary: "Socket.IO exchanges SDP/ICE signaling between Client A and Client B, then encrypted Opus audio travels directly browser-to-browser with zero server media hop. Code runs hit Wandbox or the browser JS sandbox.",
    active: ["clientA", "clientB", "server", "external", "apiLink", "peerSignal", "p2pVoice", "extLink"],
  },
];

function ArchitectureDiagram() {
  const [viewId, setViewId] = useState("all");
  const current = ARCH_VIEWS.find((item) => item.id === viewId) || ARCH_VIEWS[0];
  const dim = (key) => (current.active.includes(key) ? 1 : 0.22);

  return (
    <figure className="docs-figure docs-arch-figure">
      <div className="docs-figure-chrome">
        <span className="docs-figure-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span>voxa / system-architecture.svg</span>
        <a
          className="docs-arch-open"
          href="/docs/architecture.svg"
          target="_blank"
          rel="noreferrer"
        >
          Open SVG <ExternalLink size={12} aria-hidden="true" />
        </a>
      </div>

      <div className="docs-arch-toolbar" role="group" aria-label="Highlight system architecture data flow">
        {ARCH_VIEWS.map((view) => (
          <button
            key={view.id}
            type="button"
            className="docs-arch-tab"
            aria-pressed={viewId === view.id}
            onClick={() => setViewId(view.id)}
          >
            {view.label}
          </button>
        ))}
      </div>

      <div className="docs-figure-media is-diagram">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 1040 540"
          width="1040"
          height="540"
          className="docs-arch-svg"
          role="img"
          aria-labelledby="docs-arch-title docs-arch-desc"
        >
          <title id="docs-arch-title">Voxa Studio System Architecture Diagram</title>
          <desc id="docs-arch-desc">
            Interactive architecture diagram showing Browser Client A and Peer Browser B communicating over direct P2P WebRTC voice and Socket.IO to a Node 22 Express 5 server backed by MongoDB Atlas, Cloudflare Workers static edge, Cloudflare Cron keepalive, Google OAuth 2.0, Turnstile, and Wandbox compilers.
          </desc>

          <defs>
            <marker id="docs-arrow-ink" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 1 1 L 9 5 L 1 9 z" fill="#0C0C0E" />
            </marker>
            <marker id="docs-arrow-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 1 1 L 9 5 L 1 9 z" fill="#B62B0E" />
            </marker>
            <marker id="docs-arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 1 1 L 9 5 L 1 9 z" fill="#1E3A8A" />
            </marker>
          </defs>

          <rect width="1040" height="540" rx="14" fill="#FAF4EC" stroke="#0C0C0E" strokeWidth="2" />

          <text x="28" y="34" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="13.5" fontWeight="800" fill="#0C0C0E" letterSpacing="0.06em">
            VOXA STUDIO : SYSTEM ARCHITECTURE
          </text>
          <text x="1012" y="34" textAnchor="end" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="11.5" fontWeight="700" fill="#3F3B36">
            React 19 · Express 5 · Socket.IO · Yjs · WebRTC · MongoDB Atlas · Cloudflare
          </text>
          <line x1="28" y1="48" x2="1012" y2="48" stroke="#0C0C0E" strokeOpacity="0.2" strokeWidth="1.5" />

          {/* Browser Client A */}
          <g transform="translate(28, 68)" opacity={dim("clientA")} style={{ transition: "opacity 160ms ease" }}>
            <rect x="4" y="5" width="268" height="252" rx="10" fill="#0C0C0E" />
            <rect x="0" y="0" width="268" height="252" rx="10" fill="#FFFFFF" stroke="#0C0C0E" strokeWidth="2" />
            <rect x="0" y="0" width="268" height="34" rx="8" fill="#0C0C0E" />
            <rect x="0" y="24" width="268" height="10" fill="#0C0C0E" />
            <text x="14" y="22" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="12" fontWeight="800" fill="#FAF4EC">
              BROWSER CLIENT A (REACT 19 + VITE)
            </text>

            <rect x="14" y="46" width="240" height="40" rx="6" fill="#FFE600" stroke="#0C0C0E" strokeWidth="1.5" />
            <text x="24" y="63" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="12" fontWeight="800" fill="#0C0C0E">
              Fabric.js Infinite Whiteboard
            </text>
            <text x="24" y="78" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fill="#0C0C0E">
              Off-React refs + dual 2D ink overlay
            </text>

            <rect x="14" y="96" width="240" height="40" rx="6" fill="#FAF4EC" stroke="#0C0C0E" strokeWidth="1.5" />
            <text x="24" y="113" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="12" fontWeight="800" fill="#0C0C0E">
              Monaco Editor + Yjs CRDT
            </text>
            <text x="24" y="128" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fill="#3F3B36">
              manualChunks split · binary delta sync
            </text>

            <rect x="14" y="146" width="240" height="40" rx="6" fill="#FAF4EC" stroke="#0C0C0E" strokeWidth="1.5" />
            <text x="24" y="163" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="12" fontWeight="800" fill="#0C0C0E">
              Room Chat &amp; Object Threads
            </text>
            <text x="24" y="178" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fill="#3F3B36">
              clientId retry deduplication · pins
            </text>

            <rect x="14" y="196" width="240" height="42" rx="6" fill="#B62B0E" stroke="#0C0C0E" strokeWidth="1.5" />
            <text x="24" y="214" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="12" fontWeight="800" fill="#FAF4EC">
              WebRTC Voice Mesh (simple-peer)
            </text>
            <text x="24" y="229" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fill="#FAF4EC">
              Opus P2P audio · speaking detection
            </text>
          </g>

          {/* Browser Client B */}
          <g transform="translate(28, 376)" opacity={dim("clientB")} style={{ transition: "opacity 160ms ease" }}>
            <rect x="3" y="4" width="268" height="96" rx="10" fill="#0C0C0E" />
            <rect x="0" y="0" width="268" height="96" rx="10" fill="#FFFFFF" stroke="#0C0C0E" strokeWidth="2" />
            <rect x="0" y="0" width="268" height="30" rx="8" fill="#1E3A8A" />
            <rect x="0" y="20" width="268" height="10" fill="#1E3A8A" />
            <text x="14" y="20" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="11.5" fontWeight="800" fill="#FAF4EC">
              BROWSER CLIENT B (ROOM PEER)
            </text>
            <text x="14" y="50" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="11.5" fontWeight="700" fill="#0C0C0E">
              Same room ID · Editor or Viewer role
            </text>
            <text x="14" y="68" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fill="#3F3B36">
              Receives live canvas, Yjs deltas, chat
            </text>
            <text x="14" y="83" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fill="#B62B0E" fontWeight="700">
              Direct encrypted WebRTC audio stream
            </text>
          </g>

          {/* Direct P2P Voice Link */}
          <g opacity={dim("p2pVoice")} style={{ transition: "opacity 160ms ease" }}>
            <line x1="162" y1="325" x2="162" y2="371" stroke="#B62B0E" strokeWidth="2.4" strokeDasharray="5 3" markerStart="url(#docs-arrow-red)" markerEnd="url(#docs-arrow-red)" />
            <rect x="74" y="338" width="176" height="22" rx="11" fill="#FAF4EC" stroke="#B62B0E" strokeWidth="1.5" />
            <text x="162" y="353" textAnchor="middle" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fontWeight="800" fill="#B62B0E">
              DIRECT P2P AUDIO (NO SERVER)
            </text>
          </g>

          {/* Cloudflare Workers Edge */}
          <g transform="translate(366, 68)" opacity={dim("edge")} style={{ transition: "opacity 160ms ease" }}>
            <rect x="3" y="4" width="314" height="68" rx="10" fill="#0C0C0E" />
            <rect x="0" y="0" width="314" height="68" rx="10" fill="#FFE600" stroke="#0C0C0E" strokeWidth="2" />
            <text x="14" y="23" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="12" fontWeight="800" fill="#0C0C0E">
              CLOUDFLARE WORKERS (STATIC EDGE)
            </text>
            <text x="14" y="41" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10.5" fontWeight="700" fill="#0C0C0E">
              voxa.kp5336464.workers.dev · SPA fallback
            </text>
            <text x="14" y="57" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fill="#2A2723">
              Split Vite assets · COOP headers · Turnstile
            </text>
          </g>

          {/* Node 22 Server */}
          <g transform="translate(366, 162)" opacity={dim("server")} style={{ transition: "opacity 160ms ease" }}>
            <rect x="4" y="5" width="314" height="214" rx="10" fill="#0C0C0E" />
            <rect x="0" y="0" width="314" height="214" rx="10" fill="#0C0C0E" stroke="#0C0C0E" strokeWidth="2" />
            <text x="14" y="24" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="12.5" fontWeight="800" fill="#FFE600">
              API &amp; REALTIME SERVER (NODE 22)
            </text>
            <text x="14" y="41" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fill="#FAF4EC">
              Express 5 · Socket.IO v4 · Non-root Docker / Render
            </text>
            <line x1="14" y1="52" x2="300" y2="52" stroke="#FAF4EC" strokeOpacity="0.22" strokeWidth="1" />

            <text x="14" y="72" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="11.5" fontWeight="700" fill="#FAF4EC">
              1. Edge &amp; API Security
            </text>
            <text x="24" y="88" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fill="#FFE600">
              Helmet · CF-Connecting-IP rate limits · SVG block
            </text>

            <text x="14" y="112" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="11.5" fontWeight="700" fill="#FAF4EC">
              2. Auth &amp; Zero-Token-in-URL OAuth
            </text>
            <text x="24" y="128" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fill="#FFE600">
              JWT · HMAC state · SHA-256 60s atomic code
            </text>

            <text x="14" y="152" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="11.5" fontWeight="700" fill="#FAF4EC">
              3. Room Relay &amp; Role Guards
            </text>
            <text x="24" y="168" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fill="#FAF4EC">
              Board mutations · Yjs deltas · volatile cursors
            </text>

            <text x="14" y="192" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="11.5" fontWeight="700" fill="#FAF4EC">
              4. WebRTC Signaling &amp; Observability
            </text>
            <text x="24" y="206" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fill="#FAF4EC">
              SDP/ICE relay · /api/health · Bearer /metrics
            </text>
          </g>

          {/* Cloudflare Keepalive Worker */}
          <g transform="translate(366, 404)" opacity={dim("keepalive")} style={{ transition: "opacity 160ms ease" }}>
            <rect x="3" y="4" width="314" height="68" rx="10" fill="#0C0C0E" />
            <rect x="0" y="0" width="314" height="68" rx="10" fill="#FFFFFF" stroke="#0C0C0E" strokeWidth="2" />
            <text x="14" y="23" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="11.5" fontWeight="800" fill="#0C0C0E">
              CLOUDFLARE CRON KEEPALIVE WORKER
            </text>
            <text x="14" y="41" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10.5" fontWeight="700" fill="#B62B0E">
              voxa-keepalive · Cron */10 * * * *
            </text>
            <text x="14" y="57" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fill="#3F3B36">
              Pings GET /api/health to prevent cold starts
            </text>
          </g>

          {/* MongoDB Atlas */}
          <g transform="translate(750, 68)" opacity={dim("mongo")} style={{ transition: "opacity 160ms ease" }}>
            <rect x="4" y="5" width="262" height="196" rx="10" fill="#0C0C0E" />
            <rect x="0" y="0" width="262" height="196" rx="10" fill="#FFFFFF" stroke="#0C0C0E" strokeWidth="2" />
            <rect x="0" y="0" width="262" height="34" rx="8" fill="#B62B0E" />
            <rect x="0" y="24" width="262" height="10" fill="#B62B0E" />
            <text x="14" y="22" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="12" fontWeight="800" fill="#FAF4EC">
              MONGODB ATLAS (MONGOOSE)
            </text>

            <text x="14" y="55" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10.5" fontWeight="700" fill="#0C0C0E">Rooms</text>
            <text x="94" y="55" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="10.5" fill="#3F3B36">Board objects, Yjs Buffer</text>

            <text x="14" y="81" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10.5" fontWeight="700" fill="#0C0C0E">Messages</text>
            <text x="94" y="81" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="10.5" fill="#3F3B36">Cursor idx + clientId</text>

            <text x="14" y="107" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10.5" fontWeight="700" fill="#0C0C0E">AuthCodes</text>
            <text x="94" y="107" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="10.5" fill="#3F3B36">SHA-256 + 60s TTL</text>

            <text x="14" y="133" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10.5" fontWeight="700" fill="#0C0C0E">Invites</text>
            <text x="94" y="133" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="10.5" fill="#3F3B36">Role scope + atomic cap</text>

            <text x="14" y="159" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10.5" fontWeight="700" fill="#0C0C0E">Users</text>
            <text x="94" y="159" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="10.5" fill="#3F3B36">bcrypt + Google ID</text>

            <text x="14" y="184" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9.5" fontWeight="700" fill="#14532D">
              Unique partial index blocks duplicate chat
            </text>
          </g>

          {/* External Providers */}
          <g transform="translate(750, 290)" opacity={dim("external")} style={{ transition: "opacity 160ms ease" }}>
            <rect x="3" y="4" width="262" height="182" rx="10" fill="#0C0C0E" />
            <rect x="0" y="0" width="262" height="182" rx="10" fill="#FAF4EC" stroke="#0C0C0E" strokeWidth="2" />
            <rect x="0" y="0" width="262" height="32" rx="8" fill="#0C0C0E" />
            <rect x="0" y="22" width="262" height="10" fill="#0C0C0E" />
            <text x="14" y="21" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="11.5" fontWeight="800" fill="#FAF4EC">
              EXTERNAL PROVIDERS
            </text>

            <rect x="12" y="44" width="238" height="38" rx="6" fill="#FFFFFF" stroke="#0C0C0E" strokeWidth="1.3" />
            <text x="22" y="60" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="11.5" fontWeight="800" fill="#0C0C0E">Google OAuth 2.0 + GIS</text>
            <text x="22" y="74" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9.5" fill="#3F3B36">Identity sign-in &amp; token verify</text>

            <rect x="12" y="90" width="238" height="38" rx="6" fill="#FFFFFF" stroke="#0C0C0E" strokeWidth="1.3" />
            <text x="22" y="106" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="11.5" fontWeight="800" fill="#0C0C0E">Cloudflare Turnstile</text>
            <text x="22" y="120" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9.5" fill="#3F3B36">Fail-closed Siteverify on auth</text>

            <rect x="12" y="136" width="238" height="36" rx="6" fill="#FFFFFF" stroke="#0C0C0E" strokeWidth="1.3" />
            <text x="22" y="152" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="11.5" fontWeight="800" fill="#0C0C0E">Wandbox Remote Compilers</text>
            <text x="22" y="165" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9.5" fill="#3F3B36">C++, Python, JS, Rust, Go runs</text>
          </g>

          {/* Arrows */}
          <g opacity={dim("edgeLink")} style={{ transition: "opacity 160ms ease" }}>
            <line x1="364" y1="102" x2="302" y2="102" stroke="#0C0C0E" strokeWidth="2" markerEnd="url(#docs-arrow-ink)" />
            <text x="332" y="93" textAnchor="middle" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9.5" fontWeight="700" fill="#0C0C0E">HTTPS</text>
          </g>

          <g opacity={dim("apiLink")} style={{ transition: "opacity 160ms ease" }}>
            <line x1="300" y1="226" x2="360" y2="226" stroke="#B62B0E" strokeWidth="2.2" markerStart="url(#docs-arrow-red)" markerEnd="url(#docs-arrow-red)" />
            <text x="330" y="216" textAnchor="middle" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9.5" fontWeight="800" fill="#B62B0E">REST + WS</text>
          </g>

          <g opacity={dim("peerSignal")} style={{ transition: "opacity 160ms ease" }}>
            <path d="M 300 412 L 330 412 L 330 290 L 360 290" fill="none" stroke="#1E3A8A" strokeWidth="2" markerStart="url(#docs-arrow-blue)" markerEnd="url(#docs-arrow-blue)" />
            <text x="330" y="426" textAnchor="middle" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9" fontWeight="700" fill="#1E3A8A">WS + SDP</text>
          </g>

          <g opacity={dim("keepaliveLink")} style={{ transition: "opacity 160ms ease" }}>
            <line x1="523" y1="402" x2="523" y2="382" stroke="#B62B0E" strokeWidth="2" markerEnd="url(#docs-arrow-red)" />
            <text x="588" y="395" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9.5" fontWeight="700" fill="#B62B0E">GET /api/health</text>
          </g>

          <g opacity={dim("mongoLink")} style={{ transition: "opacity 160ms ease" }}>
            <line x1="684" y1="210" x2="744" y2="176" stroke="#0C0C0E" strokeWidth="2" markerStart="url(#docs-arrow-ink)" markerEnd="url(#docs-arrow-ink)" />
            <text x="714" y="180" textAnchor="middle" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9.5" fontWeight="700" fill="#0C0C0E">TLS Pool</text>
          </g>

          <g opacity={dim("extLink")} style={{ transition: "opacity 160ms ease" }}>
            <line x1="684" y1="320" x2="744" y2="345" stroke="#0C0C0E" strokeWidth="2" markerStart="url(#docs-arrow-ink)" markerEnd="url(#docs-arrow-ink)" />
            <text x="714" y="320" textAnchor="middle" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9.5" fontWeight="700" fill="#0C0C0E">HTTPS</text>
          </g>

          <line x1="28" y1="496" x2="1012" y2="496" stroke="#0C0C0E" strokeOpacity="0.2" strokeWidth="1.5" />
          <text x="28" y="520" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontSize="11.5" fontWeight="600" fill="#3F3B36">
            Socket.IO coordinates room state and SDP/ICE handshakes; voice packets travel directly between browsers over WebRTC.
          </text>
          <text x="1012" y="520" textAnchor="end" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10.5" fontWeight="700" fill="#0C0C0E">
            voxa-studio · production topology
          </text>
        </svg>
      </div>

      <figcaption aria-live="polite">
        <strong>{current.label}.</strong> {current.summary}
      </figcaption>
    </figure>
  );
}

function ProductFigure({ figure }) {
  return (
    <figure className="docs-figure">
      <div className="docs-figure-chrome" aria-hidden="true">
        <span className="docs-figure-dots">
          <i />
          <i />
          <i />
        </span>
        <span>{figure.chrome}</span>
      </div>
      <div className={`docs-figure-media${figure.diagram ? " is-diagram" : ""}`}>
        <img
          src={figure.src}
          width={figure.width}
          height={figure.height}
          alt={figure.alt}
          loading={figure.diagram ? "eager" : "lazy"}
        />
      </div>
      <figcaption>
        <strong>{figure.captionTitle}</strong> {figure.caption}
      </figcaption>
    </figure>
  );
}

function ApiReferenceSection() {
  const [selectedGroup, setSelectedGroup] = useState("all");
  const visibleGroups =
    selectedGroup === "all"
      ? API_GROUPS
      : API_GROUPS.filter((group) => group.id === selectedGroup);

  const totalCount = API_GROUPS.reduce((sum, g) => sum + g.rows.length, 0);

  return (
    <>
      <div className="docs-api-filters" role="group" aria-label="Filter API endpoints by category">
        <button
          type="button"
          className="docs-api-filter"
          aria-pressed={selectedGroup === "all"}
          onClick={() => setSelectedGroup("all")}
        >
          All <small>{totalCount}</small>
        </button>
        {API_GROUPS.map((group) => (
          <button
            key={group.id}
            type="button"
            className="docs-api-filter"
            aria-pressed={selectedGroup === group.id}
            onClick={() => setSelectedGroup(group.id)}
          >
            {group.label} <small>{group.rows.length}</small>
          </button>
        ))}
      </div>

      {visibleGroups.map((group) => (
        <section key={group.id}>
          <h3>{group.label}</h3>
          <dl className="docs-api-list">
            {group.rows.map(([method, pathOrEvent, auth, desc]) => (
              <div key={`${method}-${pathOrEvent}`}>
                <dt>
                  <span className={`docs-method is-${method.toLowerCase()}`}>{method}</span>
                  <code>{pathOrEvent}</code>
                  <CopyTokenButton value={pathOrEvent} />
                </dt>
                <dd>
                  {desc}
                  <span className="docs-auth-tag">{auth}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </>
  );
}

export default function Docs() {
  const overviewSlot = (
    <section className="docs-overview" aria-label="Documentation overview">
      <div className="docs-overview-head">
        <span className="docs-overview-eyebrow">Voxa Technical Reference · React 19 · Express 5 · Socket.IO · Yjs · WebRTC</span>
        <p>
          Reference guide for running, integrating, and self-hosting Voxa Studio. Every endpoint,
          MongoDB index, WebSocket event, and container step below matches the deployed server code.
        </p>
      </div>

      <div className="docs-endpoint-strip">
        <div className="docs-endpoint-strip-left">
          <span className="docs-endpoint-label">API Base</span>
          <code>{API_URL}</code>
        </div>
        <CopyEndpointButton value={API_URL} />
      </div>

      <div className="docs-quick-grid">
        <a className="docs-quick-card" href="#architecture">
          <div className="docs-quick-card-top">
            Architecture diagram <ArrowRight size={15} aria-hidden="true" />
          </div>
          <span>How Cloudflare Workers, Node 22, WebRTC, and MongoDB connect.</span>
        </a>
        <a className="docs-quick-card" href="#api">
          <div className="docs-quick-card-top">
            REST &amp; Socket API <ArrowRight size={15} aria-hidden="true" />
          </div>
          <span>Filterable reference for auth, rooms, invites, uploads, and events.</span>
        </a>
        <a className="docs-quick-card" href="#deployment">
          <div className="docs-quick-card-top">
            Docker &amp; self-hosting <ArrowRight size={15} aria-hidden="true" />
          </div>
          <span>Non-root Node 22 Alpine container, env vars, and edge deploy commands.</span>
        </a>
      </div>
    </section>
  );

  return (
    <Library entries={chapters} headerSlot={overviewSlot}>
      {(visibleChapters) =>
        visibleChapters.map((chapter) => {
          const {
            id,
            label,
            intro,
            parts,
            figure,
            interactiveArchitecture,
            secondaryFigure,
            flowCards,
            codeTabs,
            callout,
            schemaRows,
            envRows,
            apiReference,
            shortcutGroups,
          } = chapter;
          const chapterNum = String(chapters.findIndex((c) => c.id === id) + 1).padStart(2, "0");

          return (
            <article className="library-entry" id={id} key={id} tabIndex={-1} aria-labelledby={`${id}-title`}>
              <div className="chapter-heading">
                <span aria-hidden="true">{chapterNum}</span>
                <h2 id={`${id}-title`}>{label}</h2>
              </div>
              <p>{intro}</p>

              {interactiveArchitecture && <ArchitectureDiagram />}
              {figure && <ProductFigure figure={figure} />}

              {flowCards && (
                <div className="docs-flow-grid">
                  {flowCards.map(([num, title, desc]) => (
                    <div className="docs-flow-card" key={title}>
                      <span className="docs-flow-num">{num}</span>
                      <h3>{title}</h3>
                      <p>{desc}</p>
                    </div>
                  ))}
                </div>
              )}

              {parts?.map(([heading, body], idx) => (
                <section key={heading}>
                  <h3>{heading}</h3>
                  <p>{body}</p>
                  {codeTabs && idx === 0 && <CodeBlock tabs={codeTabs} />}
                </section>
              ))}

              {!parts && codeTabs && <CodeBlock tabs={codeTabs} />}

              {secondaryFigure && <ProductFigure figure={secondaryFigure} />}

              {schemaRows && (
                <div className="docs-table-wrap">
                  <table className="docs-table">
                    <thead>
                      <tr>
                        <th scope="col">Collection</th>
                        <th scope="col">Indexes</th>
                        <th scope="col">Responsibility</th>
                      </tr>
                    </thead>
                    <tbody>
                      {schemaRows.map(([name, indexes, desc]) => (
                        <tr key={name}>
                          <td><code>{name}</code></td>
                          <td>{indexes}</td>
                          <td>{desc}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {apiReference && <ApiReferenceSection />}

              {envRows && (
                <section>
                  <h3>Environment variables</h3>
                  <div className="docs-table-wrap">
                    <table className="docs-table">
                      <thead>
                        <tr>
                          <th scope="col">Variable</th>
                          <th scope="col">Status</th>
                          <th scope="col">Purpose</th>
                        </tr>
                      </thead>
                      <tbody>
                        {envRows.map(([key, req, desc]) => (
                          <tr key={key}>
                            <td><code>{key}</code></td>
                            <td>{req}</td>
                            <td>{desc}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {callout && (
                <aside className={`docs-callout${callout.tone === "note" ? " is-note" : ""}`}>
                  <strong>{callout.title}</strong>
                  <p>{callout.body}</p>
                </aside>
              )}

              {shortcutGroups &&
                shortcutGroups.map((group) => (
                  <div className="docs-kbd-group" key={group.title}>
                    <h3>{group.title}</h3>
                    <div className="docs-kbd-grid">
                      {group.items.map(([action, combo]) => (
                        <div className="docs-kbd-row" key={action}>
                          <span>{action}</span>
                          <kbd>{combo}</kbd>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
            </article>
          );
        })
      }
    </Library>
  );
}
