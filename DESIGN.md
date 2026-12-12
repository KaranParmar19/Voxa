# VOXA — Design System (`Voxa in Motion`)

> **Aesthetic Direction:** Warm, tactile, creative studio workspace. A warm paper canvas (`--voxa-paper`) paired with deep slate ink (`--voxa-ink`), terracotta coral (`--voxa-coral`), studio blue (`--voxa-blue`), and sage green (`--voxa-green`). Geometric display type (`Space Grotesk`) meets clean UI sans (`DM Sans`) and handwritten sticky-note annotations (`Caveat`).

---

## 1. Color System (OKLCH)

| Token | OKLCH Value | Role |
| :--- | :--- | :--- |
| `--voxa-paper` | `oklch(0.982 0.008 95)` | Primary warm paper canvas |
| `--voxa-paper-deep` | `oklch(0.958 0.016 92)` | Secondary recessed paper & section surface |
| `--voxa-white` | `oklch(0.998 0.003 96)` | Floating card, toolbar, & workspace surface |
| `--voxa-ink` | `oklch(0.205 0.025 266)` | Primary text, dark room showcase band, header CTA |
| `--voxa-coral` | `oklch(0.637 0.202 31)` | Primary action button, active tab accent, wordmark period |
| `--voxa-coral-soft` | `oklch(0.925 0.048 35)` | Sticky-note pink/coral tint, Last Call CTA band |
| `--voxa-blue` | `oklch(0.565 0.166 242)` | Code tool accent, secondary cursor, connector lines |
| `--voxa-blue-soft` | `oklch(0.919 0.038 231)` | Hero art halo, own chat message bubble |
| `--voxa-green` | `oklch(0.635 0.112 156)` | Live status dots, ticker strip, scribble underlines |
| `--voxa-green-soft` | `oklch(0.929 0.047 150)` | Sticky-note green tint, unified result banner |
| `--voxa-yellow` | `oklch(0.853 0.115 90)` | Ticker star marks, syntax highlight accent |
| `--border` | `oklch(0.88 0.018 88)` | Hairline borders across cards, grids, and toolbars |

---

## 2. Typography

- **Display (`--font-display`)**: `"Space Grotesk", sans-serif` — Wordmark, Hero H1 (`clamp(46px, 5.2vw, 72px)`), section H2s (`clamp(39px, 5vw, 59px)`), numbered overlines, and tool headings.
- **Body (`--font-sans`)**: `"DM Sans", sans-serif` — Descriptions, navigation, buttons, and room interface controls.
- **Handwritten (`--font-hand`)**: `"Caveat", cursive` — Sticky-note copy, italic headline accents (`.serif-italic`), margin callouts, and voice bar notes.
- **Monospace (`--font-mono`)**: `"JetBrains Mono", monospace` — Code editor previews, file bars, and room codes.

---

## 3. Page Architecture & Section Rhythm

1. **Site Header (`.site-header`)**: `voxa.` wordmark with coral-soft `AudioLines` circle, section navigation, `Sign in`, and `Start a room ↗` CTA.
2. **Hero (`.hero`)**: Split layout — left editorial copy with coral highlight + green hand-drawn `Scribble` underline; right tactile collage (`.mini-board`, `.mini-code`, `.mini-call`, animated cursor).
3. **Animated Ticker (`.ticker`)**: Sage green continuous marquee ribbon (`BOARD ✳ CODE ✳ CHAT ✳ VOICE ✳ THE WHOLE CONVERSATION`).
4. **01 / Problem Section (`#why-voxa`)**: `tab-chaos` grid contrasting scattered tools (`the sketch + the code + the chat + the call`) with `all in Voxa`.
5. **02 / Interactive Room Section (`#the-room`)**: Deep ink band housing the interactive `.room-frame` with switchable `Whiteboard` (tintable sticky notes), `Code` (runnable snippet + file tabs), and `Chat` (live message composer + reactions) plus bottom voice bar.
6. **03 / Four Tools Grid (`#tools`)**: 4-column architectural grid (`01 / SEE IT`, `02 / BUILD IT`, `03 / KEEP IT`, `04 / TALK IT OUT`).
7. **04 / How It Works (`#how-it-works`)**: Warm recessed paper band with 3 numbered session steps.
8. **Last Call CTA (`.last-call`)**: Soft coral band (`Save it a seat.`) with primary coral button and hand-drawn scribble.
9. **Footer (`.site-footer`)**: Wordmark, tagline, quick navigation, and copyright.
