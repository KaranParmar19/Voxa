import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle, ArrowUpRight, Check, Copy, LayoutGrid, Link2, List, Loader2, Pencil, Pin, Plus,
  RefreshCw, Search, Trash2, X,
} from "lucide-react";
import { deleteAllRoomsApi, deleteRoomApi, getMyRooms, roomAPI } from "../services/api";
import { useToast } from "./Toast";
import { BrutalistMark } from "./Logo";
import UserAvatar from "./UserAvatar";

const FILTER_OPTIONS = [
  { id: "all", label: "All" },
  { id: "pinned", label: "Pinned" },
  { id: "owned", label: "Owned" },
  { id: "joined", label: "Joined" },
];

function RemovalDialog({ target, busy, onCancel, onConfirm }) {
  const dialog = useRef(null);
  const all = target === "all";
  useEffect(() => {
    const node = dialog.current;
    if (node.showModal) node.showModal();
    else node.open = true;
    return () => node.close?.();
  }, []);

  return (
    <dialog ref={dialog} className="desk-dialog" aria-labelledby="desk-confirm-title"
      aria-describedby="desk-confirm-copy" onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}>
      <h3 id="desk-confirm-title">{all ? "Clear all rooms?" : "Leave this room?"}</h3>
      <p id="desk-confirm-copy">
        {all
          ? "You’ll leave every room, including rooms outside this recent list. Any room where you’re the last participant will be permanently deleted along with its messages."
          : <>You’ll leave <strong>{target.name || target.roomId}</strong>. If you’re the last participant, the room and its messages will be permanently deleted.</>}
      </p>
      <div>
        <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="button" disabled={busy} onClick={onConfirm}>
          {busy ? "Removing…" : all ? "Leave all rooms" : "Leave room"}
        </button>
      </div>
    </dialog>
  );
}

function RoomFile({ room, user, isPinned, onTogglePin, onRename, onRemove }) {
  const toast = useToast();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(room.name || "");
  const [savingRename, setSavingRename] = useState(false);
  const copyTimer = useRef(null);
  const linkTimer = useRef(null);
  const renameInputRef = useRef(null);

  useEffect(() => () => {
    clearTimeout(copyTimer.current);
    clearTimeout(linkTimer.current);
  }, []);

  useEffect(() => {
    if (editing) {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }
  }, [editing]);

  const { roomId, name, host, updatedAt } = room;
  const isHost = user?._id && (host?._id ?? host) === user._id;
  const people = room.participants?.filter(Boolean) || [];
  const count = people.length || 1;
  const date = new Date(updatedAt);
  const title = name || `Studio Room ${roomId}`;
  const color = Array.from(roomId).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 4;

  async function submitRename(e) {
    e.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed || savingRename) {
      setEditing(false);
      return;
    }
    if (trimmed === (name || "")) {
      setEditing(false);
      return;
    }
    setSavingRename(true);
    try {
      const data = await roomAPI.rename(roomId, trimmed);
      const updatedName = data?.room?.name || trimmed;
      onRename(roomId, updatedName);
      setEditing(false);
      toast.success(`Renamed room to ${updatedName}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to rename room");
    } finally {
      setSavingRename(false);
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(roomId);
      setCopiedCode(true);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopiedCode(false), 1800);
      toast.success(`Copied room code ${roomId}`);
    } catch {
      toast.error(`Couldn't copy. Room code: ${roomId}`);
    }
  }

  async function copyInviteLink() {
    const url = `${window.location.origin}/room/${roomId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      clearTimeout(linkTimer.current);
      linkTimer.current = setTimeout(() => setCopiedLink(false), 1800);
      toast.success(`Copied invite link for ${title}`);
    } catch {
      toast.error(`Couldn't copy link. Share: ${url}`);
    }
  }

  return (
    <article className={`desk-file desk-tone-${color}${isPinned ? " is-pinned" : ""}`}>
      <span className="desk-role">{isHost ? "HOST" : "MEMBER"}</span>
      {editing ? (
        <form className="desk-rename-form" onSubmit={submitRename}>
          <input
            ref={renameInputRef}
            type="text"
            maxLength={80}
            aria-label="New room name"
            value={draftName}
            disabled={savingRename}
            onChange={(e) => setDraftName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setDraftName(name || "");
                setEditing(false);
              }
            }}
          />
          <button type="submit" disabled={savingRename || !draftName.trim()} aria-label="Save room name" title="Save">
            {savingRename ? <Loader2 size={14} className="desk-spin" aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
          </button>
          <button
            type="button"
            disabled={savingRename}
            aria-label="Cancel rename"
            title="Cancel"
            onClick={() => {
              setDraftName(name || "");
              setEditing(false);
            }}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </form>
      ) : (
        <h3>
          <Link to={`/room/${roomId}`} title={title}>
            <span>{title}</span><ArrowUpRight aria-hidden="true" size={21} />
          </Link>
        </h3>
      )}
      <div className="desk-code-row">
        <button className="desk-code" type="button" onClick={copyCode} title="Copy room code"
          aria-label={`Copy room code ${roomId}`}>
          #{roomId} {copiedCode ? <Check size={14} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
        </button>
        <button className="desk-link-btn" type="button" onClick={copyInviteLink} title="Copy invite link"
          aria-label={`Copy invite link for ${title}`}>
          {copiedLink ? <Check size={13} aria-hidden="true" /> : <Link2 size={13} aria-hidden="true" />}
          <span>{copiedLink ? "Copied" : "Invite"}</span>
        </button>
      </div>
      <div className="desk-people">
        <div className="desk-faces" aria-hidden="true">
          {(people.length ? people : [user]).slice(0, 4).map((person, index) => (
            <span key={person?._id || index} title={person?.name || "Participant"}>
              <UserAvatar avatar={person?.avatar} name={person?.name} email={person?.email} loading="lazy" />
            </span>
          ))}
          {count > 4 && <span>+{count - 4}</span>}
        </div>
        <span>{count} {count === 1 ? "person" : "people"}</span>
      </div>
      <time title={updatedAt ? date.toLocaleString() : undefined}>
        {updatedAt && !Number.isNaN(date.valueOf()) ? date.toLocaleDateString("en-US", {
          month: "short", day: "numeric", ...(date.getFullYear() !== new Date().getFullYear() && { year: "numeric" }),
        }) : "Recent"}
      </time>
      <div className="desk-file-actions">
        {isHost && !editing && (
          <button
            type="button"
            className="desk-rename-btn"
            title="Rename room"
            aria-label={`Rename room ${roomId}`}
            onClick={() => {
              setDraftName(name || "");
              setEditing(true);
            }}
          >
            <Pencil size={14} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className={`desk-pin${isPinned ? " is-active" : ""}`}
          aria-pressed={isPinned}
          title={isPinned ? "Unpin room" : "Pin room"}
          aria-label={isPinned ? `Unpin room ${roomId}` : `Pin room ${roomId}`}
          onClick={() => onTogglePin(roomId)}
        >
          <Pin size={15} aria-hidden="true" />
        </button>
        <button type="button" className="desk-remove" title="Remove room"
          aria-label={`Remove room ${roomId}`} onClick={() => onRemove(room)}>
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

function EmptyFolder() {
  return (
    <svg className="desk-illustration" viewBox="0 0 202 142" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round">
      <path fill="#ffe600" d="M29 124 16 45Q15 37 24 36L67 32 86 44 150 38Q159 37 160 44L171 116Z" />
      <path fill="#fffdf6" d="M44 62 56 12 151 28 144 86Z" />
      <g transform="translate(66,10) rotate(-8)" stroke="none">
        <BrutalistMark color="#0c0c0e" size={74} />
      </g>
      <path fill="#ffe600" d="M29 124 39 77Q40 72 47 71L177 60Q184 60 182 68L170 115Q169 119 162 120L36 130Z" />
      <path d="m168 23 6-13m3 22 15-8m-11 19 13 2" strokeLinecap="round" />
      <path fill="currentColor" stroke="none" d="M17 6Q16 21 3 21q13 1 14 16 2-15 14-16Q19 21 17 6Z" />
    </svg>
  );
}

export default function RecentRooms({ user, onCreate, busy, searchInputRef }) {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [target, setTarget] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [sortBy, setSortBy] = useState("pinned");
  const [view, setView] = useState(() => {
    try { return localStorage.getItem("voxa-room-layout") === "list" ? "list" : "grid"; }
    catch { return "grid"; }
  });

  const pinStorageKey = `voxa-pinned-rooms-${user?._id || user?.email || "guest"}`;
  const [pinnedIds, setPinnedIds] = useState(() => {
    try {
      const raw = localStorage.getItem(pinStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const toast = useToast();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(pinStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setPinnedIds(Array.isArray(parsed) ? parsed : []);
    } catch {
      setPinnedIds([]);
    }
  }, [pinStorageKey]);

  useEffect(() => {
    if (!loading) return;
    let current = true;
    getMyRooms().then((data) => {
      if (current) setRooms(Array.isArray(data) ? data : []);
    }).catch((err) => {
      if (current) setError(err?.response?.data?.message || "Unable to load your saved rooms.");
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [loading]);

  function switchView(layout) {
    setView(layout);
    try { localStorage.setItem("voxa-room-layout", layout); }
    catch { /* The layout is still usable without storage. */ }
  }

  function togglePin(roomId) {
    setPinnedIds((prev) => {
      const exists = prev.includes(roomId);
      const next = exists ? prev.filter((id) => id !== roomId) : [roomId, ...prev];
      try {
        localStorage.setItem(pinStorageKey, JSON.stringify(next));
      } catch {
        /* Keep working in memory if storage is unavailable. */
      }
      toast.info(exists ? "Unpinned room" : "Pinned room to top");
      return next;
    });
  }

  async function confirmRemoval() {
    if (removing) return;
    const all = target === "all";
    setRemoving(true);
    try {
      if (all) await deleteAllRoomsApi();
      else await deleteRoomApi(target.roomId);
      setRooms((prev) => all ? [] : prev.filter((room) => room.roomId !== target.roomId));
      if (all) {
        setPinnedIds([]);
        try { localStorage.removeItem(pinStorageKey); } catch { /* ignore */ }
      } else {
        setPinnedIds((prev) => {
          const next = prev.filter((id) => id !== target.roomId);
          try { localStorage.setItem(pinStorageKey, JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
      }
      if (all || rooms.length === 1) {
        setQuery("");
        setFilter("all");
      }
      toast.success(all ? "All rooms cleared" : "Room removed");
    } catch {
      toast.error(all ? "Failed to clear rooms" : "Failed to remove room");
    } finally {
      setTarget(null);
      setRemoving(false);
    }
  }

  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);

  const counts = useMemo(() => {
    let pinned = 0;
    let owned = 0;
    let joined = 0;
    for (const room of rooms) {
      if (pinnedSet.has(room.roomId)) pinned += 1;
      const isHost = user?._id && (room.host?._id ?? room.host) === user._id;
      if (isHost) owned += 1;
      else joined += 1;
    }
    return { all: rooms.length, pinned, owned, joined };
  }, [rooms, pinnedSet, user]);

  const search = query.trim().toLowerCase().replace(/^#/, "");

  const visible = useMemo(() => {
    const filtered = rooms.filter((room) => {
      const isHost = user?._id && (room.host?._id ?? room.host) === user._id;
      if (filter === "pinned" && !pinnedSet.has(room.roomId)) return false;
      if (filter === "owned" && !isHost) return false;
      if (filter === "joined" && isHost) return false;
      if (!search) return true;
      return [room.name, room.roomId, room.host?.name, ...(room.participants || []).map((p) => p?.name)]
        .some((value) => value?.toLowerCase().includes(search));
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "pinned") {
        const aPin = pinnedSet.has(a.roomId) ? 1 : 0;
        const bPin = pinnedSet.has(b.roomId) ? 1 : 0;
        return bPin - aPin;
      }
      if (sortBy === "alpha") {
        const aTitle = (a.name || `Studio Room ${a.roomId}`).toLowerCase();
        const bTitle = (b.name || `Studio Room ${b.roomId}`).toLowerCase();
        return aTitle.localeCompare(bTitle);
      }
      const aTime = new Date(a.updatedAt || 0).getTime() || 0;
      const bTime = new Date(b.updatedAt || 0).getTime() || 0;
      return bTime - aTime;
    });
  }, [rooms, filter, pinnedSet, user, search, sortBy]);

  function handleRenamed(roomId, newName) {
    setRooms((prev) =>
      prev.map((room) => (room.roomId === roomId ? { ...room, name: newName } : room))
    );
  }

  return (
    <section id="room-library" tabIndex={-1} className="desk-library" aria-labelledby="recent-rooms-heading">
      <div className="desk-bar">
        <h2 id="recent-rooms-heading">Recent rooms
          {!!rooms.length && <span>{visible.length}</span>}
        </h2>
        {!!rooms.length && (
          <>
            <div className="desk-search">
              <Search size={17} aria-hidden="true" />
              <input ref={searchInputRef} type="text" value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a room" aria-label="Search recent rooms by name, code or teammate" />
              {query ? (
                <button type="button" aria-label="Clear search" onClick={() => setQuery("")}><X size={16} /></button>
              ) : (
                <kbd className="desk-search-kbd" aria-hidden="true">/</kbd>
              )}
            </div>
            <label className="desk-sort">
              <span className="sr-only">Sort rooms</span>
              <select
                aria-label="Sort rooms"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="pinned">Pinned first</option>
                <option value="recent">Recently updated</option>
                <option value="alpha">Alphabetical</option>
              </select>
            </label>
            <div className="desk-layout" role="group" aria-label="Room layout">
              <button type="button" aria-pressed={view === "grid"} onClick={() => switchView("grid")}
                aria-label="Grid view" title="Grid view"><LayoutGrid size={17} /></button>
              <button type="button" aria-pressed={view === "list"} onClick={() => switchView("list")}
                aria-label="List view" title="List view"><List size={19} /></button>
            </div>
            <button type="button" className="desk-clear" aria-label="Clear all rooms"
              onClick={() => setTarget("all")}><Trash2 size={15} /> Clear all</button>
          </>
        )}
      </div>

      {!!rooms.length && (
        <div className="desk-filters" role="group" aria-label="Filter rooms">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className="desk-filter-pill"
              aria-pressed={filter === opt.id}
              onClick={() => setFilter(opt.id)}
            >
              <span>{opt.label}</span>
              <small>{counts[opt.id]}</small>
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="desk-state" role="status"><Loader2 className="desk-spin" /> Loading rooms…</div>
      ) : error ? (
        <div className="desk-state">
          <AlertCircle size={28} />
          <div><h3>Could not load recent rooms</h3><p>{error}</p></div>
          <button type="button" onClick={() => { setError(""); setLoading(true); }}>
            <RefreshCw size={16} /> Try again
          </button>
        </div>
      ) : !rooms.length ? (
        <div className="desk-state">
          <EmptyFolder />
          <div><h3>No rooms saved yet.</h3>
            <p>Rooms you create or join will show up here.</p>
            <button type="button" disabled={busy} onClick={onCreate}>
              <Plus size={17} /> Open your first room
            </button>
          </div>
        </div>
      ) : !visible.length ? (
        <div className="desk-state" role="status">
          <span>
            {filter === "pinned" && !search
              ? "No pinned rooms yet. Pin any room to keep it at the top."
              : "No matching rooms."}
          </span>
          <button type="button" onClick={() => { setQuery(""); setFilter("all"); }}>
            Show all rooms
          </button>
        </div>
      ) : (
        <div className={`desk-files is-${view}`}>
          {visible.map((room) => (
            <RoomFile
              key={room.roomId}
              room={room}
              user={user}
              isPinned={pinnedSet.has(room.roomId)}
              onTogglePin={togglePin}
              onRename={handleRenamed}
              onRemove={setTarget}
            />
          ))}
        </div>
      )}
      {target && <RemovalDialog target={target} busy={removing}
        onCancel={() => setTarget(null)} onConfirm={confirmRemoval} />}
    </section>
  );
}
