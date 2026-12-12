# Voxa E2E Testing Infrastructure Specification

## 1. Test Philosophy: Opaque-Box, Requirement-Driven Testing

Voxa's testing strategy adheres to strict **opaque-box, requirement-driven** principles. The automated test suite validates the system strictly against user-facing capabilities, interfaces, and operational requirements defined in `PROJECT.md § Feature Inventory` and `ORIGINAL_REQUEST.md`, rather than asserting on internal implementation minutiae.

### Core Principles
1. **Zero Facades, Genuine Execution**: Every test runs authentic React component trees, real state transitions, and real DOM event handling. No hardcoded test passes or dummy mocks that bypass business logic are permitted.
2. **Behavior Over Implementation**: Tests assert on outward state: user actions (clicks, keyboard input, drag gestures), DOM mutations, emitted real-time socket events, and visual token conformance.
3. **Deterministic Subsystem Decoupling**: External hardware and remote networks (browser media capture, physical WebRTC ICE signaling, remote Wandbox API, remote Socket.IO server) are isolated at the browser boundary using deterministic, in-memory mocks that run in headless JSDOM environments.
4. **4-Tier Verification Hierarchy**:
   - **Tier 1 (Feature Coverage)**: Validates happy paths and standard operating conditions for all 33 features (minimum 5 tests per feature, >=165 tests total).
   - **Tier 2 (Boundary & Corner Cases)**: Validates extreme parameters, malformed payloads, network disconnects, rapid repeated actions, and stress limits across all 33 features (minimum 5 tests per feature, >=165 tests total).
   - **Tier 3 (Cross-Feature Combinations)**: Validates concurrent pairwise interactions (P1 through P10) across whiteboard, editor, chat, voice, command palette, and auth.
   - **Tier 4 (Real-World Application Scenarios)**: Validates full multi-step user workflows (S1 through S5) executing complete end-to-end sessions.

---

## 2. Feature Inventory Coverage Table (Features 1 to 33)

| # | Feature Name | Category | Scope / Target Subsystem | Tier 1 (Happy) | Tier 2 (Boundary) | Tier 3 (Pairwise) | Tier 4 (Scenario) |
|---|--------------|----------|--------------------------|----------------|-------------------|-------------------|-------------------|
| 1 | Light Theme Design Tokens | Theme & Tokens | `tokens.css`, `:root` tokens, contrast | >= 5 tests | >= 5 tests | P5 | S1, S3 |
| 2 | Dead Code & Directory Pruning | Codebase Health | Pruned orphaned imports & empty dirs | >= 5 tests | >= 5 tests | - | S1 |
| 3 | Clean Base Styles & Resets | Base Styles | `base.css`, focus-visible, scrollbar | >= 5 tests | >= 5 tests | - | S1, S4 |
| 4 | Landing Page Layout Redesign | Landing Page | `Home.jsx`, clean hero, interactive tabs | >= 5 tests | >= 5 tests | - | S1 |
| 5 | Landing Navigation & Header | Landing Page | `Home.jsx`, logo, anchor links, CTAs | >= 5 tests | >= 5 tests | - | S1 |
| 6 | Auth Login View Redesign | Authentication | `Login.jsx`, studio card, JWT handling | >= 5 tests | >= 5 tests | P10 | S2 |
| 7 | Auth Signup View Redesign | Authentication | `Signup.jsx`, validation, error handling | >= 5 tests | >= 5 tests | - | S1 |
| 8 | Dashboard Header & Lobby Status | Dashboard | `Dashboard.jsx`, studio status, profile | >= 5 tests | >= 5 tests | - | S1, S2 |
| 9 | Dashboard Primary Action Cards | Dashboard | `Dashboard.jsx`, create & join cards | >= 5 tests | >= 5 tests | P10 | S1, S2 |
| 10 | Dashboard Recent Rooms List | Dashboard | `Dashboard.jsx`, room cards, badges | >= 5 tests | >= 5 tests | - | S2, S4 |
| 11 | Dashboard Clutter Removal | Dashboard | Removed sticker & ticking clock | >= 5 tests | >= 5 tests | - | S1, S2 |
| 12 | Room Workspace App Shell | Room Workspace | `Room.jsx`, header, status dot, invite | >= 5 tests | >= 5 tests | P3, P9, P10 | S1, S2, S3 |
| 13 | View Switching (Board / Code) | Room Workspace | Persistent DOM tabs (`block`/`none`) | >= 5 tests | >= 5 tests | P1, P4 | S1, S3, S4 |
| 14 | Infinite Whiteboard Canvas | Whiteboard | `Whiteboard.jsx`, pan/zoom, dual-canvas | >= 5 tests | >= 5 tests | P1, P2, P6 | S1, S4, S5 |
| 15 | Whiteboard Light Theme | Whiteboard | Paper canvas `#FFFFFF`, dark stroke | >= 5 tests | >= 5 tests | P5 | S1, S3, S5 |
| 16 | Whiteboard Shapes & Text | Whiteboard | Rect, Circle, Triangle, Arrow, IText | >= 5 tests | >= 5 tests | - | S3, S5 |
| 17 | Object Snapping & Alignment | Whiteboard | `snapping.js`, guidelines, center snap | >= 5 tests | >= 5 tests | P2, P7 | S5 |
| 18 | Contextual Selection Toolbar | Whiteboard | `ContextualToolbar.jsx`, duplicate, z-index | >= 5 tests | >= 5 tests | P5 | S3, S5 |
| 19 | Live Multiplayer Cursors | Whiteboard | `LiveCursors.jsx`, edge clamping, follow | >= 5 tests | >= 5 tests | P6 | S3, S5 |
| 20 | Remote Stroke Streaming | Whiteboard | `interaction-start/update/end` | >= 5 tests | >= 5 tests | P7 | S3, S5 |
| 21 | Image Upload & Paste | Whiteboard | `useImageUpload.js`, drag/drop, scale | >= 5 tests | >= 5 tests | P7 | S5 |
| 22 | Monaco Editor Light Theme | Code Editor | `CodeEditor.jsx`, `"vs"` light theme | >= 5 tests | >= 5 tests | - | S1, S3 |
| 23 | Yjs Collaborative Sync | Code Editor | `useYjsSync.js`, CRDT delta, awareness | >= 5 tests | >= 5 tests | P1, P8 | S3 |
| 24 | Code Execution & Console Drawer | Code Editor | Wandbox C++ compilation, console drawer | >= 5 tests | >= 5 tests | P4, P8 | S1, S3 |
| 25 | Synchronized Room Chat | Room Chat | `Chat.jsx`, bubbles, pagination, rate limit | >= 5 tests | >= 5 tests | P2, P8 | S1, S2, S3 |
| 26 | WebRTC Voice Mesh | Voice Channels | `useVoiceChat.js`, SimplePeer, mute | >= 5 tests | >= 5 tests | P3 | S2 |
| 27 | Participant Presence Map | Room Workspace | Presence rings, speaking, idle timer | >= 5 tests | >= 5 tests | P6 | S2, S3 |
| 28 | Resizable Docking Sidebar | Room Workspace | 260px-500px resize, persistence | >= 5 tests | >= 5 tests | P3, P9 | S4 |
| 29 | Command Palette Light Theme | Command Palette | `CommandPalette.jsx`, Ctrl+K, light styling | >= 5 tests | >= 5 tests | P4, P5 | S4, S5 |
| 30 | Fullscreen Mode | Room Workspace | Fullscreen API, auto-hide sidebar | >= 5 tests | >= 5 tests | P9 | S4 |
| 31 | Production Build Integrity | Build & Health | `npm run build` succeeds, 0 errors | >= 5 tests | >= 5 tests | - | - |
| 32 | Full Navigation & Console Health | Build & Health | 0 exceptions navigating all routes | >= 5 tests | >= 5 tests | - | S1, S2 |
| 33 | 100% E2E Test Suite Pass | Verification | Complete 4-tier suite execution | >= 5 tests | >= 5 tests | - | S1-S5 |

---

## 3. Test Architecture & Runner Commands

### Directory Structure

```
client/src/test/
├── setupTests.js                     # Global JSDOM polyfills & browser mocks
├── mocks/
│   ├── mockSocket.js                 # In-memory Socket.IO event bus & server simulation
│   ├── mockMonaco.jsx                # Monaco Editor mock compatible with Yjs CRDT binding
│   ├── mockSimplePeer.js             # WebRTC mesh & signaling mock
│   └── mockWandbox.js                # Wandbox C++ compilation fetch interceptor
├── utils/
│   ├── renderWithProviders.jsx       # MemoryRouter + AuthProvider + ToastProvider wrapper
│   ├── yjsSimulation.js              # Yjs binary delta & awareness simulation helpers
│   └── cssTokenVerifier.js           # Design token & anti-slop verifier
├── tier1_features/                   # Tier 1: Feature Coverage (33 suites, >=165 tests)
│   ├── f01_to_f05_theme_landing.test.jsx
│   ├── f06_to_f11_auth_dashboard.test.jsx
│   ├── f12_to_f15_room_whiteboard_base.test.jsx
│   ├── f16_to_f21_whiteboard_advanced.test.jsx
│   ├── f22_to_f24_code_editor.test.jsx
│   ├── f25_to_f28_chat_voice_sidebar.test.jsx
│   └── f29_to_f33_palette_build_health.test.jsx
├── tier2_boundaries/                 # Tier 2: Boundary & Corner Cases (33 suites, >=165 tests)
│   ├── b01_to_b05_theme_landing.test.jsx
│   ├── b06_to_b11_auth_dashboard.test.jsx
│   ├── b12_to_b15_room_whiteboard_base.test.jsx
│   ├── b16_to_b21_whiteboard_advanced.test.jsx
│   ├── b22_to_b24_code_editor.test.jsx
│   ├── b25_to_b28_chat_voice_sidebar.test.jsx
│   └── b29_to_b33_palette_build_health.test.jsx
├── tier3_pairwise/                   # Tier 3: Pairwise Combinations (P1 to P10)
│   └── pairwise_interactions.test.jsx
└── tier4_real_world/                 # Tier 4: Real-World Scenarios (S1 to S5)
    └── real_world_scenarios.test.jsx
```

### Test Runner Commands

- **Run all automated tests**:
  ```powershell
  npm --prefix client test
  # or directly:
  node client/node_modules/vitest/vitest.mjs run --root client
  ```
- **Run specific tier**:
  ```powershell
  node client/node_modules/vitest/vitest.mjs run --root client src/test/tier1_features
  node client/node_modules/vitest/vitest.mjs run --root client src/test/tier2_boundaries
  node client/node_modules/vitest/vitest.mjs run --root client src/test/tier3_pairwise
  node client/node_modules/vitest/vitest.mjs run --root client src/test/tier4_real_world
  ```

---

## 4. Real-World Application Scenarios (Tier 4)

- **S1: New Developer Onboarding to Collaborative Session**:
  User lands on homepage, starts room via CTA, registers account, creates room in dashboard, sketches architecture on whiteboard, switches to code editor, compiles C++ with Wandbox, chats with peers, cleanly leaves room back to dashboard.
- **S2: Returning Developer Quick Re-Engagement & Room Code Join**:
  User logs in via studio login card, checks recent rooms inventory, inputs 6-character room code, joins room, toggles microphone & tests loopback audio, sends chat message, exits.
- **S3: Real-Time Pair Programming & Architecture Review Session**:
  Host creates room, peer joins, host places shapes and modifies colors via contextual toolbar, peer enters follower mode, host switches to code editor, both edit concurrently via Yjs CRDT, execute code, observe synchronized Wandbox compile output in light console drawer.
- **S4: High-Stress Workspace Navigation & Layout Resilience**:
  Extreme zoom bounds (10% to 800%), return-to-content pan, rapid drag-resizing and double-click sidebar reset, 10 rapid view toggles, fullscreen entry and exit, command palette PNG export, room deletion.
- **S5: Multi-User Collaborative Diagramming & Asset Insertion**:
  Image drag-and-drop onto canvas, auto-scaling, center and peer edge snapping alignment, multi-user remote stroke streaming, multiplayer live cursor badges with edge clamping, text editing, and canvas export.

---

## 5. Coverage Thresholds

| Metric | Target Threshold | Actual Count | Pass Criteria |
|--------|------------------|--------------|---------------|
| Tier 1: Feature Coverage | >= 5 tests per feature (33 features) | >= 165 tests | 100% passing, 0 skips |
| Tier 2: Boundary & Corner Cases | >= 5 tests per feature (33 features) | >= 165 tests | 100% passing, 0 skips |
| Tier 3: Pairwise Combinations | P1 through P10 | >= 10 tests | 100% passing, 0 skips |
| Tier 4: Real-World Scenarios | S1 through S5 | >= 5 tests | 100% passing, 0 skips |
| Total Automated Tests | >= 345 tests | >= 350 tests | 100% passing, 0 failures |
