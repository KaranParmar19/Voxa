import React from "react";
import SlideNavigation from "../components/SlideNavigation";
import { CheckCircle2 } from "lucide-react";

export default function Changelog() {
  const releases = [
    {
      version: "v2.4.0",
      date: "November 2026",
      summary: "Editorial Poster Landing & Slide Navigation",
      highlights: [
        "Full-bleed vermilion poster hero layout on the landing page",
        "Interactive room cutaway diagram with Exploded and Stacked views",
        "Angled slide navigation panel with Escape key dismissal",
      ],
    },
    {
      version: "v2.3.0",
      date: "October 2026",
      summary: "WebRTC Voice Controls & Participant Presence",
      highlights: [
        "Peer-to-peer WebRTC mesh audio signaling over Socket.IO",
        "Client-side speaking indicators for active room participants",
        "One-click microphone mute toggle inside the room toolbar",
      ],
    },
    {
      version: "v2.2.0",
      date: "September 2026",
      summary: "Yjs Monaco Code Editor Synchronization",
      highlights: [
        "Real-time collaborative editing powered by Yjs CRDT updates",
        "Multi-user cursor positions across active room editors",
        "Side-by-side split view pairing whiteboard and code buffer",
      ],
    },
    {
      version: "v2.1.0",
      date: "August 2026",
      summary: "Wireframe Stencils & Grid Snapping",
      highlights: [
        "System architecture and UI wireframe stencil blocks on the canvas",
        "Magnetic snap-to-grid alignment helpers for canvas objects",
        "Room invite links and role management endpoints",
      ],
    },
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
        style={{
          width: "min(100% - 32px, 1080px)",
          marginInline: "auto",
          paddingBlock: "64px 80px",
          display: "flex",
          flexDirection: "column",
          gap: "48px",
        }}
      >
        <div style={{ textAlign: "center", maxWidth: "680px", marginInline: "auto" }}>
          <h1
            style={{
              margin: "0 0 16px",
              fontFamily: "var(--font-poster)",
              fontSize: "clamp(48px, 8vw, 84px)",
              lineHeight: 0.9,
              letterSpacing: "-0.015em",
              textTransform: "uppercase",
              color: "#0C0C0E",
            }}
          >
            Changelog
          </h1>

          <p
            style={{
              margin: 0,
              fontSize: "16px",
              lineHeight: 1.5,
              color: "#3F3F46",
              fontFamily: "var(--font-sans)",
            }}
          >
            Recent updates shipped to the Voxa workspace.
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
          {releases.map((rel) => (
            <section
              key={rel.version}
              style={{
                background: "#FFFFFF",
                border: "1.5px solid #DFD5C7",
                borderRadius: "20px",
                padding: "clamp(24px, 4vw, 40px)",
                boxShadow: "4px 4px 0 #DFD5C7",
                display: "flex",
                flexDirection: "column",
                gap: "16px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "12px",
                }}
              >
                <span
                  style={{
                    fontFamily: "var(--font-poster)",
                    fontSize: "28px",
                    letterSpacing: "0.02em",
                    color: "#0C0C0E",
                  }}
                >
                  {rel.version}
                </span>

                <div
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "#52525B",
                    letterSpacing: "0.06em",
                  }}
                >
                  {rel.date}
                </div>
              </div>

              <h2
                style={{
                  margin: 0,
                  fontFamily: "var(--font-sans)",
                  fontSize: "18px",
                  fontWeight: 700,
                  color: "#0C0C0E",
                }}
              >
                {rel.summary}
              </h2>

              <ul
                style={{
                  margin: "8px 0 0",
                  padding: 0,
                  listStyle: "none",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                {rel.highlights.map((h, i) => (
                  <li
                    key={i}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "10px",
                      fontSize: "14px",
                      color: "#3F3F46",
                      lineHeight: 1.45,
                    }}
                  >
                    <CheckCircle2
                      size={16}
                      color="#F23B13"
                      aria-hidden="true"
                      style={{ flexShrink: 0, marginTop: "2px" }}
                    />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
