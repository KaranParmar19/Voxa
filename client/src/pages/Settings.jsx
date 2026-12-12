import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import SlideNavigation from "../components/SlideNavigation";
import Logo, { BrutalistMark } from "../components/Logo";
import { User, Volume2, Shield, Download, Key, Check } from "lucide-react";

export default function Settings() {
  const { user } = useAuth();
  const [displayName, setDisplayName] = useState(user?.name || "Developer");
  const [gridType, setGridType] = useState("dots");
  const [micTestActive, setMicTestActive] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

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
          width: "min(100% - 32px, 980px)",
          marginInline: "auto",
          paddingBlock: "48px 80px",
          display: "flex",
          flexDirection: "column",
          gap: "36px",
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
              marginBottom: "6px",
            }}
          >
            WORKSPACE CONFIGURATION
          </div>
          <h1
            style={{
              margin: 0,
              fontFamily: "var(--font-poster)",
              fontSize: "clamp(36px, 6vw, 56px)",
              textTransform: "uppercase",
              color: "#0C0C0E",
            }}
          >
            PREFERENCES & PROFILE
          </h1>
        </div>

        <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          {/* Profile Card */}
          <div
            style={{
              background: "#FFFFFF",
              border: "1.5px solid #DFD5C7",
              borderRadius: "16px",
              padding: "32px",
              boxShadow: "4px 4px 0 #DFD5C7",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px" }}>
              <User size={18} color="#F23B13" />
              <h2 style={{ margin: 0, fontFamily: "var(--font-poster)", fontSize: "22px", textTransform: "uppercase" }}>
                User Identity
              </h2>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
              <div>
                <label
                  style={{
                    display: "block",
                    fontFamily: "var(--font-mono)",
                    fontSize: "12px",
                    fontWeight: 700,
                    marginBottom: "6px",
                  }}
                >
                  DISPLAY NAME
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  style={{
                    width: "100%",
                    height: "44px",
                    borderRadius: "8px",
                    border: "1.5px solid #DFD5C7",
                    padding: "0 14px",
                    fontFamily: "var(--font-sans)",
                    fontSize: "14px",
                  }}
                />
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontFamily: "var(--font-mono)",
                    fontSize: "12px",
                    fontWeight: 700,
                    marginBottom: "6px",
                  }}
                >
                  ACCOUNT EMAIL
                </label>
                <input
                  type="email"
                  disabled
                  value={user?.email || "developer@voxa.studio"}
                  style={{
                    width: "100%",
                    height: "44px",
                    borderRadius: "8px",
                    border: "1.5px solid #E4E4E7",
                    background: "#F4F4F5",
                    padding: "0 14px",
                    fontFamily: "var(--font-mono)",
                    fontSize: "13px",
                    color: "#71717A",
                  }}
                />
              </div>
            </div>
          </div>

          {/* Whiteboard Preferences */}
          <div
            style={{
              background: "#FFFFFF",
              border: "1.5px solid #DFD5C7",
              borderRadius: "16px",
              padding: "32px",
              boxShadow: "4px 4px 0 #DFD5C7",
            }}
          >
            <h2 style={{ margin: "0 0 16px", fontFamily: "var(--font-poster)", fontSize: "22px", textTransform: "uppercase" }}>
              Canvas & Editor Defaults
            </h2>

            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label
                  style={{
                    display: "block",
                    fontFamily: "var(--font-mono)",
                    fontSize: "12px",
                    fontWeight: 700,
                    marginBottom: "8px",
                  }}
                >
                  DEFAULT CANVAS GRID
                </label>
                <div style={{ display: "flex", gap: "10px" }}>
                  {["dots", "lines", "blank"].map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setGridType(type)}
                      style={{
                        padding: "8px 20px",
                        borderRadius: "8px",
                        border: gridType === type ? "1.5px solid #F23B13" : "1.5px solid #DFD5C7",
                        background: gridType === type ? "#FEECE8" : "#FFFFFF",
                        color: gridType === type ? "#D92F0A" : "#0C0C0E",
                        fontFamily: "var(--font-mono)",
                        fontSize: "12px",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        cursor: "pointer",
                      }}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Audio Test */}
          <div
            style={{
              background: "#FFFFFF",
              border: "1.5px solid #DFD5C7",
              borderRadius: "16px",
              padding: "32px",
              boxShadow: "4px 4px 0 #DFD5C7",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px" }}>
              <Volume2 size={18} color="#F23B13" />
              <h2 style={{ margin: 0, fontFamily: "var(--font-poster)", fontSize: "22px", textTransform: "uppercase" }}>
                WebRTC Microphone Island
              </h2>
            </div>
            <p style={{ margin: "0 0 16px", fontSize: "14px", color: "#52525B" }}>
              Check input levels before joining a room. Audio stream is strictly P2P and encrypted.
            </p>
            <button
              type="button"
              onClick={() => setMicTestActive(!micTestActive)}
              style={{
                height: "40px",
                padding: "0 20px",
                borderRadius: "100px",
                border: "1.5px solid #0C0C0E",
                background: micTestActive ? "#10B981" : "#0C0C0E",
                color: "#FAF4EC",
                fontFamily: "var(--font-mono)",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {micTestActive ? "Microphone Active (Speaking OK)" : "Test Microphone Input"}
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <button
              type="submit"
              style={{
                height: "48px",
                padding: "0 32px",
                borderRadius: "100px",
                border: "none",
                background: "#F23B13",
                color: "#FAF4EC",
                fontFamily: "var(--font-poster)",
                fontSize: "17px",
                letterSpacing: "0.04em",
                textTransform: "uppercase",
                cursor: "pointer",
                boxShadow: "3px 3px 0 #0C0C0E",
              }}
            >
              Save Preferences
            </button>
            {saved && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  color: "#10B981",
                  fontFamily: "var(--font-mono)",
                  fontSize: "13px",
                  fontWeight: 700,
                }}
              >
                <Check size={16} />
                <span>Preferences updated successfully</span>
              </span>
            )}
          </div>
        </form>
      </main>
    </div>
  );
}
