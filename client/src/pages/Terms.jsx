import {
  FileCheck,
  KeyRound,
  Users,
  Copyright,
  ShieldAlert,
  Terminal,
  Headphones,
  HardDrive,
  Radio,
  Scale,
} from "lucide-react";
import Legal from "./Legal";

const SUMMARY_CARDS = [
  [
    "01 · OWNERSHIP",
    "Your work stays yours",
    "You retain 100% ownership of every whiteboard diagram, code buffer, upload, and chat message created in your rooms.",
  ],
  [
    "02 · VOICE",
    "Peer-to-peer, unrecorded",
    "Audio routes directly between participant browsers over WebRTC. Voxa servers coordinate signaling only and never record voice.",
  ],
  [
    "03 · ACCESS",
    "Hosts control room roles",
    "Room hosts decide whether a room is open or invite-only, issue editor or viewer links with expiry caps, and revoke access anytime.",
  ],
  [
    "04 · CODE RUNS",
    "Avoid secrets in snippets",
    "Code execution runs on external sandboxed compilers (Wandbox) or a local browser worker. Never run production API keys or private data.",
  ],
];

const sections = [
  {
    id: "acceptance",
    label: "Scope & acceptance",
    icon: FileCheck,
    heading: "Scope & Acceptance of Terms",
    paragraphs: [
      "These Terms of Service govern your access to and use of Voxa Studio, including the hosted web application, collaborative whiteboard, Yjs code editor, room chat, WebRTC voice channels, invite system, and public API endpoints.",
      "By creating an account, opening or joining a room, accepting an invite link, or calling the Voxa API, you agree to be bound by these Terms and the Privacy Policy. If you are using Voxa on behalf of a team or organization, you confirm that you have authority to accept these Terms for that team.",
    ],
    bullets: [
      ["Eligibility", "You must be at least 13 years old, or the minimum age required for digital consent in your jurisdiction, to create an account or join a room."],
      ["Self-hosted instances", "If you deploy the Voxa codebase on your own infrastructure, you are solely responsible for hosting compliance, authentication keys, database retention, and user notices for your deployment."],
    ],
  },
  {
    id: "accounts",
    label: "Accounts & security",
    icon: KeyRound,
    heading: "Accounts, Authentication & Access Security",
    paragraphs: [
      "Voxa supports account sign-in through email and password credentials (stored with bcrypt hashing) and Google OAuth 2.0. Authenticated sessions use signed JSON Web Tokens (JWTs) valid for up to 30 days.",
    ],
    bullets: [
      ["Account stewardship", "Keep your login credentials and bearer tokens confidential. You are responsible for activity performed under your account unless you notify us or revoke compromised sessions."],
      ["Accurate registration", "Provide a valid email address and display name when creating an account. Do not impersonate another person or misrepresent your affiliation."],
      ["Anti-abuse verification", "Sign-up and sign-in routes enforce per-IP rate limits and may require Cloudflare Turnstile verification to block automated abuse."],
      ["Google OAuth linking", "Accounts created through Google OAuth sign in through Google and do not accept password-based login unless separately configured."],
    ],
  },
  {
    id: "roles",
    label: "Rooms & permissions",
    icon: Users,
    heading: "Rooms, Roles & Invite Controls",
    paragraphs: [
      "Every room in Voxa is governed by its creator (Host), who controls membership, role assignments, and invite links. Permissions are enforced server-side on both REST requests and Socket.IO mutations.",
    ],
    table: {
      headers: ["Role", "Whiteboard & Code", "Room Controls"],
      rows: [
        ["Host", "Full read and write access to canvas objects, Yjs code buffer, uploads, and chat.", "Rename or delete room, toggle invite-only mode, issue or revoke invite links, change roles, and remove participants."],
        ["Editor", "Create, edit, and delete canvas objects, edit synchronized code, run snippets, and post chat or anchored threads.", "Cannot lock the room, change other participants' roles, revoke links, or delete the room."],
        ["Viewer", "Read-only view of canvas, code buffer, live cursors, and shared execution output; can join chat and voice.", "Blocked server-side from mutating whiteboard state, pushing Yjs updates, clearing the canvas, or running code."],
      ],
    },
    callout: {
      tone: "note",
      title: "Host responsibility for shared links",
      body: "Anyone who holds a valid, non-expired invite link can join with the role embedded in that token until it expires, reaches its max-use limit, or is revoked by the host.",
    },
  },
  {
    id: "ownership",
    label: "Your content & IP",
    icon: Copyright,
    heading: "Intellectual Property & Content Ownership",
    paragraphs: [
      "You and your collaborators retain 100% ownership of all diagrams, wireframe layouts, vector objects, source code buffers, uploaded files, and chat messages created or uploaded inside your Voxa rooms. Voxa claims no ownership or derivative rights in your work.",
      "To operate the workspace, you grant Voxa a limited, non-exclusive, revocable operational license solely to store, transmit, render, synchronize, and display your content to the room participants you authorize. This license ends when you delete the content or room, subject to standard database cleanup.",
    ],
    bullets: [
      ["Voxa brand & software", "The Voxa Studio name, brand marks, interface design, and underlying application code remain protected under their respective repository license and copyright notices."],
      ["Third-party rights", "You confirm that you have the necessary rights to upload or share any images, PDFs, code snippets, or documents you place inside a room."],
    ],
  },
  {
    id: "acceptable-use",
    label: "Acceptable use",
    icon: ShieldAlert,
    heading: "Acceptable Use & Platform Integrity",
    paragraphs: [
      "Voxa is built for collaborative engineering, diagramming, design reviews, and pair programming. You agree not to misuse the platform or interfere with other users' rooms.",
    ],
    bullets: [
      ["No malicious uploads or exploits", "Do not attempt to upload executable payloads, scripted SVG files, malware, or exploit cross-site scripting, authentication flows, or rate limits."],
      ["No abusive compute workloads", "Do not use the remote code execution panel for cryptocurrency mining, network scanning, denial-of-service traffic, or automated scraping."],
      ["No unauthorized access", "Do not probe rooms, brute-force 6-character room codes, replay invite tokens, or access private metrics endpoints without authorization."],
      ["Respectful collaboration", "Do not harass, threaten, or share unlawful or infringing material in room chats, whiteboards, or voice channels."],
    ],
  },
  {
    id: "execution",
    label: "Code execution",
    icon: Terminal,
    heading: "Code Execution & Third-Party Infrastructure",
    paragraphs: [
      "Running code from the Voxa Code tab transmits your active editor buffer and optional standard input to external sandboxed compiler endpoints (Wandbox) for C++, Python, JavaScript, Rust, and Go, or executes JavaScript inside an isolated browser Web Worker fallback when remote compiler limits apply. Output is broadcast to all participants currently in your room.",
      "Voxa relies on third-party infrastructure providers to operate the hosted service, including Cloudflare Workers (static asset edge and keepalive scheduling), Render (application server hosting), MongoDB Atlas (database storage), Google (OAuth 2.0 sign-in), and Wandbox (remote compilation).",
    ],
    callout: {
      tone: "warn",
      title: "Do not execute confidential secrets",
      body: "Treat the room code runner as a shared scratchpad. Never paste production credentials, API keys, private customer records, or regulated data into code snippets sent to external compilers.",
    },
  },
  {
    id: "voice",
    label: "WebRTC voice",
    icon: Headphones,
    heading: "Peer-to-Peer Voice & Room Communications",
    paragraphs: [
      "Voice chat in Voxa uses direct peer-to-peer WebRTC connections coordinated through Socket.IO signaling. Voxa servers exchange SDP and ICE handshake metadata only; voice audio streams travel directly between participant browsers and are never recorded or transcribed by Voxa.",
    ],
    bullets: [
      ["Network visibility", "Because WebRTC connects peers directly, participants in an active voice session may expose their IP address to other browsers in the same room as part of standard ICE negotiation."],
      ["Consent before recording", "If you record your screen or browser audio locally during a session, you are responsible for informing teammates and complying with applicable recording consent laws."],
    ],
  },
  {
    id: "storage",
    label: "Uploads & retention",
    icon: HardDrive,
    heading: "File Uploads, Persistence & Deletion",
    paragraphs: [
      "Authenticated editors may attach raster images, PDFs, or plain text/JSON files up to 10 MB per upload. SVG files are rejected to prevent stored XSS, and uploaded files are served with strict sandboxed headers.",
      "Whiteboard objects, binary Yjs document snapshots, and chat messages persist in MongoDB until modified or deleted by the room host. OAuth one-time exchange codes are stored only as SHA-256 hashes and expire automatically after 60 seconds.",
    ],
    bullets: [
      ["Export your critical work", "Voxa is a live collaboration workspace, not a permanent archival vault. Use the board export and code download tools to keep local copies of important engineering artifacts."],
      ["Room deletion", "Deleting a room as host removes active access to the room and its associated live collaboration state."],
    ],
  },
  {
    id: "availability",
    label: "Availability & suspension",
    icon: Radio,
    heading: "Service Availability, Changes & Termination",
    paragraphs: [
      "We work to keep Voxa responsive and reliable, including automated health monitoring and scheduled keepalive checks, but real-time collaboration depends on browser WebSocket stability, peer network conditions, and third-party hosting providers. We do not guarantee uninterrupted uptime or a specific service-level agreement on the hosted instance.",
    ],
    bullets: [
      ["Feature updates", "We may add, refine, or retire workspace features, compiler runtimes, or rate limits to keep the service secure and maintainable."],
      ["Enforcement", "We may suspend or restrict accounts, rooms, or IP addresses that violate Acceptable Use, threaten service stability, or abuse third-party execution quotas."],
      ["Leaving Voxa", "You may stop using Voxa at any time, export your diagrams and source files, and delete rooms you host directly from the Dashboard."],
    ],
  },
  {
    id: "liability",
    label: "Disclaimers & updates",
    icon: Scale,
    heading: "Disclaimers, Limitation of Liability & Updates",
    paragraphs: [
      "Voxa Studio is provided on an \"as is\" and \"as available\" basis without warranties of any kind, whether express or implied, including merchantability, fitness for a particular purpose, or non-infringement. You are responsible for reviewing any code compiled or shared in a room before using it in production systems.",
      "To the maximum extent permitted by applicable law, Voxa Studio and its contributors are not liable for any indirect, incidental, special, consequential, or punitive damages, or for loss of data, profits, or work interruption arising from your use of or inability to use the service.",
      "When these Terms change materially, we will update the Effective Date and Version at the top of this page and record the update in the Voxa Changelog. Continued use of Voxa after updated Terms take effect constitutes acceptance of the revised Terms.",
    ],
  },
].map((section) => ({
  ...section,
  search: [
    section.label,
    section.heading,
    ...(section.paragraphs || []),
    ...(section.bullets || []).flat(),
    ...(section.table ? [...section.table.headers, ...section.table.rows.flat()] : []),
    section.callout ? `${section.callout.title} ${section.callout.body}` : "",
  ].join(" "),
}));

export default function Terms() {
  return (
    <Legal
      sections={sections}
      summaryCards={SUMMARY_CARDS}
      meta={{
        effective: "January 2027",
        version: "2.0",
        scope: "Voxa Studio web app, rooms & APIs",
      }}
    />
  );
}
