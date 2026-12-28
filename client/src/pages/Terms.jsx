import { FileCheck, Copyright, Radio } from "lucide-react";
import Legal from "./Legal";

const sections = [
  {
    id: "acceptance", label: "Acceptance", icon: FileCheck,
    heading: "Acceptance of Terms",
    body: "By creating a room, inviting collaborators, or connecting via guest links on Voxa Studio, you agree to these Terms of Service.",
  },
  {
    id: "ownership", label: "Ownership", icon: Copyright,
    heading: "Intellectual Property & Code Ownership",
    body: "You and your team retain 100% ownership of all diagrams, vector assets, source code buffers, and architecture artifacts created within your Voxa rooms. Voxa claims no license, ownership, or derivative interest in your software.",
  },
  {
    id: "availability", label: "Availability", icon: Radio,
    heading: "Service Availability",
    body: "Voxa connects rooms over Socket.IO and peer-to-peer WebRTC. Availability depends on client network conditions and server hosting uptime.",
  },
].map(section => ({ ...section, search: [section.label, section.heading, section.body].join(" ") }));

export default function Terms() {
  return <Legal sections={sections} />;
}
