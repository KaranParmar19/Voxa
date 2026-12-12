import React from "react";
import SlideNavigation from "../components/SlideNavigation";

export default function Privacy() {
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
          width: "min(100% - 32px, 860px)",
          marginInline: "auto",
          paddingBlock: "64px 80px",
          display: "flex",
          flexDirection: "column",
          gap: "28px",
        }}
      >
        <div>
          <div
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#F23B13",
              marginBottom: "8px",
            }}
          >
            PRIVACY & DATA GOVERNANCE
          </div>
          <h1
            style={{
              margin: 0,
              fontFamily: "var(--font-poster)",
              fontSize: "clamp(40px, 7vw, 64px)",
              textTransform: "uppercase",
              color: "#0C0C0E",
            }}
          >
            PRIVACY POLICY
          </h1>
        </div>

        <div
          style={{
            background: "#FFFFFF",
            border: "1.5px solid #DFD5C7",
            borderRadius: "16px",
            padding: "40px",
            boxShadow: "4px 4px 0 #DFD5C7",
            fontSize: "15px",
            lineHeight: 1.65,
            color: "#3F3F46",
            display: "flex",
            flexDirection: "column",
            gap: "24px",
          }}
        >
          <section>
            <h2 style={{ margin: "0 0 10px", fontFamily: "var(--font-poster)", fontSize: "24px", textTransform: "uppercase", color: "#0C0C0E" }}>
              1. Peer-to-Peer Voice Audio
            </h2>
            <p style={{ margin: 0 }}>
              Audio in Voxa rooms is routed peer-to-peer over WebRTC. Voice streams are not persisted on our relay servers, and Voxa does not record or transcribe room conversations.
            </p>
          </section>

          <section>
            <h2 style={{ margin: "0 0 10px", fontFamily: "var(--font-poster)", fontSize: "24px", textTransform: "uppercase", color: "#0C0C0E" }}>
              2. Ephemeral CRDT Transactions
            </h2>
            <p style={{ margin: 0 }}>
              Live whiteboard strokes and Monaco code deltas are broadcast as binary Yjs updates across WebSocket connections. Room state snapshots are only saved when explicitly requested or configured by the room owner.
            </p>
          </section>

          <section>
            <h2 style={{ margin: "0 0 10px", fontFamily: "var(--font-poster)", fontSize: "24px", textTransform: "uppercase", color: "#0C0C0E" }}>
              3. Telemetry & Analytics
            </h2>
            <p style={{ margin: 0 }}>
              We do not sell user data or inject third-party ad trackers. Operational telemetry is limited to server error monitoring and connection handshake latency metrics.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
