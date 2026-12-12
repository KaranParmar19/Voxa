import React from "react";
import { Link } from "react-router-dom";
import Logo, { BrutalistMark } from "../components/Logo";
import { ArrowLeft, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div
      style={{
        background: "#F23B13",
        color: "#FAF4EC",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "36px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Link to="/" style={{ textDecoration: "none" }}>
          <Logo variant="light" />
        </Link>
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "12px",
            fontWeight: 700,
            letterSpacing: "0.14em",
          }}
        >
          STATUS // 404
        </span>
      </div>

      <div style={{ textAlign: "center", maxWidth: "800px", marginInline: "auto" }}>
        <h1
          style={{
            fontFamily: "var(--font-poster)",
            fontSize: "clamp(88px, 18vw, 240px)",
            lineHeight: 0.82,
            margin: "0 0 16px",
            letterSpacing: "-0.02em",
            textTransform: "uppercase",
          }}
        >
          404
        </h1>
        <p
          style={{
            fontFamily: "var(--font-script)",
            fontSize: "clamp(36px, 6vw, 68px)",
            color: "#0C0C0E",
            margin: "0 0 24px",
            lineHeight: 1,
            transform: "rotate(-3deg)",
          }}
        >
          Room coordinates unknown
        </p>
        <p
          style={{
            fontFamily: "var(--font-sans)",
            fontSize: "16px",
            lineHeight: 1.5,
            maxWidth: "480px",
            margin: "0 auto 36px",
          }}
        >
          The room, document, or route you requested does not exist or has been archived by its creator.
        </p>

        <div style={{ display: "flex", justifyContent: "center", gap: "14px", flexWrap: "wrap" }}>
          <Link
            to="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              height: "48px",
              paddingInline: "24px",
              borderRadius: "100px",
              background: "#0C0C0E",
              color: "#FAF4EC",
              fontFamily: "var(--font-poster)",
              fontSize: "17px",
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              textDecoration: "none",
            }}
          >
            <ArrowLeft size={16} />
            <span>Return to Voxa Home</span>
          </Link>
          <Link
            to="/dashboard"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              height: "48px",
              paddingInline: "24px",
              borderRadius: "100px",
              background: "#FAF4EC",
              color: "#0C0C0E",
              fontFamily: "var(--font-poster)",
              fontSize: "17px",
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              textDecoration: "none",
            }}
          >
            <Home size={16} />
            <span>Go to Dashboard</span>
          </Link>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "11px",
            letterSpacing: "0.12em",
          }}
        >
          VOXA STUDIO // 2026
        </span>
        <BrutalistMark color="#FAF4EC" size={38} />
      </div>
    </div>
  );
}
