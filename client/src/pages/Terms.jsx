import React from "react";
import SlideNavigation from "../components/SlideNavigation";

export default function Terms() {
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
            LEGAL FRAMEWORK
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
            TERMS OF SERVICE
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
              1. Acceptance of Terms
            </h2>
            <p style={{ margin: 0 }}>
              By creating a room, inviting collaborators, or connecting via guest links on Voxa Studio, you agree to these Terms of Service.
            </p>
          </section>

          <section>
            <h2 style={{ margin: "0 0 10px", fontFamily: "var(--font-poster)", fontSize: "24px", textTransform: "uppercase", color: "#0C0C0E" }}>
              2. Intellectual Property & Code Ownership
            </h2>
            <p style={{ margin: 0 }}>
              You and your team retain 100% ownership of all diagrams, vector assets, source code buffers, and architecture artifacts created within your Voxa rooms. Voxa claims no license, ownership, or derivative interest in your software.
            </p>
          </section>

          <section>
            <h2 style={{ margin: "0 0 10px", fontFamily: "var(--font-poster)", fontSize: "24px", textTransform: "uppercase", color: "#0C0C0E" }}>
              3. Service Availability
            </h2>
            <p style={{ margin: 0 }}>
              Voxa connects rooms over Socket.IO and peer-to-peer WebRTC. Availability depends on client network conditions and server hosting uptime.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
