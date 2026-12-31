import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle, ArrowUpRight, ChevronDown, Loader2, LogOut,
  Play, Plus, Settings,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSmoothScroll } from "../context/SmoothScrollContext";
import { createRoom, joinRoom } from "../services/api";
import { useToast } from "../components/Toast";
import LaunchMotionModal from "../components/LaunchMotionModal";
import Logo from "../components/Logo";
import RecentRooms from "../components/RecentRooms";
import UserAvatar from "../components/UserAvatar";
import VoxaBuddy from "../components/VoxaBuddy";
import "./dashboard.css";

function RoomSketch({ name }) {
  return (
    <div className="room-sketch">
      <svg viewBox="0 0 240 150" aria-hidden="true" fill="none" stroke="#0c0c0e" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
        <g transform="rotate(-6 120 75)">
          <rect x="32" y="22" width="172" height="119" rx="5" fill="#0c0c0e"/>
          <rect x="29" y="18" width="172" height="119" rx="5" fill="#ffe600"/>
          <rect x="26" y="13" width="172" height="119" rx="5" fill="#fffdf8"/>
          <path d="M27 55H197" strokeWidth="1.5" strokeDasharray="4 4"/>
          {[49, 74, 99, 124, 149, 174].map(x => <g key={x}>
            <circle cx={x} cy="20" r="3" fill="#101014"/>
            <path d={`M${x} 20v-9q0-9 6-6q3 1 3 7`} strokeWidth="3.5"/>
          </g>)}
          <path className="sketch-line" pathLength="1" d="M39 103q-9-14 9-21c25-10 21 18 5 10S65 66 83 72"/>
          <path d="M73 64l11 8-12 5M148 79q10 0 10-13 1 13 11 13-10 0-11 12-1-12-10-12" fill="#ffe600"/>
        </g>
        <path d="M15 55l-9-4m12-4-9-12m17 8-1-10"/>
        <g className="sketch-pencil">
          <g transform="translate(159 119) rotate(-48)">
            <path d="M0 0l23-12h85q7 0 7 7V5q0 7-7 7H23Z" fill="#ffe600"/>
            <path d="M0 0l23-12 4 6-4 6 4 6-4 6Z" fill="#fcd7a2"/>
            <path d="M0 0l9-5V5Z" fill="#101014"/>
            <path d="M27-6h60M27 6h60"/>
            <path d="M86-12h12v24H86Z" fill="#fff"/>
            <path d="M98-12h10q7 0 7 7V5q0 7-7 7H98Z" fill="#ff8066"/>
          </g>
        </g>
      </svg>
      <span aria-hidden="true" dir="auto">{name.trim() || "Your sketchbook"}</span>
    </div>
  );
}

function TemplatePrint({ type }) {
  return (
    <svg viewBox="0 0 92 52" fill="none" stroke="#131315" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
      {type === "architecture" && <>
        <path d="M23 26H42V11H66M42 26V41H66M61 7L66 11L61 15M61 37L66 41L61 45" />
        <rect x="3" y="16" width="24" height="20" rx="5" fill="#ffe600"/>
        <rect x="68" y="3" width="20" height="16" rx="4" fill="#fff"/>
        <rect x="68" y="33" width="20" height="16" rx="4" fill="#f23b13"/>
      </>}
      {type === "wireframe" && <>
        <rect x="4" y="6" width="56" height="40" rx="5" fill="#fff"/>
        <path d="M5 16H59M11 11H13M18 11H20M25 11H27M12 24H36M12 30H26"/>
        <rect x="44" y="22" width="42" height="26" rx="4" fill="#ffe600"/>
        <path d="M52 30H77M52 36H65"/>
      </>}
      {type === "pair-coding" && <>
        <rect x="4" y="4" width="84" height="44" rx="6" fill="#131315"/>
        <path d="M22 17L12 26L22 35M70 17L80 26L70 35" stroke="#fff"/>
        <path d="M32 18H56M32 26H45M32 34H52" stroke="#ffe600"/>
        <path d="M50 22V30" stroke="#ff6843"/>
      </>}
      {type === "blank" && <>
        <path d="M10 14V5H19M72 5H81V14M81 38V47H72M19 47H10V38"/>
        <path d="M35 10L63 29L50 30L45 42Z" fill="#f23b13"/>
      </>}
    </svg>
  );
}

const ROOM_PRESETS = [
  {
    id: "architecture",
    title: "System Architecture",
    roomName: "System Architecture",
    subtitle: "Map a request from browser to database.",
  },
  {
    id: "wireframe",
    title: "Sprint Wireframe",
    roomName: "Sprint Wireframe",
    subtitle: "Plan a sprint around three editable screens.",
  },
  {
    id: "pair-coding",
    title: "Pair Coding",
    roomName: "Pair Coding",
    subtitle: "Solve a C++ exercise with a partner.",
  },
  {
    id: "blank",
    title: "Blank Studio",
    roomName: undefined,
    subtitle: "Start with an empty whiteboard.",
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
          <UserAvatar avatar={user.avatar} name={user.name} email={user.email} />
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className="desk-profile" id="desk-profile">
          <strong>{user.name || "Team member"}</strong>
          <span>{user.email}</span>
          {user.googleLinked && (
            <span className="desk-auth-method">Signed in with Google</span>
          )}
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
  const firstName = name?.trim().split(/\s+/)[0];
  const date = now.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const time = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return (
    <div className="desk-greeting">
      <h1><em>{firstName ? firstName + "’s" : "Your"}</em> Studio<span>.</span></h1>
      <a className="desk-recent-shortcut" href="#room-library" aria-label="Jump to recent rooms">
        Recent <span aria-hidden="true">↓</span>
      </a>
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
  const { scrollTo } = useSmoothScroll();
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
          searchInputRef.current.focus({ preventScroll: true });
          scrollTo(searchInputRef.current, {
            offset: -Math.round((window.innerHeight || 800) * 0.35),
          });
        }
      } else if (event.key === "n" || event.key === "N") {
        if (roomNameRef.current) {
          event.preventDefault();
          roomNameRef.current.focus({ preventScroll: true });
          scrollTo(roomNameRef.current, {
            offset: -Math.round((window.innerHeight || 800) * 0.35),
          });
        }
      }
    }
    document.addEventListener("keydown", handleKeydown);
    return () => document.removeEventListener("keydown", handleKeydown);
  }, [showTour, scrollTo]);

  async function openRoom(action, preset = null) {
    if (busy || (action === "join" && !roomCode)) return;
    if (action === "join" && roomCode.startsWith("/join/")) {
      navigate(roomCode);
      return;
    }
    setPending(preset ? `preset-${preset.id}` : action);
    setError("");
    try {
      const requestedName = preset ? preset.roomName : roomName.trim() || undefined;
      const room = action === "join"
        ? await joinRoom(roomCode)
        : preset ? await createRoom(requestedName, preset.id) : await createRoom(requestedName);
      if (preset && room.templateId !== preset.id) {
        setPending(null);
        toast.error("Room saved, but the template was unavailable. Check Recent rooms before trying again.");
        return;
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
          <span className="desk-ready">Workspace</span>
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
            <div className="sketch-intro">
              <div>
                <h2>New room.</h2>
                <p>Start with a blank whiteboard.</p>
              </div>
              <RoomSketch name={roomName} />
            </div>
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
            <VoxaBuddy variant="pilot" className="desk-mascot" loading="eager" />
            <h2>Join a room.</h2>
            <p>Enter an invite code or paste a link.</p>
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

        <div className="desk-shelf">
          <section className="desk-presets" aria-labelledby="presets-heading">
            <div className="desk-presets-head">
              <h2 id="presets-heading">Quick-start templates</h2>

            </div>
            <div className="desk-presets-grid">
              {ROOM_PRESETS.map((preset) => {
                const isLaunching = pending === `preset-${preset.id}`;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className="desk-preset-card"
                    data-template={preset.id}
                    aria-busy={isLaunching}
                    disabled={busy}
                    onClick={() => openRoom("create", preset)}
                  >
                    <div className="desk-preset-top">
                      <span className="desk-preset-icon" aria-hidden="true">
                        {isLaunching ? <Loader2 size={17} className="desk-spin" /> : <TemplatePrint type={preset.id} />}
                      </span>
                    </div>
                    <strong>{preset.title}</strong>
                    <ArrowUpRight size={16} className="desk-preset-arrow" aria-hidden="true" />
                    <span className="desk-preset-detail">{isLaunching ? "Preparing room…" : preset.subtitle}</span>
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
        </div>
      </main>

      <footer className="desk-width desk-end">
        <span>© 2026 Voxa</span>
        <Link to="/docs">Docs</Link>
        <Link to="/changelog">Changelog</Link>
        <Link to="/settings">Settings</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
      </footer>
      <LaunchMotionModal isOpen={showTour} onClose={() => setShowTour(false)}
        onLaunch={() => openRoom("create")} />
    </div>
  );
}
