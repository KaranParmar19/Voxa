import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle, ArrowUpRight, ChevronDown, Code2, LayoutGrid, Loader2, LogOut,
  Network, Play, Plus, Settings, Sparkles,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { createRoom, joinRoom } from "../services/api";
import { useToast } from "../components/Toast";
import LaunchMotionModal from "../components/LaunchMotionModal";
import Logo from "../components/Logo";
import RecentRooms from "../components/RecentRooms";
import pilot from "../assets/studio/pilot.webp";
import runner from "../assets/studio/runner.webp";
import "./dashboard.css";

const ROOM_PRESETS = [
  {
    id: "architecture",
    title: "System Architecture",
    roomName: "System Architecture",
    tag: "BOARD + CODE",
    subtitle: "Service topologies, data flows & API specs.",
    Icon: Network,
  },
  {
    id: "wireframe",
    title: "Sprint Wireframe",
    roomName: "Sprint Wireframe",
    tag: "CANVAS",
    subtitle: "Screen flows, UI boxes & rapid feedback.",
    Icon: LayoutGrid,
  },
  {
    id: "pair-coding",
    title: "Pair Coding",
    roomName: "Pair Coding",
    tag: "CRDT LIVE",
    subtitle: "Shared Monaco buffer with live peer voice.",
    Icon: Code2,
  },
  {
    id: "blank",
    title: "Blank Studio",
    roomName: undefined,
    tag: "CLEAN SLATE",
    subtitle: "Pure white canvas with zero clutter.",
    Icon: Sparkles,
  },
];

function Account({ user, logout }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const name = user.name || user.email || "Team member";

  useEffect(() => {
    if (!open) return;
    const dismiss = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("mousedown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div className="desk-account" ref={root}>
      <button type="button" ref={trigger} onClick={() => setOpen(!open)}
        aria-expanded={open} aria-controls={open ? "desk-profile" : undefined}
        aria-label={`Account for ${name}`}>
        <span className="desk-avatar">
          {user.avatar ? <img src={user.avatar} alt="" /> : name[0].toUpperCase()}
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className="desk-profile" id="desk-profile">
          <strong>{user.name || "Team member"}</strong>
          <span>{user.email}</span>
          <Link to="/settings"><Settings size={17} aria-hidden="true" /> Preferences</Link>
          <button type="button" onClick={logout}><LogOut size={17} aria-hidden="true" /> Sign out</button>
        </div>
      )}
    </div>
  );
}

function Greeting({ name }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const hour = now.getHours();
  const period = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  const date = now.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const time = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return (
    <div className="desk-greeting">
      <h1>Good {period}, <em>{name?.trim().split(/\s+/)[0] || "there"}.</em></h1>
      <div className="desk-greeting-meta">
        <div className="desk-shortcuts-hint" aria-label="Dashboard keyboard shortcuts">
          <span><kbd>N</kbd> New room</span>
          <span><kbd>/</kbd> Search rooms</span>
        </div>
        <time dateTime={now.toISOString()}>{date} <span>·</span> {time}</time>
      </div>
    </div>
  );
}

function inviteCode(value) {
  const invite = value.trim().match(/^(?:https?:\/\/[^/]+)?(\/join\/[a-z0-9]{6}\?invite=[\w-]+)$/i);
  if (invite) return invite[1];
  // Accept a copied room URL without following it or sending its query string.
  const match = value.trim().match(/^(?:https?:\/\/[^/]+)?\/room\/([a-z0-9]{6})\/?(?:[?#].*)?$/i);
  return (match?.[1] || value.trim().replace(/^#/, "")).toUpperCase();
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [roomName, setRoomName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(null);
  const [showTour, setShowTour] = useState(false);
  const roomNameRef = useRef(null);
  const searchInputRef = useRef(null);
  const busy = pending !== null;

  useEffect(() => {
    function handleKeydown(event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (showTour || document.querySelector("dialog[open]")) return;
      const target = event.target;
      const isEditing =
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isEditing) return;

      if (event.key === "/") {
        if (searchInputRef.current) {
          event.preventDefault();
          searchInputRef.current.focus();
          searchInputRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      } else if (event.key === "n" || event.key === "N") {
        if (roomNameRef.current) {
          event.preventDefault();
          roomNameRef.current.focus();
          roomNameRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }
    }
    document.addEventListener("keydown", handleKeydown);
    return () => document.removeEventListener("keydown", handleKeydown);
  }, [showTour]);

  async function openRoom(action, preset = null) {
    if (busy || (action === "join" && !roomCode)) return;
    if (action === "join" && roomCode.startsWith("/join/")) {
      navigate(roomCode);
      return;
    }
    setPending(preset ? `preset-${preset.id}` : action);
    setError("");
    try {
      if (preset) {
        try {
          sessionStorage.setItem("voxa-room-template", preset.id);
        } catch {
          /* Ignore storage errors */
        }
      }
      const requestedName = preset ? preset.roomName : roomName.trim() || undefined;
      const room = action === "join"
        ? await joinRoom(roomCode)
        : await createRoom(requestedName);
      if (preset) {
        toast.info(`Launching ${preset.title}...`);
      }
      navigate(`/room/${room.roomId}`);
    } catch (err) {
      if (action === "join") setError(err.response?.data?.message || "Failed to join room");
      else toast.error(err.response?.data?.message || "Failed to create room");
      setPending(null);
    }
  }

  return (
    <div className="voxa-desk">
      <header className="desk-top">
        <div className="desk-width">
          <Link to="/dashboard" aria-label="Voxa dashboard"><Logo /></Link>
          <span className="desk-ready">Studio ready</span>
          <button className="desk-tour" type="button" onClick={() => setShowTour(true)}>
            <Play size={14} fill="currentColor" aria-hidden="true" /> Studio tour
          </button>
          <Link className="desk-settings" to="/settings" aria-label="Settings">
            <Settings size={21} aria-hidden="true" />
          </Link>
          <Account user={user || {}} logout={logout} />
        </div>
      </header>

      <main className="desk-width">
        <Greeting name={user?.name} />
        <div className="desk-actions">
          <form className="desk-action desk-start" onSubmit={(e) => {
            e.preventDefault();
            openRoom("create");
          }}>
            <img src={runner} alt="" draggable={false} />
            <h2>Start a <br />new room.</h2>
            <p>Spin up a blank whiteboard.</p>
            <div className="desk-entry">
              <input ref={roomNameRef} aria-label="Room name (optional)" placeholder="Room name (optional)"
                maxLength={100} value={roomName} onChange={(e) => setRoomName(e.target.value)} />
              <button type="submit" disabled={busy}>
                {pending === "create" ? <Loader2 className="desk-spin" /> : <Plus size={18} />}
                Open room
              </button>
            </div>
          </form>
          <form className="desk-action desk-join" onSubmit={(e) => {
            e.preventDefault();
            openRoom("join");
          }}>
            <img src={pilot} alt="" draggable={false} />
            <h2>Step into a <br />team room.</h2>
            <p>Use a teammate’s invite.</p>
            <div className="desk-entry">
              <input aria-label="Room invite code or link" placeholder="Enter code or link"
                spellCheck={false} autoComplete="off" value={roomCode}
                aria-invalid={!!error} aria-describedby={error ? "join-error" : undefined}
                onChange={(e) => {
                  setRoomCode(inviteCode(e.target.value));
                  setError("");
                }} />
              <button type="submit" disabled={!roomCode || busy}>
                Join room
                {pending === "join" ? <Loader2 className="desk-spin" /> : <ArrowUpRight size={18} />}
              </button>
            </div>
            {error && <div id="join-error" role="alert"><AlertCircle size={17} /> {error}</div>}
          </form>
        </div>

        <section className="desk-presets" aria-labelledby="presets-heading">
          <div className="desk-presets-head">
            <h2 id="presets-heading">Quick-start templates</h2>
            <span>Pick a preset to launch straight into a live room</span>
          </div>
          <div className="desk-presets-grid">
            {ROOM_PRESETS.map((preset) => {
              const Icon = preset.Icon;
              const isLaunching = pending === `preset-${preset.id}`;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className="desk-preset-card"
                  disabled={busy}
                  onClick={() => openRoom("create", preset)}
                >
                  <div className="desk-preset-top">
                    <span className="desk-preset-icon" aria-hidden="true">
                      {isLaunching ? <Loader2 size={17} className="desk-spin" /> : <Icon size={17} />}
                    </span>
                    <span className="desk-preset-tag">{preset.tag}</span>
                    <ArrowUpRight size={16} className="desk-preset-arrow" aria-hidden="true" />
                  </div>
                  <strong>{preset.title}</strong>
                  <span>{preset.subtitle}</span>
                </button>
              );
            })}
          </div>
        </section>

        <RecentRooms
          user={user}
          onCreate={() => openRoom("create")}
          busy={busy}
          searchInputRef={searchInputRef}
        />
      </main>

      <footer className="desk-width desk-end">
        <span>© 2026 Voxa</span>
        <Link to="/docs">Docs</Link>
        <Link to="/changelog">Changelog</Link>
        <Link to="/settings">Settings</Link>
        <Link to="/privacy">Privacy</Link>
      </footer>
      <LaunchMotionModal isOpen={showTour} onClose={() => setShowTour(false)}
        onLaunch={() => openRoom("create")} />
    </div>
  );
}
