import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import {
  createRoom,
  joinRoom,
  getMyRooms,
  deleteRoomApi,
  deleteAllRoomsApi,
} from "../services/api";
import { useToast } from "../components/Toast";
import {
  Plus,
  LogIn,
  LogOut,
  ArrowRight,
  ArrowUpRight,
  Trash2,
  ChevronDown,
  Copy,
  Check,
  AudioLines,
  Pencil,
  Code2,
  MessageCircle,
  Loader2,
  Play,
  AlertCircle,
  RefreshCw,
  FolderOpen,
} from "lucide-react";
import LaunchMotionModal from "../components/LaunchMotionModal";
import Logo, { BrutalistMark } from "../components/Logo";

const avatarThemes = [
  { bg: "#F23B13", color: "#FAF4EC" },
  { bg: "#0C0C0E", color: "#FAF4EC" },
  { bg: "#F2EAE0", color: "#0C0C0E" },
  { bg: "#FEECE8", color: "#D92F0A" },
];

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [roomCode, setRoomCode] = useState("");
  const [error, setError] = useState("");
  const [currentTime, setCurrentTime] = useState(new Date());
  const [recentRooms, setRecentRooms] = useState([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [roomsError, setRoomsError] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [copiedRoomId, setCopiedRoomId] = useState(null);
  const dropdownRef = useRef(null);

  const [isCreating, setIsCreating] = useState(false);
  const [isJoiningSession, setIsJoiningSession] = useState(false);
  const [showMotionTour, setShowMotionTour] = useState(false);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!showDropdown) return;
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setShowDropdown(false);
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [showDropdown]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const fetchRooms = useCallback(async () => {
    try {
      setRoomsLoading(true);
      setRoomsError("");
      const data = await getMyRooms();
      setRecentRooms(Array.isArray(data) ? data : []);
    } catch (err) {
      setRoomsError(
        err?.response?.data?.message || "Unable to load your saved rooms."
      );
    } finally {
      setRoomsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const greeting = (() => {
    const h = currentTime.getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  })();

  const timeString = currentTime.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  const dateString = currentTime.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const firstName = user?.name?.split(" ")[0] || "there";

  const handleCreateRoom = async () => {
    if (isCreating || isJoiningSession) return;
    try {
      setIsCreating(true);
      setError("");
      const room = await createRoom();
      navigate(`/room/${room.roomId}`);
    } catch {
      setIsCreating(false);
      toast.error("Failed to create room");
    }
  };

  const handleJoinRoom = async (e) => {
    e.preventDefault();
    if (!roomCode.trim() || isCreating || isJoiningSession) return;
    try {
      setIsJoiningSession(true);
      setError("");
      const room = await joinRoom(roomCode.trim());
      navigate(`/room/${room.roomId}`);
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to join room";
      setError(msg);
      toast.error(msg);
      setIsJoiningSession(false);
    }
  };

  const handleDeleteRoom = async (e, roomId) => {
    e.stopPropagation();
    try {
      await deleteRoomApi(roomId);
      setRecentRooms((prev) => prev.filter((r) => r.roomId !== roomId));
      toast.success("Room removed");
    } catch {
      toast.error("Failed to remove room");
    }
  };

  const handleDeleteAll = async () => {
    try {
      await deleteAllRoomsApi();
      setRecentRooms([]);
      toast.success("All rooms cleared");
    } catch {
      toast.error("Failed to clear rooms");
    }
  };

  const handleCopyCode = (e, roomId) => {
    e.stopPropagation();
    navigator.clipboard
      .writeText(roomId)
      .then(() => {
        setCopiedRoomId(roomId);
        toast.success(`Copied room code ${roomId}`);
        setTimeout(() => setCopiedRoomId(null), 1800);
      })
      .catch(() => {});
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#FAF4EC",
        color: "#0C0C0E",
        fontFamily: "var(--font-sans)",
      }}
    >
      {/* ═══════════════ OBSIDIAN POSTER STUDIO HEADER ═══════════════ */}
      <header
        role="banner"
        style={{
          backgroundColor: "#0C0C0E",
          color: "#FAF4EC",
          borderBottom: "3px solid #F23B13",
        }}
      >
        <div
          style={{
            width: "min(100% - 36px, 1280px)",
            marginInline: "auto",
            minHeight: "76px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
          }}
        >
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
            }}
            aria-label="Voxa Dashboard"
          >
            <Logo variant="light" />
          </button>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
              justifyContent: "flex-end",
            }}
          >
            <span
              className="hidden md:inline-flex"
              style={{
                alignItems: "center",
                gap: "8px",
                padding: "6px 12px",
                borderRadius: "999px",
                backgroundColor: "#16161A",
                border: "1px solid rgba(250, 244, 236, 0.16)",
                color: "#FAF4EC",
                fontFamily: "var(--font-mono)",
                fontSize: "11.5px",
                fontWeight: 600,
              }}
            >
              <span
                style={{
                  width: "7px",
                  height: "7px",
                  borderRadius: "50%",
                  backgroundColor: "#10B981",
                }}
              />
              <span>
                {dateString} · {timeString}
              </span>
            </span>

            <button
              type="button"
              onClick={() => setShowMotionTour(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                minHeight: "38px",
                padding: "0 14px",
                borderRadius: "999px",
                backgroundColor: "#FAF4EC",
                border: "1.5px solid #F23B13",
                color: "#0C0C0E",
                fontSize: "12.5px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Play size={11} aria-hidden="true" fill="#F23B13" color="#F23B13" />
              <span>Watch 12s tour</span>
            </button>

            {/* User Profile Menu */}
            <div ref={dropdownRef} style={{ position: "relative" }}>
              <button
                type="button"
                aria-expanded={showDropdown}
                aria-haspopup="menu"
                onClick={() => setShowDropdown((v) => !v)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  minHeight: "38px",
                  padding: "4px 12px 4px 5px",
                  borderRadius: "999px",
                  border: "1px solid rgba(250, 244, 236, 0.24)",
                  backgroundColor: "#16161A",
                  color: "#FAF4EC",
                  cursor: "pointer",
                  fontSize: "13px",
                  fontWeight: 700,
                }}
              >
                {user?.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user?.name || "User"}
                    style={{
                      width: "28px",
                      height: "28px",
                      borderRadius: "50%",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <span
                    style={{
                      width: "28px",
                      height: "28px",
                      borderRadius: "50%",
                      backgroundColor: "#F23B13",
                      color: "#FAF4EC",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "12px",
                      fontWeight: 700,
                    }}
                  >
                    {(user?.name || user?.email || "U")[0].toUpperCase()}
                  </span>
                )}
                <span className="hidden sm:inline">
                  {user?.name || "Team Member"}
                </span>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  style={{
                    color: "#F23B13",
                    transform: showDropdown ? "rotate(180deg)" : "rotate(0deg)",
                    transition: "transform 180ms ease",
                  }}
                />
              </button>

              {showDropdown && (
                <div
                  role="menu"
                  aria-label="User profile menu"
                  style={{
                    position: "absolute",
                    top: "calc(100% + 8px)",
                    right: 0,
                    width: "228px",
                    padding: "8px",
                    borderRadius: "12px",
                    border: "2px solid #0C0C0E",
                    backgroundColor: "#FFFFFF",
                    boxShadow: "6px 6px 0 #0C0C0E",
                    zIndex: 50,
                  }}
                >
                  <div
                    style={{
                      padding: "10px 12px",
                      marginBottom: "6px",
                      borderBottom: "1px solid #DFD5C7",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "13px",
                        fontWeight: 700,
                        color: "#0C0C0E",
                      }}
                    >
                      {user?.name || "Team Member"}
                    </div>
                    <div
                      style={{
                        fontSize: "12px",
                        color: "#52525B",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {user?.email}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={logout}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: "9px",
                      padding: "9px 12px",
                      borderRadius: "6px",
                      border: "none",
                      background: "transparent",
                      color: "#D92F0A",
                      fontSize: "13px",
                      fontWeight: 700,
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <LogOut size={15} aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ═══════════════ MAIN WORKSPACE BODY ═══════════════ */}
      <main
        style={{
          width: "min(100% - 36px, 1280px)",
          marginInline: "auto",
          paddingBlock: "36px 84px",
          flex: 1,
        }}
      >
        {/* ── Vermilion Poster Greeting Plate ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          style={{
            backgroundColor: "#F23B13",
            color: "#FAF4EC",
            borderRadius: "24px",
            border: "2px solid #0C0C0E",
            boxShadow: "6px 6px 0 #0C0C0E",
            padding: "28px 34px",
            marginBottom: "32px",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "12px",
            }}
          >
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: "#FAF4EC",
              }}
            >
              VOXA STUDIO // WORKSPACE LOBBY
            </span>
            <BrutalistMark color="#FAF4EC" size={38} />
          </div>

          <h1
            style={{
              margin: 0,
              fontFamily: "var(--font-poster)",
              fontSize: "clamp(38px, 6vw, 72px)",
              fontWeight: 400,
              lineHeight: 0.92,
              letterSpacing: "0.01em",
              textTransform: "uppercase",
              color: "#FAF4EC",
            }}
          >
            {greeting}, {firstName}.
          </h1>
          <p
            style={{
              margin: "12px 0 0",
              maxWidth: "560px",
              color: "#FAF4EC",
              fontSize: "14.5px",
              fontWeight: 600,
              lineHeight: 1.5,
            }}
          >
            Open a fresh room for your next whiteboard and code session, or pick
            up inside a saved workspace below.
          </p>
        </motion.div>

        {/* ── Error Banner ── */}
        {error && (
          <div
            role="alert"
            aria-live="polite"
            style={{
              marginBottom: "24px",
              padding: "12px 16px",
              borderRadius: "10px",
              backgroundColor: "#FEF2F2",
              border: "2px solid #DC2626",
              color: "#991B1B",
              fontSize: "13px",
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <AlertCircle size={16} aria-hidden="true" style={{ color: "#DC2626" }} />
            <span>{error}</span>
          </div>
        )}

        {/* ── Primary Studio Action Plates (Create & Join) ── */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
            gap: "24px",
            marginBottom: "56px",
          }}
        >
          {/* CARD 1: Start a New Room (Obsidian Poster Plate with Vermilion Spine) */}
          <motion.button
            type="button"
            onClick={handleCreateRoom}
            disabled={isCreating || isJoiningSession}
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.99 }}
            transition={{ duration: 0.18 }}
            style={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              width: "100%",
              minHeight: "260px",
              padding: "28px",
              borderRadius: "22px",
              border: "2px solid #0C0C0E",
              backgroundColor: "#0C0C0E",
              color: "#FAF4EC",
              boxShadow: "6px 6px 0 #F23B13",
              cursor: isCreating ? "wait" : "pointer",
              textAlign: "left",
            }}
          >
            <div style={{ width: "100%" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: "18px",
                }}
              >
                <span
                  style={{
                    display: "inline-flex",
                    width: "44px",
                    height: "44px",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: "10px",
                    backgroundColor: "#F23B13",
                    color: "#FAF4EC",
                  }}
                >
                  {isCreating ? (
                    <Loader2 size={20} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Plus size={22} aria-hidden="true" />
                  )}
                </span>
                <span
                  style={{
                    padding: "4px 10px",
                    borderRadius: "6px",
                    backgroundColor: "#16161A",
                    border: "1px solid #F23B13",
                    color: "#F23B13",
                    fontFamily: "var(--font-mono)",
                    fontSize: "10.5px",
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                  }}
                >
                  01 / NEW SESSION
                </span>
              </div>

              <h2
                style={{
                  margin: "0 0 8px",
                  fontFamily: "var(--font-poster)",
                  fontSize: "34px",
                  fontWeight: 400,
                  letterSpacing: "0.01em",
                  textTransform: "uppercase",
                  color: "#FAF4EC",
                }}
              >
                Start a new room
              </h2>
              <p
                style={{
                  margin: 0,
                  maxWidth: "380px",
                  color: "#D4D4D8",
                  fontSize: "13.5px",
                  lineHeight: 1.6,
                }}
              >
                Spin up an infinite whiteboard, Yjs Monaco editor, chat thread,
                and P2P voice channel in one click.
              </p>
            </div>

            <div
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "12px",
                marginTop: "24px",
                paddingTop: "16px",
                borderTop: "1px solid rgba(250, 244, 236, 0.14)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  color: "#D4D4D8",
                }}
              >
                <Pencil size={14} aria-hidden="true" style={{ color: "#F23B13" }} />
                <Code2 size={14} aria-hidden="true" style={{ color: "#F23B13" }} />
                <MessageCircle size={14} aria-hidden="true" style={{ color: "#FAF4EC" }} />
                <AudioLines size={14} aria-hidden="true" style={{ color: "#F23B13" }} />
                <span style={{ fontSize: "12px", fontWeight: 700 }}>
                  All 4 tools ready
                </span>
              </div>

              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  minHeight: "40px",
                  paddingInline: "20px",
                  borderRadius: "999px",
                  backgroundColor: "#F23B13",
                  color: "#FAF4EC",
                  fontFamily: "var(--font-poster)",
                  fontSize: "16px",
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                }}
              >
                <span>{isCreating ? "Opening room…" : "Open room"}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </span>
            </div>
          </motion.button>

          {/* CARD 2: Join with Room Code */}
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.18 }}
            style={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              minHeight: "260px",
              padding: "28px",
              borderRadius: "22px",
              border: "2px solid #0C0C0E",
              backgroundColor: "#FFFFFF",
              boxShadow: "6px 6px 0 #0C0C0E",
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: "18px",
                }}
              >
                <span
                  style={{
                    display: "inline-flex",
                    width: "44px",
                    height: "44px",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: "10px",
                    backgroundColor: "#0C0C0E",
                    color: "#FAF4EC",
                  }}
                >
                  <LogIn size={20} aria-hidden="true" />
                </span>
                <span
                  style={{
                    padding: "4px 10px",
                    borderRadius: "6px",
                    backgroundColor: "#FAF4EC",
                    border: "1px solid #0C0C0E",
                    color: "#0C0C0E",
                    fontFamily: "var(--font-mono)",
                    fontSize: "10.5px",
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                  }}
                >
                  02 / JOIN WITH CODE
                </span>
              </div>

              <h2
                style={{
                  margin: "0 0 8px",
                  fontFamily: "var(--font-poster)",
                  fontSize: "34px",
                  fontWeight: 400,
                  letterSpacing: "0.01em",
                  textTransform: "uppercase",
                  color: "#0C0C0E",
                }}
              >
                Step into a team room
              </h2>
              <p
                style={{
                  margin: 0,
                  maxWidth: "380px",
                  color: "#27272A",
                  fontSize: "13.5px",
                  lineHeight: 1.6,
                }}
              >
                Enter an invite room code from a teammate to connect to their
                live whiteboard and editor.
              </p>
            </div>

            <form
              onSubmit={handleJoinRoom}
              style={{
                marginTop: "24px",
                paddingTop: "16px",
                borderTop: "1px solid #DFD5C7",
              }}
            >
              <label
                htmlFor="dashboard-room-code"
                style={{
                  display: "block",
                  fontFamily: "var(--font-mono)",
                  fontSize: "11px",
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: "#0C0C0E",
                  marginBottom: "6px",
                }}
              >
                Room Invite Code
              </label>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                }}
              >
                <input
                  id="dashboard-room-code"
                  type="text"
                  value={roomCode}
                  onChange={(e) => {
                    setRoomCode(e.target.value.toUpperCase());
                    setError("");
                  }}
                  placeholder="e.g. A1B2C3"
                  maxLength={12}
                  style={{
                    flex: 1,
                    minHeight: "42px",
                    padding: "0 13px",
                    borderRadius: "8px",
                    border: "1.5px solid #0C0C0E",
                    backgroundColor: "#FAF4EC",
                    color: "#0C0C0E",
                    fontFamily: "var(--font-mono)",
                    fontSize: "13px",
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                  }}
                />
                <button
                  type="submit"
                  disabled={!roomCode.trim() || isJoiningSession}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    minHeight: "42px",
                    paddingInline: "20px",
                    borderRadius: "999px",
                    border: "1.5px solid #0C0C0E",
                    backgroundColor: "#F23B13",
                    color: "#FAF4EC",
                    fontFamily: "var(--font-poster)",
                    fontSize: "16px",
                    letterSpacing: "0.04em",
                    textTransform: "uppercase",
                    cursor:
                      !roomCode.trim() || isJoiningSession
                        ? "not-allowed"
                        : "pointer",
                    opacity: !roomCode.trim() || isJoiningSession ? 0.55 : 1,
                  }}
                >
                  <span>{isJoiningSession ? "Joining…" : "Join room"}</span>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </button>
              </div>
            </form>
          </motion.div>
        </div>

        {/* ── Recent Rooms Section ── */}
        <section aria-labelledby="recent-rooms-heading">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "flex-end",
              justifyContent: "space-between",
              gap: "16px",
              marginBottom: "24px",
              paddingBottom: "14px",
              borderBottom: "2px solid #0C0C0E",
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "11px",
                  fontWeight: 700,
                  letterSpacing: "0.1em",
                  color: "#F23B13",
                  marginBottom: "4px",
                }}
              >
                03 // WORKSPACE LEDGER
              </div>
              <h2
                id="recent-rooms-heading"
                style={{
                  margin: 0,
                  fontFamily: "var(--font-poster)",
                  fontSize: "clamp(30px, 3.6vw, 42px)",
                  fontWeight: 400,
                  letterSpacing: "0.01em",
                  textTransform: "uppercase",
                  color: "#0C0C0E",
                }}
              >
                Recent rooms ({recentRooms.length})
              </h2>
            </div>

            {recentRooms.length > 0 && !roomsLoading && (
              <button
                type="button"
                onClick={handleDeleteAll}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  border: "1.5px solid #0C0C0E",
                  backgroundColor: "#FFFFFF",
                  color: "#0C0C0E",
                  fontSize: "12.5px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Trash2 size={14} aria-hidden="true" style={{ color: "#D92F0A" }} />
                <span>Clear all rooms</span>
              </button>
            )}
          </div>

          {roomsLoading ? (
            <div
              role="status"
              aria-live="polite"
              style={{
                padding: "56px 32px",
                borderRadius: "18px",
                border: "2px solid #0C0C0E",
                backgroundColor: "#FFFFFF",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "12px",
                color: "#27272A",
              }}
            >
              <Loader2
                size={24}
                aria-hidden="true"
                className="animate-spin"
                style={{ color: "#F23B13" }}
              />
              <span style={{ fontSize: "14px", fontWeight: 700 }}>
                Loading saved workspaces…
              </span>
            </div>
          ) : roomsError ? (
            <div
              role="alert"
              style={{
                padding: "48px 32px",
                borderRadius: "18px",
                border: "2px solid #DC2626",
                backgroundColor: "#FEF2F2",
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <AlertCircle size={26} aria-hidden="true" style={{ color: "#DC2626" }} />
              <h3
                style={{
                  margin: 0,
                  fontSize: "18px",
                  fontWeight: 700,
                  color: "#0C0C0E",
                }}
              >
                Could not load recent rooms
              </h3>
              <p
                style={{
                  margin: 0,
                  fontSize: "13.5px",
                  color: "#27272A",
                  maxWidth: "420px",
                }}
              >
                {roomsError}
              </p>
              <button
                type="button"
                onClick={fetchRooms}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  marginTop: "6px",
                  minHeight: "38px",
                  paddingInline: "16px",
                  borderRadius: "8px",
                  border: "1.5px solid #0C0C0E",
                  backgroundColor: "#FFFFFF",
                  color: "#0C0C0E",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : recentRooms.length === 0 ? (
            <div
              style={{
                padding: "64px 32px",
                borderRadius: "20px",
                border: "2px dashed #0C0C0E",
                backgroundColor: "#FFFFFF",
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "14px",
              }}
            >
              <div
                style={{
                  width: "52px",
                  height: "52px",
                  borderRadius: "12px",
                  backgroundColor: "#FEECE8",
                  border: "1.5px solid #F23B13",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#F23B13",
                }}
              >
                <FolderOpen size={24} aria-hidden="true" />
              </div>
              <h3
                style={{
                  margin: 0,
                  fontFamily: "var(--font-poster)",
                  fontSize: "28px",
                  fontWeight: 400,
                  textTransform: "uppercase",
                  color: "#0C0C0E",
                }}
              >
                No rooms saved yet
              </h3>
              <p
                style={{
                  margin: 0,
                  maxWidth: "420px",
                  color: "#27272A",
                  fontSize: "14px",
                  lineHeight: 1.6,
                }}
              >
                When you create or join a Voxa room, its whiteboard, code, and
                chat thread remain here so you can pick up right where you left
                off.
              </p>
              <button
                type="button"
                onClick={handleCreateRoom}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  marginTop: "6px",
                  minHeight: "44px",
                  paddingInline: "24px",
                  borderRadius: "999px",
                  border: "1.5px solid #0C0C0E",
                  backgroundColor: "#F23B13",
                  color: "#FAF4EC",
                  fontFamily: "var(--font-poster)",
                  fontSize: "17px",
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                  cursor: "pointer",
                  boxShadow: "4px 4px 0 #0C0C0E",
                }}
              >
                <Plus size={16} aria-hidden="true" />
                <span>Open your first room</span>
              </button>
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
                gap: "18px",
              }}
            >
              {recentRooms.map((room, idx) => {
                const isHost =
                  room.host?._id === user?._id || room.host === user?._id;
                const participants = room.participants || [];
                const updatedDate = room.updatedAt
                  ? new Date(room.updatedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })
                  : "Recent";

                return (
                  <motion.article
                    key={room._id || room.roomId}
                    onClick={() => navigate(`/room/${room.roomId}`)}
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.99 }}
                    transition={{ duration: 0.15 }}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      padding: "22px",
                      borderRadius: "16px",
                      border: "2px solid #0C0C0E",
                      backgroundColor: "#FFFFFF",
                      cursor: "pointer",
                      boxShadow: "5px 5px 0 #0C0C0E",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "10px",
                          marginBottom: "14px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <span
                            style={{
                              width: "28px",
                              height: "28px",
                              borderRadius: "6px",
                              backgroundColor: "#0C0C0E",
                              color: "#F23B13",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <AudioLines size={14} aria-hidden="true" />
                          </span>
                          <span
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontSize: "13px",
                              fontWeight: 700,
                              color: "#0C0C0E",
                            }}
                          >
                            #{room.roomId}
                          </span>
                        </div>

                        <span
                          style={{
                            padding: "3px 10px",
                            borderRadius: "999px",
                            backgroundColor: isHost ? "#F23B13" : "#F2EAE0",
                            color: isHost ? "#FAF4EC" : "#0C0C0E",
                            fontSize: "10.5px",
                            fontWeight: 700,
                            letterSpacing: "0.04em",
                          }}
                        >
                          {isHost ? "HOST" : "MEMBER"}
                        </span>
                      </div>

                      <h3 style={{ margin: "0 0 6px" }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/room/${room.roomId}`);
                          }}
                          style={{
                            background: "none",
                            border: "none",
                            padding: 0,
                            textAlign: "left",
                            fontFamily: "var(--font-poster)",
                            fontSize: "24px",
                            fontWeight: 400,
                            letterSpacing: "0.01em",
                            textTransform: "uppercase",
                            color: "#0C0C0E",
                            cursor: "pointer",
                          }}
                        >
                          {room.name || `Studio Room ${room.roomId}`}
                        </button>
                      </h3>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "12.5px",
                          color: "#52525B",
                        }}
                      >
                        Updated {updatedDate} · {participants.length || 1}{" "}
                        {participants.length === 1 ? "person" : "people"}
                      </p>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginTop: "20px",
                        paddingTop: "14px",
                        borderTop: "1px solid #DFD5C7",
                      }}
                    >
                      {/* Participant Avatars */}
                      <div className="avatar-stack">
                        {participants.slice(0, 4).map((p, pIdx) => {
                          const theme =
                            avatarThemes[(idx + pIdx) % avatarThemes.length];
                          return (
                            <span
                              key={p._id || pIdx}
                              className="avatar"
                              style={{
                                backgroundColor: theme.bg,
                                color: theme.color,
                                border: "2px solid #FFFFFF",
                              }}
                              title={p.name || "Participant"}
                            >
                              {(p.name || "U")[0].toUpperCase()}
                            </span>
                          );
                        })}
                        {participants.length > 4 && (
                          <span
                            className="avatar"
                            style={{
                              fontSize: "10px",
                              fontWeight: 700,
                              backgroundColor: "#F2EAE0",
                              color: "#0C0C0E",
                              border: "2px solid #FFFFFF",
                            }}
                          >
                            +{participants.length - 4}
                          </span>
                        )}
                        {participants.length === 0 && (
                          <span
                            className="avatar"
                            style={{
                              backgroundColor: "#F23B13",
                              color: "#FAF4EC",
                              border: "2px solid #FFFFFF",
                            }}
                          >
                            {(user?.name || "U")[0].toUpperCase()}
                          </span>
                        )}
                      </div>

                      {/* Room Actions */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        <button
                          type="button"
                          onClick={(e) => handleCopyCode(e, room.roomId)}
                          title="Copy room code"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "5px 10px",
                            borderRadius: "6px",
                            border: "1px solid #0C0C0E",
                            backgroundColor: "#FAF4EC",
                            color: "#0C0C0E",
                            fontSize: "11.5px",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          {copiedRoomId === room.roomId ? (
                            <Check size={12} aria-hidden="true" style={{ color: "#059669" }} />
                          ) : (
                            <Copy size={12} aria-hidden="true" />
                          )}
                          <span>
                            {copiedRoomId === room.roomId ? "Copied" : "Code"}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleDeleteRoom(e, room.roomId)}
                          aria-label={`Remove room ${room.roomId}`}
                          title="Remove room"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "28px",
                            height: "28px",
                            borderRadius: "6px",
                            border: "1px solid #0C0C0E",
                            backgroundColor: "#FFFFFF",
                            color: "#D92F0A",
                            cursor: "pointer",
                          }}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <LaunchMotionModal
        isOpen={showMotionTour}
        onClose={() => setShowMotionTour(false)}
      />

      {/* ═══════════════ FOOTER ═══════════════ */}
      <footer
        style={{
          backgroundColor: "#0C0C0E",
          color: "#FAF4EC",
          borderTop: "3px solid #F23B13",
          paddingBlock: "24px",
        }}
      >
        <div
          style={{
            width: "min(100% - 36px, 1280px)",
            marginInline: "auto",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
          }}
        >
          <Logo variant="light" className="footer-wordmark" />
          <span style={{ fontSize: "12.5px", color: "#D4D4D8" }}>
            Signed in as {user?.email}
          </span>
          <span
            style={{
              fontFamily: "var(--font-poster)",
              fontSize: "16px",
              letterSpacing: "0.05em",
              color: "#F23B13",
            }}
          >
            © VOXA 2026
          </span>
        </div>
      </footer>
    </div>
  );
}
