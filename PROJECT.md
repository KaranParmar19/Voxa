# Project: Voxa Frontend Overhaul — Light Theme Technical Workspace

## Architecture

Voxa is a real-time collaborative developer workspace combining an infinite whiteboard (Fabric.js), collaborative code editor (Monaco + Yjs CRDT), room chat (Socket.IO + REST pagination), and peer-to-peer voice channels (SimplePeer WebRTC).

The frontend is a single-page application built on:
- Bundler & Tooling: `rolldown-vite` / Vite with React 19 (`client/`)
- Routing: React Router DOM v7 (`client/src/App.jsx`) with public & protected route guards
- Styling: Tailwind CSS v4 (`@tailwindcss/postcss`) with CSS custom properties in `tokens.css` and base styles in `base.css`
- Real-Time Layer: Socket.IO client (`client/src/services/socket.js`), Yjs CRDT (`client/src/hooks/useYjsSync.js`), and SimplePeer WebRTC mesh (`client/src/hooks/useVoiceChat.js`)

### Target Aesthetic: Creative Light Theme Developer Workspace
- Pure light background surfaces: Canvas (`#F8FAFC` / `#FAFAFA`), Surfaces (`#FFFFFF`), Subtle paneling (`#F1F5F9`)
- Refined border hierarchy: Subtle dividers (`#E2E8F0`), Structure borders (`#CBD5E1`), Interactive focus (`#2563EB`)
- Crisp high-contrast typography: Primary headings/body (`#0F172A`), Secondary text (`#334155`), Muted metadata (`#64748B`)
- Deliberate accent colors: Focused developer blue (`#2563EB`), Emerald active status (`#059669`), Coral accent (`#EA580C`)
- Zero dark mode remnants: Monaco in light mode (`vs`), light terminal drawer, light command palette, light whiteboard canvas
- Zero AI-slop: No generic purple gradient blobs, no gimmicky ticker text, no faux sticky-note clutter, no bloated dead code

---

## Code Layout

```
client/
├── public/                  # Public static assets (cleaned of extraneous HTML/demo files)
├── src/
│   ├── assets/              # Icons and SVGs
│   ├── components/          # Reusable and feature components
│   │   ├── Chat.jsx         # Synchronized room chat sidebar
│   │   ├── CodeEditor.jsx   # Monaco collaborative editor + GCC console drawer
│   │   ├── CommandPalette.jsx # Ctrl+K command modal overlay
│   │   ├── ContextualToolbar.jsx # Floating whiteboard object manipulation toolbar
│   │   ├── LiveCursors.jsx  # Real-time multi-cursor overlay with offscreen clamping
│   │   ├── Toast.jsx        # Toast notifications provider and view
│   │   └── Whiteboard.jsx   # Fabric.js infinite whiteboard + dual-canvas pencil overlay
│   ├── context/
│   │   └── AuthContext.jsx  # Authentication state & token management
│   ├── hooks/
│   │   ├── useImageUpload.js # Whiteboard image drag/drop/paste hook
│   │   ├── useVoiceChat.js   # WebRTC SimplePeer voice mesh hook
│   │   └── useYjsSync.js     # Yjs Monaco CRDT synchronization hook
│   ├── pages/
│   │   ├── Dashboard.jsx    # Room lobby & recent rooms list
│   │   ├── Home.jsx         # Clean, high-conversion developer landing page
│   │   ├── Login.jsx        # Studio authentication login card
│   │   ├── Room.jsx         # Primary developer workspace shell (board + code + chat + voice)
│   │   └── Signup.jsx       # Studio authentication registration card
│   ├── services/
│   │   ├── api.js           # REST API client
│   │   └── socket.js        # Socket.IO singleton instance
│   ├── utils/
│   │   └── snapping.js      # Whiteboard alignment and snapping guides
│   ├── App.jsx              # Application routing & layout shell
│   ├── base.css             # Base resets and typography rules
│   ├── index.css            # Global CSS and Tailwind entry
│   ├── main.jsx             # React entry point
│   └── tokens.css           # Semantic Light Theme design tokens
```

---

## Feature Inventory

Every feature identified in the Phase 0 Survey is cataloged below and assigned to a milestone:

| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Light Theme Design Tokens | Unified `@theme` CSS tokens in `tokens.css` (#FFFFFF, #F8FAFC, #E2E8F0, #0F172A) | M1 | survey_explorer_3 |
| 2 | Dead Code & Directory Pruning | Delete 9 orphaned landing components, empty folders (`cabinet`, `layout`, `whiteboard`), remove public asset dump | M1 | survey_explorer_1 |
| 3 | Clean Base Styles & Resets | Normalize typography, button resets, focus-visible outlines, scrollbars | M1 | survey_explorer_3 |
| 4 | Landing Page Layout Redesign | Clean modern hero, live interactive preview tabs, eliminate ticker & "+ + +" visual math clutter | M2 | survey_explorer_1 |
| 5 | Landing Navigation & Header | Streamlined header with logo, navigation anchors, Sign in and Start a room CTAs | M2 | survey_explorer_1 |
| 6 | Auth Login View Redesign | Crisp light studio card, Google SSO, email/password form, responsive states | M2 | survey_explorer_1 |
| 7 | Auth Signup View Redesign | Crisp light studio card, validation, error handling, clean inputs | M2 | survey_explorer_1 |
| 8 | Dashboard Header & Lobby Status | Clean header with studio status badge, avatar profile dropdown menu with sign-out | M3 | survey_explorer_1 |
| 9 | Dashboard Primary Action Cards | Modern 2-card layout ("Start a new room" & "Join with Room Code") with light elevation | M3 | survey_explorer_1 |
| 10 | Dashboard Recent Rooms List | Room grid with host/member badges, participant avatar stack, copy code, delete room, empty state | M3 | survey_explorer_1 |
| 11 | Dashboard Clutter Removal | Eliminate rotated sticker note widget and ticking clock noise | M3 | survey_explorer_1 |
| 12 | Room Workspace App Shell | Top navigation bar with room title, connection dot, view switcher, invite button, mic toggle | M4 | survey_spec_miner_2 |
| 13 | View Switching (Board / Code) | Persistent DOM tab switching without unmounting canvas or editor instances | M4 | survey_spec_miner_2 |
| 14 | Infinite Whiteboard Canvas | Fabric.js infinite pan/zoom (0.1x to 8x), dual-canvas pencil overlay, tools dock | M4 | survey_spec_miner_2 |
| 15 | Whiteboard Light Theme | Light paper canvas background (`#FFFFFF`), light dock styling, remove obsolete dark toggle | M4 | survey_explorer_3 |
| 16 | Whiteboard Shapes & Text | Rectangle, circle, triangle, arrow, text placement with in-place editing | M4 | survey_spec_miner_2 |
| 17 | Object Snapping & Alignment | Snapping to center and peer edges with guidelines (`snapping.js`) | M4 | survey_spec_miner_2 |
| 18 | Contextual Selection Toolbar | Floating 64px toolbar above active selection (duplicate, z-index, colors, delete) | M4 | survey_spec_miner_2 |
| 19 | Live Multiplayer Cursors | World-coordinate cursor interpolation with off-screen edge clamping (`LiveCursors.jsx`) | M4 | survey_spec_miner_2 |
| 20 | Remote Stroke Streaming | Real-time live pencil stroke streaming (`interaction-start/update/end`) | M4 | survey_spec_miner_2 |
| 21 | Image Upload & Paste | Drag/drop and clipboard image paste onto canvas (`useImageUpload.js`) | M4 | survey_spec_miner_2 |
| 22 | Monaco Editor Light Theme | `@monaco-editor/react` configured with `"vs"` light theme, crisp light surface | M4 | survey_explorer_3 |
| 23 | Yjs Collaborative Sync | Yjs CRDT synchronization with multi-cursor remote selections (`useYjsSync.js`) | M4 | survey_spec_miner_2 |
| 24 | Code Execution & Console Drawer | Wandbox C++ compilation with stdin input, output console drawer in light theme | M4 | survey_spec_miner_2 |
| 25 | Synchronized Room Chat | Real-time socket chat with cursor pagination, redesigned crisp light message bubbles | M4 | survey_spec_miner_2 |
| 26 | WebRTC Voice Mesh | SimplePeer audio mesh, 128kbps Opus boost, mic mute toggle, loopback test | M4 | survey_spec_miner_2 |
| 27 | Participant Presence Map | Real-time presence rings (speaking, whiteboard, code, idle) around avatars | M4 | survey_spec_miner_2 |
| 28 | Resizable Docking Sidebar | Drag-to-resize sidebar (260px-500px) hosting chat with persistent width | M4 | survey_spec_miner_2 |
| 29 | Command Palette Light Theme | `Ctrl+K` command overlay redesigned into light theme, dispatching `voxa-command` | M4 | survey_explorer_3 |
| 30 | Fullscreen Mode | Native fullscreen toggle for canvas and editor workspace | M4 | survey_spec_miner_2 |
| 31 | Production Build Integrity | `npm run build` in `client/` succeeds with zero compile or bundling errors | M5 | survey_explorer_1 |
| 32 | Full Navigation & Console Health | Zero unhandled exceptions or console errors navigating across all views | M5 | survey_explorer_1 |
| 33 | 100% E2E Test Suite Pass | Complete verification of Tiers 1-4 opaque-box tests covering all features | M5 | E2E Testing Track |

---

## Milestones

| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Theme Foundation & Dead Code Cleanup | Standardize Light Theme tokens in `tokens.css` & `index.css`; remove 9 orphaned landing components; prune empty directories and public asset bloat. | none | DONE (Passed all gates; 15/15 tests PASS, clean build; tokens.css, index.css, base.css active) |
| M2 | Landing & Auth Views Redesign | Overhaul `Home.jsx`, `Login.jsx`, and `Signup.jsx` into the clean, light-theme developer workspace aesthetic; eliminate marquee ticker & math clutter. | M1 | IN_PROGRESS (sub_orch_m2 dispatched) |
| M3 | Dashboard Experience Overhaul | Redesign `Dashboard.jsx`; remove rotated sticker note and ticking clock; streamline lobby cards and recent rooms list with interactive states. | M1 | PLANNED |
| M4 | Collaborative Room Workspace Overhaul | Overhaul `Room.jsx`, `Whiteboard.jsx`, `CodeEditor.jsx` (Monaco light theme), `Chat.jsx`, and `CommandPalette.jsx`; preserve all real-time collaborative engines. | M1 | PLANNED |
| M5 | E2E Test Verification & Hardening | Execute full automated E2E test suite across all views and features; verify 100% pass; run build validation and adversarial review. | M2, M3, M4 | PLANNED |

---

## Interface Contracts

### 1. Light Theme Tokens (`tokens.css` ↔ All Components)
- Canvas Background: `var(--bg-canvas)` (`#F8FAFC`)
- Primary Surface: `var(--bg-surface)` (`#FFFFFF`)
- Subtle Panel Surface: `var(--bg-subtle)` (`#F1F5F9`)
- Muted Hover Surface: `var(--bg-hover)` (`#E2E8F0`)
- Subtle Border: `var(--border-subtle)` (`#E2E8F0`)
- Default Border: `var(--border-default)` (`#CBD5E1`)
- Focus Border: `var(--border-focus)` (`#2563EB`)
- Primary Typography: `var(--text-primary)` (`#0F172A`)
- Secondary Typography: `var(--text-secondary)` (`#334155`)
- Muted Typography: `var(--text-muted)` (`#64748B`)
- Primary Accent: `var(--accent-primary)` (`#2563EB`)
- Accent Hover: `var(--accent-hover)` (`#1D4ED8`)
- Success / Live: `var(--status-online)` (`#059669`)
- Warning / Idle: `var(--status-idle)` (`#D97706`)
- Error / Muted: `var(--status-error)` (`#DC2626`)

### 2. Whiteboard ↔ Room (`Room.jsx` ↔ `Whiteboard.jsx`)
- Props: `{ socket, roomId, user, followingId, onClearFollowing }`
- Internal preservation: Dual-canvas layering (`canvasRef` + `activeCanvasRef` overlay for pencil), Fabric v7 canvas instance, `initSnapping(canvas)`, `useImageUpload({ fabricCanvas, socket, roomId })`.
- Sockets emitted: `draw-data`, `interaction-start`, `interaction-update`, `interaction-end`, `clear-canvas`, `delete-object`, `cursor-move`, `selection-change`.
- DOM Container: Must remain mounted in DOM (`display: activeView === 'whiteboard' ? 'block' : 'none'`).

### 3. Code Editor ↔ Room (`Room.jsx` ↔ `CodeEditor.jsx`)
- Props: `{ socket, roomId, user, initialData }`
- Monaco instance: `@monaco-editor/react` with `theme="vs"` or custom clean light theme, `language="cpp"`.
- Yjs binding: `useYjsSync({ socket, roomId, user, initialCode })` handling `yjs-join`, `yjs-update`, `yjs-awareness`, `yjs-sync`.
- Execution: Wandbox API POST, stdout/stderr formatted in light console drawer, output broadcast via socket `code-output`.
- DOM Container: Must remain mounted in DOM (`display: activeView === 'code' ? 'block' : 'none'`).

### 4. Chat ↔ Room (`Room.jsx` ↔ `Chat.jsx`)
- Props: `{ socket, roomId, user, t }`
- Socket events: `chat-message` emission and listener.
- REST endpoint: `getMessages(roomId, cursor)` for older message pagination on scroll up.

### 5. Voice Chat ↔ Room (`Room.jsx` ↔ `useVoiceChat.js`)
- Hook parameters: `{ socket, roomId, user }`
- Returns: `{ peers, localStream, isMuted, isDeafened, isLoopbackActive, toggleMute, toggleLoopback }`
- Signaling sockets: `user-joined`, `user-joined-signal`, `sending-signal`, `returning-signal`, `receiving-returned-signal`, `user-left`.
- Audio playback: Mounted `<Audio peer={peer} />` elements bound to stream tracks.

### 6. Command Palette ↔ Workspace (`CommandPalette.jsx` ↔ `window`)
- Trigger: `Ctrl+K` or `Cmd+K`.
- Event dispatch: `window.dispatchEvent(new CustomEvent('voxa-command', { detail: { commandId } }))`.
- Handlers in `Whiteboard.jsx` and `Room.jsx` listen for: `tool-select`, `zoom-in`, `zoom-out`, `zoom-fit`, `clear-canvas`, `export-png`, `toggle-sidebar`, `leave-room`.
