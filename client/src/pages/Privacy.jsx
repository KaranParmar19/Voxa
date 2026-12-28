import { AudioLines, Layers, ChartNoAxesColumn } from "lucide-react";
import Legal from "./Legal";

const sections = [
  {
    id: "audio", label: "Voice audio", icon: AudioLines,
    heading: "Peer-to-Peer Voice Audio",
    body: "Audio in Voxa rooms is routed peer-to-peer over WebRTC. Voice streams are not persisted on our relay servers, and Voxa does not record or transcribe room conversations.",
  },
  {
    id: "transactions", label: "Live edits", icon: Layers,
    heading: "Ephemeral CRDT Transactions",
    body: "Live whiteboard strokes and Monaco code deltas are broadcast as binary Yjs updates across WebSocket connections. Room state snapshots are only saved when explicitly requested or configured by the room owner.",
  },
  {
    id: "analytics", label: "Analytics", icon: ChartNoAxesColumn,
    heading: "Telemetry & Analytics",
    body: "We do not sell user data or inject third-party ad trackers. Operational telemetry is limited to server error monitoring and connection handshake latency metrics.",
  },
].map(section => ({ ...section, search: [section.label, section.heading, section.body].join(" ") }));

export default function Privacy() {
  return <Legal sections={sections} privacy />;
}
