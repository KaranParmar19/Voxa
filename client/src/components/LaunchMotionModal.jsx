import React, { useState, useEffect, useRef } from "react";
import { motion as Motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  X,
  Play,
  Pause,
  RotateCcw,
  Workflow,
  Code2,
  AudioLines,
  ArrowRight,
  Check,
  MousePointer2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { BrutalistMark } from "./Logo";

const STAGES = [
  {
    id: "wireframe",
    number: "01",
    title: "Sketch the flow",
    subtitle:
      "Draw the screen together and follow a teammate’s cursor.",
    icon: Workflow,
    color: "#F23B13",
    badge: "Infinite Canvas",
  },
  {
    id: "code",
    number: "02",
    title: "Edit together",
    subtitle:
      "Work in the same file and share the output with the room.",
    icon: Code2,
    color: "#0C0C0E",
    badge: "Yjs / Monaco Sync",
  },
  {
    id: "voice",
    number: "03",
    title: "Talk it through",
    subtitle:
      "Use voice for the discussion and leave decisions in the room chat.",
    icon: AudioLines,
    color: "#F23B13",
    badge: "WebRTC Mesh",
  },
];

export default function LaunchMotionModal({ isOpen, ...props }) {
  return isOpen ? <StudioTour {...props} /> : null;
}

function StudioTour({ onClose, onLaunch }) {
  const navigate = useNavigate();
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const reduced = useReducedMotion();
  const dialog = useRef(null);
  const [isPlaying, setIsPlaying] = useState(!reduced);
  const moving = isPlaying && !reduced;
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isPlaying) return;

    const intervalMs = 50;
    const stepDurationMs = 4000;
    const totalDurationMs = stepDurationMs * STAGES.length;

    const timer = setInterval(() => {
      setProgress((prev) => {
        const next = prev + (intervalMs / totalDurationMs) * 100;
        if (next >= 100) {
          setIsPlaying(false);
          return 100;
        }
        const stageIdx = Math.min(
          Math.floor((next / 100) * STAGES.length),
          STAGES.length - 1
        );
        setActiveStageIdx(stageIdx);
        return next;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isPlaying]);

  useEffect(() => {
    const modal = dialog.current;
    modal.showModal();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      modal.close();
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const currentStage = STAGES[activeStageIdx];

  const handleSelectStage = (idx) => {
    setIsPlaying(false);
    setActiveStageIdx(idx);
    setProgress((idx / STAGES.length) * 100);
  };

  const handleRestart = () => {
    setProgress(0);
    setActiveStageIdx(0);
    setIsPlaying(true);
  };

  return (
    <AnimatePresence>
      <dialog ref={dialog} className="studio-tour" onCancel={onClose}
        role="dialog"
        aria-modal="true"
        aria-label="Voxa Launch Motion Tour"
        data-lenis-prevent
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 9999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "16px",
          backgroundColor: "rgba(12, 12, 14, 0.72)",
          backdropFilter: "blur(8px)",
          WebkitBackdropFilter: "blur(8px)",
        }}
        onClick={onClose}
      >
        <Motion.div
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 16 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          style={{
            width: "100%",
            maxWidth: "760px",
            maxHeight: "calc(100svh - 32px)",
            backgroundColor: "#FFFFFF",
            borderRadius: "14px",
            border: "2px solid #0C0C0E",
            boxShadow: "0 24px 96px #0004",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: "16px 20px",
              borderBottom: "2px solid #0C0C0E",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              backgroundColor: "#0C0C0E",
              color: "#FAF4EC",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <BrutalistMark color="#F23B13" size={28} />
              <span
                style={{
                  fontFamily: "var(--font-poster)",
                  fontSize: "20px",
                  letterSpacing: "0.04em",
                  color: "#FAF4EC",
                }}
              >
                VOXA MOTION TOUR · 12S
              </span>
              <span style={{ fontSize: "12px", color: "#D4D4D8" }}>
                Interactive Preview
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              style={{
                background: "transparent",
                border: "none",
                cursor: "pointer",
                padding: "6px",
                borderRadius: "8px",
                color: "#FAF4EC",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Progress Bar */}
          <div style={{ width: "100%", height: "4px", backgroundColor: "#F2EAE0" }}>
            <Motion.div
              style={{
                height: "100%",
                backgroundColor: "#F23B13",
                width: `${progress}%`,
              }}
            />
          </div>

          {/* Main Visual Animation Canvas */}
          <div
            style={{
              padding: "24px",
              backgroundColor: "#FAF4EC",
              minHeight: "260px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <AnimatePresence mode="wait">
              {activeStageIdx === 0 && (
                <Motion.div
                  key="stage-0"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  style={{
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
                    }}
                  >
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                        color: "#FAF4EC",
                        backgroundColor: "#F23B13",
                        padding: "3px 8px",
                        borderRadius: "6px",
                      }}
                    >
                      {currentStage.badge}
                    </span>
                    <span style={{ fontSize: "11.5px", fontWeight: 700, color: "#0C0C0E" }}>
                      ● 3 team cursors live
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      flexWrap: "wrap",
                      padding: "12px",
                      backgroundColor: "#FFFFFF",
                      borderRadius: "12px",
                      border: "1.5px solid #0C0C0E",
                    }}
                  >
                    {["Planning", "UI Design", "Development", "QA Review"].map(
                      (pill, i) => (
                        <Motion.div
                          key={pill}
                          animate={
                            moving && i === 2
                              ? { scale: [1, 1.05, 1] }
                              : {}
                          }
                          transition={{ repeat: moving ? Infinity : 0, duration: 2 }}
                          style={{
                            padding: "6px 12px",
                            borderRadius: "999px",
                            fontSize: "12px",
                            fontWeight: 700,
                            backgroundColor: i === 2 ? "#F23B13" : "#FAF4EC",
                            color: i === 2 ? "#FAF4EC" : "#0C0C0E",
                            border: "1px solid #0C0C0E",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          {pill}
                        </Motion.div>
                      )
                    )}
                  </div>

                  {/* Simulated Collaborator Floating Cursors */}
                  <div
                    style={{
                      display: "flex",
                      gap: "12px",
                      alignItems: "center",
                      fontSize: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <Motion.div
                      animate={moving ? { x: [0, 8, 0], y: [0, -4, 0] } : { x: 0, y: 0 }}
                      transition={{ repeat: moving ? Infinity : 0, duration: 2.5 }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "4px 10px",
                        borderRadius: "999px",
                        backgroundColor: "#0C0C0E",
                        color: "#FAF4EC",
                        fontWeight: 700,
                      }}
                    >
                      <MousePointer2 size={12} color="#F23B13" />
                      Aisha: &quot;Wireframe layout ready&quot;
                    </Motion.div>

                    <Motion.div
                      animate={moving ? { x: [0, -6, 0], y: [0, 5, 0] } : { x: 0, y: 0 }}
                      transition={{ repeat: moving ? Infinity : 0, duration: 3 }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "4px 10px",
                        borderRadius: "999px",
                        backgroundColor: "#FEECE8",
                        border: "1px solid #F23B13",
                        color: "#D92F0A",
                        fontWeight: 700,
                      }}
                    >
                      <Check size={12} color="#D92F0A" />
                      Sarah: &quot;Approved!&quot;
                    </Motion.div>
                  </div>
                </Motion.div>
              )}

              {activeStageIdx === 1 && (
                <Motion.div
                  key="stage-1"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  style={{
                    backgroundColor: "#0C0C0E",
                    borderRadius: "12px",
                    padding: "16px",
                    color: "#FAF4EC",
                    fontFamily: "var(--font-mono, monospace)",
                    fontSize: "13px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    border: "1.5px solid #F23B13",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                    <span style={{ width: "10px", height: "10px", borderRadius: "999px", backgroundColor: "#F23B13" }} />
                    <span style={{ width: "10px", height: "10px", borderRadius: "999px", backgroundColor: "#F59E0B" }} />
                    <span style={{ width: "10px", height: "10px", borderRadius: "999px", backgroundColor: "#10B981" }} />
                    <span style={{ marginLeft: "8px", color: "#D4D4D8", fontSize: "11px" }}>room-sync.js · Liam editing</span>
                  </div>
                  <div>
                    <span style={{ color: "#F23B13" }}>export function </span>
                    <span style={{ color: "#FAF4EC" }}>syncCanvasWithCode(state) &#123;</span>
                  </div>
                  <div style={{ paddingLeft: "16px" }}>
                    <span style={{ color: "#A1A1AA" }}>// Yjs document syncs bidirectional changes</span>
                    <br />
                    <span style={{ color: "#F23B13" }}>return </span>
                    <span style={{ color: "#FAF4EC" }}>state.broadcast(&#123; channel: &quot;voxa-room&quot;, synced: true &#125;)</span>
                  </div>
                  <div>
                    <span style={{ color: "#FAF4EC" }}>&#125;</span>
                  </div>
                </Motion.div>
              )}

              {activeStageIdx === 2 && (
                <Motion.div
                  key="stage-2"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "16px",
                  }}
                >
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "12px",
                      padding: "10px 20px",
                      borderRadius: "999px",
                      backgroundColor: "#0C0C0E",
                      color: "#FAF4EC",
                      border: "1.5px solid #F23B13",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <AudioLines size={16} color="#F23B13" />
                      <span style={{ fontSize: "12px", fontWeight: 700 }}>P2P Voice Mesh</span>
                    </div>

                    <div style={{ display: "flex", gap: "6px" }}>
                      {["Sarah", "Liam", "David"].map((speaker, sIdx) => (
                        <Motion.span
                          key={speaker}
                          animate={
                            moving && sIdx === 0
                              ? { scale: [1, 1.06, 1] }
                              : {}
                          }
                          transition={{ repeat: moving ? Infinity : 0, duration: 1.5 }}
                          style={{
                            padding: "3px 8px",
                            borderRadius: "999px",
                            fontSize: "11px",
                            fontWeight: 700,
                            backgroundColor: sIdx === 0 ? "#F23B13" : "#16161A",
                            color: "#FAF4EC",
                          }}
                        >
                          {speaker}
                          {sIdx === 0 && " · Live"}
                        </Motion.span>
                      ))}
                    </div>
                  </div>

                  <p style={{ fontSize: "13px", color: "#27272A", margin: 0, textAlign: "center", maxWidth: "400px" }}>
                    Zero external audio services required. Native browser-to-browser WebRTC keeps discussions crisp and private.
                  </p>
                </Motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Stepper Tabs */}
          <div
            style={{
              padding: "16px 20px",
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: "12px",
              borderTop: "1.5px solid #0C0C0E",
              backgroundColor: "#FFFFFF",
            }}
          >
            {STAGES.map((stage, idx) => {
              const isSelected = activeStageIdx === idx;
              const Icon = stage.icon;
              return (
                <button
                  key={stage.id}
                  aria-pressed={isSelected}
                  type="button"
                  onClick={() => handleSelectStage(idx)}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    gap: "4px",
                    padding: "10px 12px",
                    borderRadius: "10px",
                    border: isSelected
                      ? "2px solid #F23B13"
                      : "1px solid #DFD5C7",
                    backgroundColor: isSelected ? "#FEECE8" : "#FAF4EC",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <Icon
                      size={14}
                      color={isSelected ? "#D92F0A" : "#52525B"}
                    />
                    <span
                      style={{
                        fontFamily: "var(--font-poster)",
                        fontSize: "15px",
                        color: isSelected ? "#D92F0A" : "#52525B",
                      }}
                    >
                      {stage.number}
                    </span>
                  </div>
                  <strong
                    style={{
                      fontSize: "12px",
                      color: "#0C0C0E",
                      lineHeight: "1.2",
                    }}
                  >
                    {stage.title}
                  </strong>
                </button>
              );
            })}
          </div>

          {/* Footer Controls */}
          <div
            style={{
              padding: "14px 20px",
              borderTop: "1.5px solid #0C0C0E",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              backgroundColor: "#FAF4EC",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button
                type="button"
                onClick={() => progress >= 100 ? handleRestart() : setIsPlaying(!isPlaying)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 12px",
                  borderRadius: "8px",
                  border: "1.5px solid #0C0C0E",
                  backgroundColor: "#FFFFFF",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#0C0C0E",
                  cursor: "pointer",
                }}
              >
                {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                {isPlaying ? "Pause" : "Play"}
              </button>

              <button
                type="button"
                onClick={handleRestart}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 12px",
                  borderRadius: "8px",
                  border: "1.5px solid #0C0C0E",
                  backgroundColor: "#FFFFFF",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#0C0C0E",
                  cursor: "pointer",
                }}
              >
                <RotateCcw size={13} />
                Restart
              </button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button
                type="button"
                onClick={onClose}
                style={{
                  padding: "7px 14px",
                  borderRadius: "8px",
                  border: "none",
                  backgroundColor: "transparent",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#27272A",
                  cursor: "pointer",
                }}
              >
                Dismiss
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onLaunch) onLaunch();
                  else navigate("/signup");
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "7px 18px",
                  borderRadius: "999px",
                  border: "1.5px solid #0C0C0E",
                  backgroundColor: "#F23B13",
                  color: "#FAF4EC",
                  fontFamily: "var(--font-poster)",
                  fontSize: "15px",
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                  cursor: "pointer",
                }}
              >
                <span>{onLaunch ? "Open a new room" : "Launch Workspace"}</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </Motion.div>
      </dialog>
    </AnimatePresence>
  );
}
