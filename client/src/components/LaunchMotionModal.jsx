import React, { useState, useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import {
  X,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Captions,
  ArrowRight,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { BrutalistMark } from "./Logo";

const TOUR_VIDEO_SRC = "/studio-tour.mp4";
const TOUR_POSTER_SRC = "/studio-tour-poster.jpg";
const TOUR_CAPTIONS_SRC = "/studio-tour.vtt";
const FALLBACK_DURATION_SEC = 56.5;

const CHAPTERS = [
  { id: "dashboard", code: "01", label: "Dashboard", start: 0.0, note: "Start blank, join by code, or launch a template." },
  { id: "whiteboard", code: "02", label: "Whiteboard", start: 7.1, note: "Sketch flows, switch grids, and pin comments (M)." },
  { id: "split", code: "03", label: "Split & Code", start: 16.45, note: "Press Alt+2 for Monaco + Yjs sync and 5 runtimes." },
  { id: "chat-voice", code: "04", label: "Chat & Voice", start: 27.85, note: "Use Room Chat, WebRTC voice (Shift+M), and cursor follow." },
  { id: "commands", code: "05", label: "Ctrl+K", start: 36.35, note: "Jump between views, tools, and Focus mode (Shift+F)." },
  { id: "present", code: "06", label: "Present & Invite", start: 43.5, note: "Walk the board (Shift+P) and share role-scoped invites." },
  { id: "ready", code: "07", label: "Start", start: 51.1, note: "Open a new room and build together." },
];

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function chapterIndexAt(timeSec) {
  let idx = 0;
  for (let i = 0; i < CHAPTERS.length; i += 1) {
    if (timeSec >= CHAPTERS[i].start - 0.05) idx = i;
  }
  return idx;
}

export default function LaunchMotionModal({ isOpen, ...props }) {
  return isOpen ? <StudioTour {...props} /> : null;
}

function StudioTour({ onClose, onLaunch }) {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const dialogRef = useRef(null);
  const videoRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(FALLBACK_DURATION_SEC);
  const [videoStatus, setVideoStatus] = useState("loading"); // loading | ready | error
  const [reloadKey, setReloadKey] = useState(0);

  const activeChapterIdx = chapterIndexAt(currentTime);
  const activeChapter = CHAPTERS[activeChapterIdx];

  useEffect(() => {
    const modal = dialogRef.current;
    if (!modal) return undefined;
    if (!modal.open) modal.showModal();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      if (modal.open) modal.close();
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Sync captions track visibility whenever toggled or video loads
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !video.textTracks || video.textTracks.length === 0) return;
    for (let i = 0; i < video.textTracks.length; i += 1) {
      video.textTracks[i].mode = captionsOn ? "showing" : "hidden";
    }
  }, [captionsOn, videoStatus]);

  // Attempt playback when modal opens (unless user prefers reduced motion)
  useEffect(() => {
    const video = videoRef.current;
    if (!video || reduced) return;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        setIsPlaying(false);
      });
    }
  }, [reduced, reloadKey]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video || videoStatus === "error") return;
    if (video.paused || video.ended) {
      if (video.ended) video.currentTime = 0;
      const p = video.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => setIsPlaying(false));
      }
    } else {
      video.pause();
    }
  };

  const handleRestart = () => {
    const video = videoRef.current;
    if (!video || videoStatus === "error") return;
    video.currentTime = 0;
    setCurrentTime(0);
    const p = video.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => setIsPlaying(false));
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const next = !isMuted;
    video.muted = next;
    setIsMuted(next);
  };

  const handleSeek = (nextSec) => {
    const video = videoRef.current;
    if (!video || videoStatus === "error") return;
    const clamped = Math.max(0, Math.min(duration || FALLBACK_DURATION_SEC, nextSec));
    video.currentTime = clamped;
    setCurrentTime(clamped);
  };

  const handleSelectChapter = (chapter) => {
    const video = videoRef.current;
    if (!video || videoStatus === "error") return;
    video.currentTime = chapter.start;
    setCurrentTime(chapter.start);
    if (video.paused && !reduced) {
      const p = video.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {});
      }
    }
  };

  const handleKeyDown = (event) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) {
      return;
    }
    if (event.key === " " || event.key === "k" || event.key === "K") {
      event.preventDefault();
      togglePlay();
    } else if (event.key === "m" || event.key === "M") {
      event.preventDefault();
      toggleMute();
    } else if (event.key === "c" || event.key === "C") {
      event.preventDefault();
      setCaptionsOn((prev) => !prev);
    }
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <dialog
      ref={dialogRef}
      className="studio-tour"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      onKeyDown={handleKeyDown}
      aria-modal="true"
      aria-labelledby="studio-tour-title"
      data-lenis-prevent
    >
      <div className="studio-tour-card" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="studio-tour-head">
          <div className="studio-tour-brand">
            <BrutalistMark color="#F23B13" size={28} />
            <h2 id="studio-tour-title">VOXA STUDIO TOUR</h2>
            <span className="studio-tour-meta">Narrated walkthrough · {formatTime(duration)}</span>
          </div>
          <button
            type="button"
            className="studio-tour-close"
            onClick={onClose}
            aria-label="Close studio tour"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Video Stage */}
        <div className="studio-tour-stage">
          {videoStatus === "error" ? (
            <div className="studio-tour-fallback" role="alert">
              <AlertCircle size={28} aria-hidden="true" />
              <h3>The tour video could not load.</h3>
              <p>
                Check your connection or retry playback. Meanwhile, here is what each room includes:
              </p>
              <ul className="studio-tour-fallback-list">
                {CHAPTERS.slice(0, 6).map((ch) => (
                  <li key={ch.id}>
                    <strong>{ch.label}:</strong> {ch.note}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="studio-tour-retry"
                onClick={() => {
                  setVideoStatus("loading");
                  setReloadKey((k) => k + 1);
                }}
              >
                <RotateCcw size={15} aria-hidden="true" /> Retry video
              </button>
            </div>
          ) : (
            <div className="studio-tour-video-wrap">
              <video
                key={reloadKey}
                ref={videoRef}
                className="studio-tour-video"
                src={TOUR_VIDEO_SRC}
                poster={TOUR_POSTER_SRC}
                width={1920}
                height={1080}
                playsInline
                preload="metadata"
                onClick={togglePlay}
                onLoadedMetadata={(e) => {
                  const vid = e.currentTarget;
                  if (Number.isFinite(vid.duration) && vid.duration > 0) {
                    setDuration(vid.duration);
                  }
                  if (vid.textTracks && vid.textTracks.length > 0) {
                    vid.textTracks[0].mode = captionsOn ? "showing" : "hidden";
                  }
                }}
                onCanPlay={() => setVideoStatus("ready")}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => setIsPlaying(false)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onError={() => {
                  setIsPlaying(false);
                  setVideoStatus("error");
                }}
              >
                <track
                  kind="captions"
                  src={TOUR_CAPTIONS_SRC}
                  srcLang="en"
                  label="English"
                  default
                />
              </video>

              {videoStatus === "loading" && (
                <div className="studio-tour-loading" role="status" aria-live="polite">
                  <Loader2 size={22} className="desk-spin" aria-hidden="true" />
                  <span>Loading studio tour…</span>
                </div>
              )}

              {videoStatus === "ready" && !isPlaying && (
                <button
                  type="button"
                  className="studio-tour-center-play"
                  onClick={togglePlay}
                  aria-label={currentTime >= duration - 0.2 ? "Replay studio tour" : "Play studio tour"}
                >
                  <Play size={28} fill="currentColor" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Scrubber & Active Chapter Caption */}
          <div className="studio-tour-scrubber">
            <label htmlFor="studio-tour-seek" className="sr-only">
              Seek studio tour timeline
            </label>
            <input
              id="studio-tour-seek"
              type="range"
              min={0}
              max={duration || FALLBACK_DURATION_SEC}
              step={0.1}
              value={Math.min(currentTime, duration || FALLBACK_DURATION_SEC)}
              onChange={(e) => handleSeek(Number(e.target.value))}
              disabled={videoStatus === "error"}
              style={{ "--progress": `${progressPct}%` }}
            />
            <div className="studio-tour-caption-bar">
              <span className="studio-tour-now">
                <strong>{activeChapter.code} {activeChapter.label}:</strong> {activeChapter.note}
              </span>
              <span className="studio-tour-clock" aria-live="off">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>
          </div>
        </div>

        {/* Chapter Jump Strip */}
        <div className="studio-tour-chapters" role="group" aria-label="Tour chapters">
          {CHAPTERS.map((chapter, idx) => {
            const isSelected = activeChapterIdx === idx;
            return (
              <button
                key={chapter.id}
                type="button"
                className="studio-tour-chapter"
                aria-pressed={isSelected}
                disabled={videoStatus === "error"}
                onClick={() => handleSelectChapter(chapter)}
              >
                <span className="studio-tour-chapter-num">{chapter.code}</span>
                <span className="studio-tour-chapter-label">{chapter.label}</span>
              </button>
            );
          })}
        </div>

        {/* Footer Controls */}
        <div className="studio-tour-foot">
          <div className="studio-tour-controls">
            <button
              type="button"
              className="studio-tour-btn"
              onClick={togglePlay}
              disabled={videoStatus === "error"}
            >
              {isPlaying ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
              <span>{isPlaying ? "Pause" : currentTime >= duration - 0.2 ? "Replay" : "Play"}</span>
            </button>

            <button
              type="button"
              className="studio-tour-btn"
              onClick={handleRestart}
              disabled={videoStatus === "error"}
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Restart</span>
            </button>

            <button
              type="button"
              className="studio-tour-btn"
              onClick={toggleMute}
              aria-pressed={isMuted}
              aria-label={isMuted ? "Unmute narration" : "Mute narration"}
              disabled={videoStatus === "error"}
            >
              {isMuted ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
              <span>{isMuted ? "Muted" : "Sound"}</span>
            </button>

            <button
              type="button"
              className="studio-tour-btn"
              onClick={() => setCaptionsOn((prev) => !prev)}
              aria-pressed={captionsOn}
              disabled={videoStatus === "error"}
            >
              <Captions size={15} aria-hidden="true" />
              <span>{captionsOn ? "Captions on" : "Captions off"}</span>
            </button>
          </div>

          <div className="studio-tour-actions">
            <button type="button" className="studio-tour-dismiss" onClick={onClose}>
              Dismiss
            </button>
            <button
              type="button"
              className="studio-tour-launch"
              onClick={() => {
                onClose();
                if (onLaunch) onLaunch();
                else navigate("/signup");
              }}
            >
              <span>{onLaunch ? "Open a new room" : "Launch Workspace"}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
