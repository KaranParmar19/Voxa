<div align="center">

<a href="https://voxa.kp5336464.workers.dev"><img src="docs/voxa-demo.gif" width="840" alt="Voxa Studio browser workspace showing the landing page, system architecture whiteboard, split view with live Monaco code editor, room chat, and WebRTC voice controls"></a>

# Voxa

**One browser room for sketching, writing code, chatting, and talking over WebRTC without switching tabs.**

<a href="https://voxa.kp5336464.workers.dev"><img alt="Open the live app" src="https://img.shields.io/badge/live_app-open-F23B13?style=for-the-badge"></a>

<a href="https://github.com/KaranParmar19/Voxa/actions/workflows/ci.yml"><img alt="CI workflow" src="https://github.com/KaranParmar19/Voxa/actions/workflows/ci.yml/badge.svg"></a>
<img alt="frontend: React 19 on Cloudflare Workers" src="https://img.shields.io/badge/frontend-React_19_%C2%B7_Cloudflare_Workers-0C0C0E">
<img alt="backend: Node 22 and Socket.IO on Render" src="https://img.shields.io/badge/backend-Node_22_%C2%B7_Socket.IO_%C2%B7_Docker-0C0C0E">
<img alt="database: MongoDB Atlas" src="https://img.shields.io/badge/database-MongoDB_Atlas-47A248">
<img alt="server tests: 39 passing" src="https://img.shields.io/badge/server_tests-39_passing-0C0C0E">

<a href="#how-it-works">How it works</a> &nbsp;•&nbsp; <a href="#engineering-decisions">Engineering decisions</a> &nbsp;•&nbsp; <a href="#bugs-caught-in-production">Bugs caught in production</a> &nbsp;•&nbsp; <a href="#known-limits">Known limits</a> &nbsp;•&nbsp; <a href="#run-it">Run it</a>

</div>

| **4 tools, 1 room** | **Atomic OAuth + CRDT sync** | **Split edge + origin deploy** |
| :---: | :---: | :---: |
| Fabric.js whiteboard, Monaco + Yjs code editor, anchored chat, and WebRTC voice | SHA-256 one-time OAuth codes, HMAC state checks, and binary Yjs document snapshots | Static SPA on Cloudflare Workers talking to a hardened Node 22 API on Render + MongoDB Atlas |

Open a room with one of four starter templates (System Architecture, Wireframe, Pair Coding, or Blank), invite teammates with role-scoped links (`editor` or `viewer`), and edit the board and code side by side while talking on peer-to-peer voice.

## How it works

<img src="docs/architecture.svg" width="840" alt="Voxa runtime architecture: Browser client with React 19, Fabric.js, Monaco with Yjs CRDT, and WebRTC voice connects via Cloudflare Workers static edge to a Node 22 Express and Socket.IO server backed by MongoDB Atlas, Google OAuth 2.0, Cloudflare Turnstile, and Wandbox">

1. **Whiteboard and code stay linked.** Teammates draw on a zoomable Fabric.js canvas, switch to a split view (`Alt+2`) with a shared Monaco editor synchronized through Yjs CRDT binary updates, and pin comment threads directly to specific whiteboard objects or code ranges.
2. **Real-time relay without blocking the Node event loop.** Socket.IO routes room presence, canvas mutations, Yjs deltas, and chat messages. High-frequency cursor coordinates use `socket.volatile.emit` so slow connections drop stale pointer frames instead of building up queue lag.
3. **Peer-to-peer voice via WebRTC signaling.** Socket.IO only exchanges SDP offers, answers, and ICE candidates (`sending-signal`, `returning-signal`). Once connected through `simple-peer`, audio travels directly between browsers and never touches the Node server.
4. **Durable persistence in MongoDB.** Whiteboard objects, binary Yjs state (`codeState`), room roles, invites, and paginated chat history persist to MongoDB Atlas so reconnecting clients or returning teams pick up where they left off.

## Engineering decisions

Every choice below maps directly to a concrete bottleneck or security boundary in the codebase.

### Frontend performance and React rendering

| Area | Decision in Voxa | Source |
| :--- | :--- | :--- |
| Reconciliation isolation | Active Fabric.js strokes and object drags mutate canvas refs and a dual 2D pencil overlay directly instead of pushing pointer frames through React state, avoiding per-frame re-renders while drawing. | [`Whiteboard.jsx`](client/src/components/Whiteboard.jsx) |
| Code splitting and chunking | The Room workspace (`Fabric.js` + `Monaco`) is lazy-loaded via `React.lazy`. Custom `manualChunks` split `monaco-editor` submodules (`base`, `common`, `contrib`, `editor`), `fabric`, `framer-motion`, and icons for faster deploys and independent browser caching. | [`App.jsx`](client/src/App.jsx), [`vite.config.js`](client/vite.config.js) |
| Custom hooks and idle CPU | Real-time Yjs binding (`useYjsSync`), WebRTC mesh lifecycle (`useVoiceChat`), image uploads (`useImageUpload`), and board-anchored comment threads (`useBoardThreads`) live in focused hooks using `useCallback`, `useMemo`, and refs. The 60fps scroll tetromino canvas sleeps at 0% CPU when off-screen via `IntersectionObserver`. | [`client/src/hooks/`](client/src/hooks), [`TetrisScrollEffect.jsx`](client/src/components/TetrisScrollEffect.jsx) |
| Search, filtering, and keyboard UX | Dashboard rooms filter live by room name or participant across grid and list layouts. The workspace supports a `Ctrl+K` command palette, keyboard-resizable split panes, ARIA tablists, and `prefers-reduced-motion` fallbacks. | [`RecentRooms.jsx`](client/src/components/RecentRooms.jsx), [`Room.jsx`](client/src/pages/Room.jsx) |

### Database indexing, idempotency, and atomic writes

| Pattern | Implementation | Source |
| :--- | :--- | :--- |
| Avoiding the 16 MB document cap | Chat history lives in a dedicated `Message` collection rather than an unbounded array inside `Room`. Binary Yjs snapshots (`codeState`) use `select: false` so REST reads stay light. | [`Room.js`](server/src/models/Room.js), [`Message.js`](server/src/models/Message.js) |
| Compound indexes and pagination | `Room` indexes `{ participants: 1, updatedAt: -1 }` and `{ host: 1, isActive: 1 }`. `Message` indexes `{ roomId: 1, createdAt: -1, _id: -1 }` and `{ roomId: 1, 'anchor.objectId': 1, createdAt: -1, _id: -1 }` so cursor pagination stays deterministic even when two messages share the same millisecond timestamp. | [`Room.js`](server/src/models/Room.js), [`Message.js`](server/src/models/Message.js) |
| Idempotent chat retries | Clients attach a `clientId` to each chat send. A unique partial compound index `{ roomId: 1, senderId: 1, clientId: 1 }` guarantees network retries acknowledge one durable message without duplicates. | [`Message.js`](server/src/models/Message.js), [`socketHandler.js`](server/src/socket/socketHandler.js) |
| Atomic single-use auth codes | OAuth one-time codes store only a SHA-256 hash with a 60-second MongoDB TTL index (`expires: 0`) and consume atomically via `AuthCode.findOneAndDelete`, preventing concurrent replay across replicas. | [`AuthCode.js`](server/src/models/AuthCode.js), [`authController.js`](server/src/controllers/authController.js) |

### Authentication and API security

- **Zero JWTs in URLs.** Google OAuth 2.0 redirects back to the client with a 256-bit single-use code, never a bearer token. The client exchanges the code over `POST /api/auth/exchange-code`, strips sensitive query params immediately, and stores the 30-day JWT.
- **Login-CSRF protection.** The OAuth `state` parameter carries the sanitized destination (`next`) and origin page (`from`), signed with HMAC-SHA256 (`crypto.timingSafeEqual`) and a 10-minute expiry. Tampered or missing `state` values are rejected before Passport runs.
- **Edge-aware rate limiting and bot verification.** HTTP rate limiters (`rate-limiter-flexible`) key on `CF-Connecting-IP` so users behind Cloudflare or Render proxies do not share one bucket. Signup and login routes wire optional fail-closed Cloudflare Turnstile verification (`verifyTurnstile`), checking `success`, expected `action`, and allowed `hostname`.
- **Upload and header hardening.** `helmet` enforces HSTS in production, `nosniff`, and frame restrictions. File uploads block `image/svg+xml` to prevent stored XSS, force server-controlled extensions from a MIME allowlist, cap payloads (`512kb` JSON, `10 MB` single file), and serve `/uploads` with `Content-Security-Policy: default-src 'none'; sandbox`. Prometheus `/metrics` requires a timing-safe `Bearer` token and disables itself (`404`) when `METRICS_TOKEN` is unset in production.

### Containerization, deployment, and CI

- **Docker:** [`server/Dockerfile`](server/Dockerfile) runs on `node:22-alpine` as the non-root `node` user with `npm ci --omit=dev`, a dedicated writable `/app/uploads` directory, and a built-in HTTP `HEALTHCHECK` probing `/api/health`.
- **Production topology:** Frontend static assets deploy to Cloudflare Workers via [`client/wrangler.jsonc`](client/wrangler.jsonc). The backend deploys from `main` via [`render.yaml`](render.yaml) with fail-fast startup validation (`validateProductionEnv`) and `SIGTERM`/`SIGINT` graceful shutdown.
- **CI:** [`.github/workflows/ci.yml`](.github/workflows/ci.yml) installs with `npm ci` and runs server/client lint and test suites on pushes to `main` and pull requests.

## Bugs caught in production

### 1. OAuth one-time code replay loop after Google sign-in

When I deployed the atomic `AuthCode.findOneAndDelete` handler to Render, signing up with Google succeeded on the first request and then immediately kicked the user back to `/login`, exhausting all 20 rate-limit tokens on `/api/auth/exchange-code` (`429 Too many auth code attempts`).

**Cause:** The bootstrap `useEffect` in [`AuthContext.jsx`](client/src/context/AuthContext.jsx) listed `[navigate]` as a dependency and kept `?code=...` inside `initialSearchRef`. In React Router v7, `navigate('/dashboard')` produces a new `navigate` reference on route change, re-firing the effect with the stale code. The second request hit the already-deleted code, returned `401`, wiped `voxaToken`, and redirected to `/login`, which changed `navigate` again in a loop. React 19 `<StrictMode>` double-mounts in development triggered the same duplicate exchange.

**Fix:** Moved `navigate` into a ref so the bootstrap effect runs once (`[]`), cleared `initialSearchRef` immediately on handling, and added module-level promise deduplication (`exchangeOAuthCodeOnce`) so concurrent `<StrictMode>` mounts share one HTTP request. Covered by a `<React.StrictMode>` regression test in [`oauth_wiring.test.jsx`](client/src/test/oauth_wiring.test.jsx).

### 2. Monolithic Monaco chunk stalling Cloudflare edge deploys

Before splitting chunks, `CodeEditor` bundled all of `monaco-editor` into one 3.74 MB JS file. Uploading that single base64-encoded asset (~5 MB POST) to Cloudflare Workers timed out repeatedly with `TypeError: fetch failed`.

**Fix:** Added `manualChunks` in [`client/vite.config.js`](client/vite.config.js) to split Monaco submodules (`base`, `common`, `contrib`, `editor`) and vendor libraries (`fabric`, `framer-motion`, `lucide-react`). Subsequent Cloudflare deployments uploaded modified assets in 3 to 5 seconds, and unchanged vendor chunks stay cached across deploys.

## Verified test status

| Suite | Scope | Result |
| :--- | :--- | :--- |
| Server Jest (`cd server && npm test`) | 4 suites: OAuth & state CSRF, concurrent atomic auth codes, Turnstile siteverify, SVG XSS upload block, room persistence, Socket.IO chat/Yjs/invites | **39 / 39 passing** |
| Server ESLint (`cd server && npm run lint`) | `server/src/**/*.js` | **0 errors** |
| Client Vitest (OAuth, landing, and wiring suites) | `oauth_wiring`, `tetris_scroll_effect`, `sessionProof`, `sessionNotebook`, `roomStory`, `reviewBoard` | **22 / 22 passing** |
| Client full Vitest suite (`cd client && npm test`) | Full 31-file legacy + current suite | **415 / 418 passing** (3 pre-existing legacy selector/timeout failures documented below) |

## Known limits

1. **Single-instance Socket.IO relay.** Rooms currently keep socket state in one Node.js process. Scaling horizontally across multiple backend containers requires attaching `@socket.io/redis-adapter` (plan in [`docs/architecture/realtime-scaling.md`](docs/architecture/realtime-scaling.md)).
2. **Free-tier cold starts.** The live backend runs on Render's free web tier, which sleeps after 15 minutes of inactivity and takes roughly 30 to 50 seconds to wake on the first request.
3. **Ephemeral disk uploads.** Whiteboard image uploads write to `server/uploads/`. On Render's free filesystem these clear on redeploy; durable production file storage requires moving uploads to Cloudflare R2 or S3.
4. **WebRTC full-mesh ceiling.** Peer-to-peer audio works cleanly for small rooms (2 to 6 teammates). Larger voice rooms would need an SFU such as LiveKit or mediasoup.
5. **External code execution.** The Code tab runs snippets through Wandbox's public compile API rather than a self-hosted queue and Docker runner (such as BullMQ + isolated containers).
6. **Legacy client test cleanup.** Three older test cases (`f12_to_f15`, `b25_to_b28`, and `S1` timeout under full parallel CPU load) and 21 lint errors in untouched legacy files (`CardRibbon3D.jsx`, `TextMotion.jsx`, and older test mocks) still need cleanup before `client` CI turns fully green.

## Run it

You need Node.js 22+ and a MongoDB instance (local MongoDB or MongoDB Atlas).

```bash
git clone https://github.com/KaranParmar19/Voxa.git
cd Voxa
```

### 1. Start the backend

```bash
cd server
npm install
cp .env.example .env   # fill in MONGO_URI, JWT_SECRET, and optional Google OAuth keys
npm run dev            # http://localhost:5001
```

### 2. Start the frontend

```bash
cd client
npm install
cp .env.example .env   # defaults to VITE_SERVER_URL=http://localhost:5001
npm run dev            # http://localhost:5173
```

### 3. Run the backend in Docker

```bash
cd server
docker build -t voxa-server .
docker run --rm -p 5001:5001 --env-file .env voxa-server
```

### 4. Verify checks locally

```bash
cd server && npm run lint && npm test
cd ../client && npm run build
```

## Where things are

| Path | Contents |
| :--- | :--- |
| [`client/src/pages/`](client/src/pages) | Landing (`Home`), auth (`Login`, `Signup`), `Dashboard`, `Room`, `Settings`, `Docs` |
| [`client/src/components/`](client/src/components) | `Whiteboard`, `CodeEditor`, `Chat`, `TurnstileWidget`, `NextSmoothScroll`, `TetrisScrollEffect`, `SessionProof` |
| [`client/src/hooks/`](client/src/hooks) | `useYjsSync`, `useVoiceChat`, `useImageUpload`, `useBoardThreads`, `useFirstView` |
| [`server/src/controllers/`](server/src/controllers) | Auth/OAuth, room lifecycle, invites, and role management handlers |
| [`server/src/middleware/`](server/src/middleware) | JWT `protect`, `cloudflareMiddleware` (`CF-Connecting-IP` + Turnstile), rate limiters, input validation |
| [`server/src/models/`](server/src/models) | `User`, `Room`, `Message`, `Invite`, `AuthCode` (TTL) |
| [`server/src/socket/`](server/src/socket) | Socket.IO room sync, Yjs relay, WebRTC signaling, and presence cleanup |
| [`docs/architecture/`](docs/architecture) | Data models, REST API reference, Socket.IO events, and scaling notes |
| [`server/Dockerfile`](server/Dockerfile) & [`render.yaml`](render.yaml) | Container build and Render Blueprint deployment config |

<details>
<summary><b>Product screenshots</b></summary>

<p align="center">
  <img src="docs/screenshots/landing.png" width="760" alt="Voxa landing page"><br>
  <img src="docs/screenshots/dashboard.png" width="760" alt="Voxa room dashboard"><br>
  <img src="docs/screenshots/whiteboard.png" width="760" alt="Voxa collaborative whiteboard"><br>
  <img src="docs/screenshots/code_editor.png" width="760" alt="Voxa real-time code editor">
</p>

</details>

## Credits

Built by [Karan Parmar](https://github.com/KaranParmar19). Powered by React 19, Vite, Fabric.js, Monaco Editor, Yjs, Socket.IO, `simple-peer`, Express 5, Mongoose, and Lenis. Server package license: ISC.
