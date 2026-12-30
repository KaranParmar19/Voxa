import { lazy, Suspense, useEffect, useState, useRef, useCallback } from 'react';
import RoomSharing from '../components/RoomSharing';
import { useLocation, useParams, useNavigate } from 'react-router-dom';

import api, { getRoom, joinRoom } from '../services/api';
import socket, { connectSocket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import Whiteboard from '../components/Whiteboard';

import Chat from '../components/Chat';
import CommandPalette from '../components/CommandPalette';
import useVoiceChat from '../hooks/useVoiceChat';
import useBoardThreads from '../hooks/useBoardThreads';
import {
    Mic, MicOff, Copy, Check, LogOut, Sparkles, PenLine, Code2,
    Columns2, Maximize2, Minimize2, PanelRightClose, PanelRightOpen,
    EyeOff, Headphones, AudioLines, Command, Keyboard, X, Edit3, Users, MousePointer2, Focus
} from 'lucide-react';
import { BrutalistMark } from '../components/Logo';
import './workspace.css';
import './studio-tools.css';
import './workspace-modes.css';

/* ──────────────────────────────────────────────
   DESIGN TOKENS
   ────────────────────────────────────────────── */
const getTokens = (isDark) => ({
    bg: isDark ? 'var(--voxa-ink)' : 'var(--bg-canvas, #FAF4EC)',
    surface: isDark ? 'var(--voxa-ink-soft)' : 'var(--bg-surface, #FFFFFF)',
    surfaceHover: isDark ? '#242429' : 'var(--bg-subtle, #F2EAE0)',
    border: isDark ? 'oklch(1 0 0 / 12%)' : 'var(--border-subtle, #DFD5C7)',
    borderHover: isDark ? 'oklch(1 0 0 / 22%)' : 'var(--border-default, #C8BCAE)',
    text1: isDark ? 'var(--voxa-white)' : 'var(--text-primary, #0C0C0E)',
    text2: isDark ? '#E4E4E7' : 'var(--text-secondary, #27272A)',
    text3: isDark ? '#A1A1AA' : 'var(--text-muted, #52525B)',
    text4: isDark ? '#71717A' : 'var(--text-muted, #52525B)',
    accent: 'var(--accent-primary, #F23B13)',
    accentDim: 'rgba(242, 59, 19, 0.12)',
    accentBorder: 'var(--border-default, #C8BCAE)',
    gradient: 'var(--accent-primary, #F23B13)',
    r8: '8px', r10: '10px', r12: '12px',
    panelShadow: '0 4px 16px rgba(12, 12, 14, 0.08), 0 1px 3px rgba(12, 12, 14, 0.05)',
});

const SHORTCUT_GROUPS = [
    {
        title: 'Whiteboard Tools',
        items: [
            { keys: ['V'], label: 'Select tool' },
            { keys: ['P'], label: 'Pencil draw' },
            { keys: ['E'], label: 'Object eraser' },
            { keys: ['H'], label: 'Pan canvas (or Space)' },
            { keys: ['R'], label: 'Rectangle' },
            { keys: ['O'], label: 'Circle' },
            { keys: ['T'], label: 'Text' },
            { keys: ['S'], label: 'Sticky note' },
            { keys: ['F'], label: 'Flowchart node' },
            { keys: ['W'], label: 'Wireframe stencil' },
            { keys: ['M'], label: 'Comment pin' },
        ],
    },
    {
        title: 'Canvas & History',
        items: [
            { keys: ['Ctrl', 'Z'], label: 'Undo' },
            { keys: ['Ctrl', 'Y'], label: 'Redo' },
            { keys: ['G'], label: 'Cycle grid (Plain / Dot / Blueprint)' },
            { keys: ['Shift', '1'], label: 'Fit content to screen' },
            { keys: ['Shift', '0'], label: 'Reset zoom to 100%' },
            { keys: ['Shift', 'P'], label: 'Presentation mode' },
            { keys: ['Shift', 'F'], label: 'Focus mode' },
            { keys: ['←', '→'], label: 'Previous or next presentation stop' },
            { keys: ['Esc'], label: 'Exit presentation or focus' },
            { keys: ['Shift', 'T'], label: 'Load sprint template' },
            { keys: ['Del'], label: 'Delete selected' },
        ],
    },
    {
        title: 'Studio Shell & Audio',
        items: [
            { keys: ['Ctrl', 'K'], label: 'Open Command Palette' },
            { keys: ['Alt', '1'], label: 'Whiteboard view' },
            { keys: ['Alt', '2'], label: 'Split view (Board + Code)' },
            { keys: ['Alt', '3'], label: 'Code editor view' },
            { keys: ['Shift', 'M'], label: 'Mute / unmute microphone' },
            { keys: ['?'], label: 'Toggle keyboard shortcuts' },
        ],
    },
];

/* ──────────────────────────────────────────────
   MAIN ROOM COMPONENT
   ────────────────────────────────────────────── */
const loadEditor = () => import('../components/CodeEditor');
const CodeEditor = lazy(loadEditor);

// Start fetching Monaco on intent. Board-only sessions don't need the editor bundle.
function prepareEditor() {
    if (navigator.connection?.saveData) return;
    // A failed speculative fetch must not prevent the actual view from retrying.
    void loadEditor().catch(() => {});
}

const Room = () => {
    const roomId = useParams().roomId?.toUpperCase();
    return <RoomSession key={roomId} roomId={roomId} />;
};

// Rooms may reuse template object IDs. Drafts and pin state belong to one room only.
const RoomSession = ({ roomId }) => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const location = useLocation();
    const [sharing, setSharing] = useState(false);
    const [room, setRoom] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeView, setView] = useState(() => {
        try {
            const raw = localStorage.getItem('voxa:studio-prefs');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (['whiteboard', 'split', 'code'].includes(parsed?.defaultView)) {
                    return parsed.defaultView;
                }
            }
        } catch {
            // Ignore storage errors
        }
        return 'whiteboard';
    });
    const [editorOpened, setEditorOpened] = useState(() => activeView === 'code' || activeView === 'split');
    const [splitRatio, setSplitRatio] = useState(() => {
        const saved = localStorage.getItem(`room-split-ratio-${roomId}`);
        const parsed = saved ? parseFloat(saved) : 50;
        return Number.isFinite(parsed) ? Math.max(25, Math.min(75, parsed)) : 50;
    });
    const [isDraggingSplit, setIsDraggingSplit] = useState(false);
    const [isEditingTitle, setIsEditingTitle] = useState(false);
    const [customTitle, setCustomTitle] = useState('');
    const [copiedCodePill, setCopiedCodePill] = useState(false);
    const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

    const setActiveView = useCallback(view => {
        if (view === 'code' || view === 'split') setEditorOpened(true);
        setView(view);
    }, []);

    const [isFullscreen, setIsFullscreen] = useState(false);
    const [focused, setFocused] = useState(false);
    const [beforePresentation, setBeforePresentation] = useState(null);
    const presenting = beforePresentation !== null;
    const compact = focused || presenting;
    const [recent, setRecent] = useState([]);
    const [toasts, setToasts] = useState([]);
    const [connectionStatus, setConnectionStatus] = useState('connecting');
    const [followingId, setFollowingId] = useState(null);
    const peopleDialog = useRef(null);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const [isDarkMode, setIsDarkMode] = useState(false);

    // Presence Awareness
    const [presenceMap, setPresenceMap] = useState({});
    const idleTimerRef = useRef(null);

    const t = getTokens(isDarkMode);

    const mainPanelRef = useRef(null);
    const workspacePaneRef = useRef(null);
    const notifiedUsersRef = useRef(new Set());

    const {
        peers, voiceError, isMuted, toggleMute, loopbackActive, toggleLoopback, isSpeaking, audioLevel
    } = useVoiceChat(room ? roomId : null, user, socket);

    const [sidebarWidth, setSidebarWidth] = useState(() => {
        const saved = localStorage.getItem(`room-sidebar-width-${roomId}`);
        return saved ? parseInt(saved, 10) : 320;
    });
    const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
        const saved = localStorage.getItem(`room-sidebar-open-${roomId}`);
        return !isMobile && saved !== 'false';
    });
    const draft = useRef('');
    const [snippetDraft, setSnippetDraft] = useState(null);
    const [unread, setUnread] = useState(0);

    useEffect(() => {
        const count = () => setUnread(n => n + 1);
        if (compact || isFullscreen || !isSidebarOpen) socket.on('chat-message', count);
        return () => socket.off('chat-message', count);
    }, [isSidebarOpen, isFullscreen, compact]);

    const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

    const addToast = useCallback((message, type = 'info') => {
        const id = Date.now() + Math.random();
        setToasts(prev => [...prev, { id, message, type }]);
        setTimeout(() => setToasts(prev => prev.filter(item => item.id !== id)), 4000);
    }, []);

    const discussSelection = selection => {
        if (!selection?.text.trim()) {
            addToast('Select the lines you want to discuss first.');
            return;
        }
        if (selection.text.includes('```')) {
            addToast('Select the text inside the triple backticks.', 'warning');
            return;
        }
        const recipient = threads.thread?.draft || draft;
        const prefix = recipient.current ? recipient.current + '\n\n' : '';
        const next = prefix + selection.label + '\n```\n' + selection.text + '\n```\n';
        if (next.length > 5000) {
            addToast('That would take your draft over 5,000 characters. Select fewer lines.', 'warning');
            return;
        }
        setSnippetDraft({ text: next });
        setFocused(false);
        setUnread(0);
        setIsSidebarOpen(true);
    };

    useEffect(() => {
        if (voiceError) addToast(voiceError, 'error');
    }, [voiceError, addToast]);

    const toggleFullscreen = () => {
        if (!mainPanelRef.current?.requestFullscreen) {
            addToast('Fullscreen is unavailable in this browser.', 'warning');
            return;
        }
        if (!mainPanelRef.current) return;
        if (!document.fullscreenElement) {
            mainPanelRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => addToast('Fullscreen request failed.', 'error'));
        } else {
            document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => addToast('Fullscreen request failed.', 'error'));
        }
    };

    useEffect(() => {
        const onChange = () => setIsFullscreen(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', onChange);
        return () => document.removeEventListener('fullscreenchange', onChange);
    }, []);

    useEffect(() => {
        const onResize = () => {
            const narrow = window.innerWidth < 768;
            if (narrow !== isMobile) {
                setIsMobile(narrow);
                setIsSidebarOpen(!narrow && localStorage.getItem(`room-sidebar-open-${roomId}`) !== 'false');
            }
        };
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, [isMobile, roomId]);

    useEffect(() => {
        localStorage.setItem(`room-sidebar-width-${roomId}`, sidebarWidth);
        if (!isMobile) localStorage.setItem(`room-sidebar-open-${roomId}`, isSidebarOpen);
    }, [sidebarWidth, isSidebarOpen, roomId, isMobile]);

    useEffect(() => {
        if (roomId) localStorage.setItem(`room-split-ratio-${roomId}`, String(Math.round(splitRatio)));
    }, [splitRatio, roomId]);

    const switchView = useCallback((view) => {
        setFollowingId(null);
        setActiveView(view);
        socket.emit('view-change', { roomId, view: view === 'split' ? 'code' : view });
    }, [roomId, setActiveView]);

    const togglePresentation = useCallback(() => {
        if (presenting) {
            switchView(isMobile && beforePresentation === 'split' ? 'whiteboard' : beforePresentation);
            setBeforePresentation(null);
        } else {
            setBeforePresentation(activeView);
            switchView('whiteboard');
        }
    }, [activeView, beforePresentation, isMobile, presenting, switchView]);

    const threads = useBoardThreads(roomId, connectionStatus === 'connected', visible => {
        if (visible) setFocused(false);
        if (visible) setUnread(0);
        setIsSidebarOpen(visible);
    }, switchView, isMobile, addToast);

    const copyQuickInvite = useCallback(async () => {
        if (room?.inviteOnly) {
            addToast('Ask the host for a new invitation.');
            return;
        }
        try {
            await navigator.clipboard.writeText(`${window.location.origin}/room/${roomId}`);
            setCopiedCodePill(true);
            addToast('Invite link copied!');
            setTimeout(() => setCopiedCodePill(false), 1800);
        } catch {
            addToast('Copy the room URL from your address bar.', 'error');
        }
    }, [room?.inviteOnly, roomId, addToast]);

    // Global Keyboard Shortcuts (Command Palette, Shortcuts ?, Mic Shift+M, Views Alt+1/2/3)
    useEffect(() => {
        const down = (e) => {
            if (document.querySelector('.studio-sharing[open]') || peopleDialog.current?.open) return;
            if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                setIsShortcutsOpen(false);
                setIsCommandPaletteOpen((open) => !open);
                return;
            }
            if (isCommandPaletteOpen) return;
            if (e.key === 'Escape' && isShortcutsOpen) {
                e.preventDefault();
                setIsShortcutsOpen(false);
                return;
            }
            const inInput = e.target?.closest?.('input, textarea, select, [contenteditable], .monaco-editor');
            if (inInput || isShortcutsOpen || e.isComposing || e.defaultPrevented) return;
            if (e.key === 'Escape' && compact) {
                e.preventDefault();
                if (presenting) togglePresentation();
                else setFocused(false);
                return;
            }
            if (e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && !e.repeat) {
                if (e.key.toLowerCase() === 'p') {
                    e.preventDefault();
                    togglePresentation();
                    return;
                }
                if (e.key.toLowerCase() === 'f' && !presenting) {
                    e.preventDefault();
                    setFocused(prev => !prev);
                    return;
                }
            }

            if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                setIsCommandPaletteOpen(false);
                setIsShortcutsOpen(prev => !prev);
                return;
            }
            if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'm') {
                e.preventDefault();
                toggleMute();
                return;
            }
            if (!presenting && e.altKey && !e.ctrlKey && !e.metaKey) {
                if (e.key === '1') { e.preventDefault(); switchView('whiteboard'); }
                else if (e.key === '2' && !isMobile) { e.preventDefault(); switchView('split'); }
                else if (e.key === '3') { e.preventDefault(); switchView('code'); }
            }
        };
        window.addEventListener('keydown', down);
        return () => window.removeEventListener('keydown', down);
    }, [isShortcutsOpen, toggleMute, switchView, isCommandPaletteOpen, presenting, compact, togglePresentation, isMobile]);

    const handleExecuteCommand = (commandId) => {
        if (!['action-clear', 'action-leave', 'action-template'].includes(commandId)) {
            setRecent(prev => [commandId, ...prev.filter(id => id !== commandId)].slice(0, 3));
        }
        if (commandId === 'action-present') return togglePresentation();
        if (commandId === 'action-focus') return setFocused(prev => !prev);
        if (commandId === 'action-fullscreen') return toggleFullscreen();
        const canvasCommands = [
            'tool-', 'view-zoom-', 'view-grid-', 'action-clear',
            'action-export', 'action-template', 'action-present'
        ];
        const needsCanvas = canvasCommands.some(prefix => commandId.startsWith(prefix));
        if (needsCanvas && activeView === 'code') {
            switchView('whiteboard');
            requestAnimationFrame(() => window.dispatchEvent(new CustomEvent('voxa-command', { detail: { commandId } })));
            return;
        }

        window.dispatchEvent(new CustomEvent('voxa-command', { detail: { commandId } }));

        switch (commandId) {
            case 'view-board':
                switchView('whiteboard');
                break;
            case 'view-split':
                switchView(activeView === 'split' ? 'whiteboard' : 'split');
                break;
            case 'view-code':
                switchView('code');
                break;
            case 'action-mic':
                toggleMute();
                break;
            case 'action-copy-invite':
                copyQuickInvite();
                break;
            case 'action-shortcuts':
                setIsShortcutsOpen(true);
                break;
            case 'action-sidebar':
                setUnread(0);
                setFocused(false);
                setIsSidebarOpen(prev => focused || !prev);
                break;
            case 'nav-dashboard':
            case 'action-leave':
                navigate('/dashboard');
                break;
            case 'nav-settings':
                navigate('/settings');
                break;
            default:
                break;
        }
    };

    /* ── Room data & socket logic ── */
    useEffect(() => {
        let cancelled = false;
        setError(null);
        setLoading(true);
        const fetchRoom = async () => {
            try {
                if (location.pathname.startsWith('/join/')) {
                    const token = new URLSearchParams(location.search).get('invite');
                    const { data } = await api.post('/invites/join', { token, roomId });
                    if (!cancelled) navigate('/room/' + data.roomId, { replace: true });
                    return;
                }
                const data = await getRoom(roomId).catch(async err => {
                    if (cancelled || err.response?.data?.code !== 'JOIN_REQUIRED') throw err;
                    await joinRoom(roomId);
                    return getRoom(roomId);
                });
                if (!cancelled) {
                    if (data?.templateId) setActiveView(data.templateId === 'pair-coding' ? 'code' : 'whiteboard');
                    setRoom(data);
                    setCustomTitle(data?.name || '');
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.response?.data?.message || 'Failed to fetch room');
                    setLoading(false);
                }
            } finally {
                if (!cancelled && !location.pathname.startsWith('/join/')) setLoading(false);
            }
        };
        if (roomId) fetchRoom();
        return () => { cancelled = true; };
    }, [roomId, location.pathname, location.search, navigate, setActiveView]);

    const loadedRoom = room?.roomId;
    const boardVersion = room?.version;
    useEffect(() => {
        if (!user || loadedRoom !== roomId) return;
        const onUserJoined = (newUser) => {
            if (!notifiedUsersRef.current.has(newUser._id)) {
                notifiedUsersRef.current.add(newUser._id);
                addToast(`${newUser.name} joined the room`);
            }
            setRoom(prev => {
                if (!prev) return prev;
                if (prev.participants.some(p => p._id === newUser._id)) return prev;
                return { ...prev, participants: [...prev.participants, newUser] };
            });
        };
        const onUserLeft = (data) => {
            if (data.stillOnline) return;
            setPresenceMap(prev => {
                const next = { ...prev };
                delete next[data._id];
                return next;
            });
            setFollowingId(id => id === data._id ? null : id);
            if (data.name && notifiedUsersRef.current.delete(data._id)) addToast(`${data.name} left the room`);
            setRoom(prev => prev && ({
                ...prev, participants: prev.participants.filter(part =>
                    part._id !== data._id && (!data.socketId || part.socketId !== data.socketId)),
            }));
        };
        let joined = false;
        const handleConnect = () => {
            setConnectionStatus('connecting');
            socket.emit('join-room', { roomId, version: joined ? null : boardVersion });
            joined = true;
        };
        const handleReady = ({ participantRoles, inviteOnly, online } = {}) => {
            setConnectionStatus('connected');
            if (online) {
                notifiedUsersRef.current = new Set(online.map(person => person._id));
                setFollowingId(id => notifiedUsersRef.current.has(id) ? id : null);
                setRoom(prev => prev && ({ ...prev, participants: online, participantRoles, inviteOnly }));
            }
        };
        const reconnect = () => setConnectionStatus('reconnecting');
        const handleDisconnect = () => {
            setConnectionStatus('offline');
            setPresenceMap({});
            setFollowingId(null);
        };
        const handleSocketError = (payload) => {
            if (payload?.code === 'ROOM_FORBIDDEN') {
                setError('You no longer have access to this room.');
                setRoom(null);
            } else if (payload?.message) addToast(payload.message, 'error');
        };
        const handleRateLimited = (payload) => {
            if (payload?.event === 'draw') addToast('Drawing too fast. Some changes were not saved.', 'warning');
            if (payload?.event === 'chat') addToast('Too many chat messages. Slow down.', 'warning');
        };

        const onAccess = ({ inviteOnly }) => setRoom(prev => ({ ...prev, inviteOnly }));
        const onRole = ({ userId, role }) => {
            setRoom(prev => ({ ...prev, participantRoles: { ...prev.participantRoles, [userId]: role } }));
            if (user._id === userId) addToast(role === 'viewer' ? 'You now have view-only access.' : 'You can now edit.');
        };
        const onRemoved = () => {
            setError('The host removed you from this room.');
            setRoom(null);
        };
        const onRoomRenamed = ({ name } = {}) => {
            if (typeof name === 'string' && name.trim()) {
                setRoom(prev => prev && ({ ...prev, name }));
                setCustomTitle(name);
            }
        };
        socket.on('access-changed', onAccess);
        socket.on('role-changed', onRole);
        socket.on('removed-from-room', onRemoved);
        socket.on('room-renamed', onRoomRenamed);
        socket.on('room-ready', handleReady);
        socket.on('connect_error', handleDisconnect);

        socket.on('connect', handleConnect);
        socket.on('disconnect', handleDisconnect);
        socket.on('user-joined', onUserJoined);
        socket.on('user-left', onUserLeft);
        socket.on('error-message', handleSocketError);
        socket.on('rate-limited', handleRateLimited);
        socket.io?.on('reconnect_attempt', reconnect);
        if (socket.connected) handleConnect();
        else connectSocket();

        return () => {
            window.dispatchEvent(new Event('voxa-flush'));
            if (socket.connected) socket.emit('leave-room', { roomId });
            socket.io?.off('reconnect_attempt', reconnect);
            socket.off('connect_error', handleDisconnect);
            socket.off('access-changed', onAccess);
            socket.off('role-changed', onRole);
            socket.off('removed-from-room', onRemoved);
            socket.off('room-renamed', onRoomRenamed);
            socket.off('room-ready', handleReady);
            socket.off('connect', handleConnect);
            socket.off('disconnect', handleDisconnect);
            socket.off('user-joined', onUserJoined);
            socket.off('user-left', onUserLeft);
            socket.off('error-message', handleSocketError);
            socket.off('rate-limited', handleRateLimited);
            socket.disconnect();
        };
    }, [roomId, user, loadedRoom, boardVersion, addToast]);

    useEffect(() => {
        const handler = (data) => {
            if (followingId && data.userId === followingId && ['code', 'whiteboard'].includes(data.view)) {
                setActiveView(data.view);
            }
        };
        socket.on('view-change', handler);
        return () => socket.off('view-change', handler);
    }, [followingId, setActiveView]);

    // Presence: listen for updates from other users
    useEffect(() => {
        const handlePresenceUpdate = (data) => {
            if (data.status === 'offline') {
                setPresenceMap(prev => {
                    const next = { ...prev };
                    delete next[data.userId];
                    return next;
                });
            } else {
                setPresenceMap(prev => ({
                    ...prev,
                    [data.userId]: data,
                }));
            }
        };
        const handlePresenceSync = (presenceArray) => {
            const map = {};
            const arr = Array.isArray(presenceArray) ? presenceArray : (presenceArray && typeof presenceArray === 'object' ? Object.values(presenceArray) : []);
            arr.forEach(p => { if (p && p.userId) map[p.userId] = p; });
            setPresenceMap(map);
        };
        socket.on('presence-update', handlePresenceUpdate);
        socket.on('presence-sync', handlePresenceSync);
        return () => {
            socket.off('presence-update', handlePresenceUpdate);
            socket.off('presence-sync', handlePresenceSync);
        };
    }, []);

    // Presence: broadcast own state + idle detection
    const broadcastPresence = useCallback((overrides = {}) => {
        socket.emit('presence-update', {
            roomId,
            view: activeView === 'split' ? 'code' : activeView,
            speaking: !isMuted && isSpeaking,
            ...overrides,
        });
    }, [roomId, activeView, isMuted, isSpeaking]);

    const idle = useRef(false);
    const resetIdleTimer = useCallback(() => {
        if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
        if (idle.current) broadcastPresence({ idle: false });
        idle.current = false;
        idleTimerRef.current = setTimeout(() => {
            idle.current = true;
            broadcastPresence({ idle: true });
        }, 120_000);
    }, [broadcastPresence]);

    useEffect(() => {
        const events = ['mousemove', 'keydown', 'mousedown', 'touchstart'];
        events.forEach(ev => window.addEventListener(ev, resetIdleTimer, { passive: true }));
        resetIdleTimer();
        return () => {
            events.forEach(ev => window.removeEventListener(ev, resetIdleTimer));
            if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
        };
    }, [resetIdleTimer]);

    useEffect(() => {
        if (connectionStatus === 'connected' || socket.connected) broadcastPresence();
    }, [activeView, isMuted, isSpeaking, broadcastPresence, connectionStatus]);

    const toggleTheme = () => {
        setIsDarkMode(prev => !prev);
    };

    const getPresenceInfo = (participantId) => {
        const isSelf = participantId === user?._id;
        const p = isSelf ? { view: activeView, speaking: !isMuted && isSpeaking } : presenceMap[participantId];
        if (connectionStatus === 'offline' || connectionStatus === 'reconnecting') {
            return { ring: 'var(--rule)', tooltip: 'Connection lost', speaking: false };
        }
        const view = { whiteboard: 'Whiteboard', code: 'Code editor', split: 'Split view' }[p?.view];
        const status = p?.speaking ? 'Speaking' : p?.idle ? 'Idle' : '';
        return {
            ring: p?.speaking ? '#F23B13' : p?.idle ? '#D97706' : 'var(--ink)',
            tooltip: [status, view].filter(Boolean).join(' · ') || 'In the room',
            speaking: Boolean(p?.speaking),
        };
    };

    const follow = id => {
        if (id === user?._id) return peopleDialog.current?.showModal();
        if (peopleDialog.current?.open) peopleDialog.current.close();
        if (followingId !== id) setActiveView(presenceMap[id]?.view === 'code' ? 'code' : 'whiteboard');
        setFollowingId(prev => prev === id ? null : id);
    };

    const commitRoomTitle = useCallback(async () => {
        setIsEditingTitle(false);
        const trimmed = customTitle.trim();
        if (!trimmed || trimmed === room?.name) {
            setCustomTitle(room?.name || '');
            return;
        }
        try {
            const { data } = await api.patch(`/rooms/${roomId}`, { name: trimmed });
            const nextName = data?.room?.name || trimmed;
            setRoom(prev => prev && ({ ...prev, name: nextName }));
            setCustomTitle(nextName);
            addToast('Room title updated.');
        } catch (err) {
            setCustomTitle(room?.name || '');
            addToast(err.response?.data?.message || 'Could not rename room.', 'error');
        }
    }, [customTitle, room?.name, roomId, addToast]);

    const handleSplitMouseDown = (e) => {
        e.preventDefault();
        const container = workspacePaneRef.current;
        if (!container) return;
        const rect = container.getBoundingClientRect();
        setIsDraggingSplit(true);

        const onMouseMove = (moveEvent) => {
            const pct = ((moveEvent.clientX - rect.left) / Math.max(1, rect.width)) * 100;
            setSplitRatio(Math.max(25, Math.min(75, pct)));
        };
        const onMouseUp = () => {
            setIsDraggingSplit(false);
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        };
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    };

    /* ═══ LOADING ═══ */
    if (loading) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                    <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: 'var(--voxa-coral-soft)', color: 'var(--voxa-coral)', border: '1.5px solid #0C0C0E', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Sparkles size={20} />
                    </div>
                    <p role="status" style={{ fontSize: '13px', fontFamily: 'var(--font-mono)', color: t.text3 }}>Opening studio room…</p>
                </div>
            </div>
        );
    }

    /* ═══ ERROR ═══ */
    if (error) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
                <div style={{ maxWidth: '380px', textAlign: 'center', padding: '40px', borderRadius: '14px', border: '2px solid #0C0C0E', boxShadow: '5px 5px 0 #0C0C0E', backgroundColor: t.surface }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: 'var(--color-bad-soft)', border: '1.5px solid var(--color-bad)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', color: 'var(--color-bad)' }}>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h2 style={{ fontSize: '24px', fontFamily: 'var(--font-poster)', textTransform: 'uppercase', color: '#0C0C0E', marginBottom: '8px' }}>Room unavailable</h2>
                    <p style={{ fontSize: '14px', color: t.text3, marginBottom: '24px' }}>{error}</p>
                    <button onClick={() => navigate('/dashboard')} className="primary-action" style={{ padding: '12px 24px', borderRadius: '999px', border: '1.5px solid #0C0C0E', background: '#F23B13', color: '#FAF4EC', fontWeight: 700, fontSize: '14px', cursor: 'pointer' }}>
                        Back to Dashboard
                    </button>
                </div>
            </div>
        );
    }

    const host = room?.host?._id === user?._id && Boolean(user?._id);
    const readOnly = room?.host?._id !== user?._id && room?.participantRoles?.[user?._id] === 'viewer';
    const displayRoomName = customTitle || room?.name || 'Untitled Room';
    const isSplit = activeView === 'split';

    /* ═══ MAIN ROOM ═══ */
    return (
        <div
            ref={mainPanelRef}
            className="voxa-studio"
            data-dark={isDarkMode}
            data-mode={presenting ? 'present' : focused ? 'focus' : 'work'}
            data-lenis-prevent
            style={{ position: 'fixed', inset: 0, overflow: 'hidden', color: t.text1, display: 'flex', backgroundColor: t.bg }}
        >

            {/* ═══════════════ WORKSPACE CANVAS & CODE LAYER (Z-INDEX 0) ═══════════════ */}
            <div
                ref={workspacePaneRef}
                className={`studio-workspace ${isSplit ? 'is-split' : ''}`}
                style={{
                    position: 'absolute',
                    inset: 'var(--head) 0 0',
                    zIndex: 0,
                    right: isSidebarOpen && !compact && !isFullscreen && !isMobile ? `min(${sidebarWidth}px, 44vw)` : 0,
                    display: 'flex',
                    flexDirection: 'row',
                    transition: isDraggingSplit ? 'none' : 'right 0.3s cubic-bezier(0.16,1,0.3,1)',
                }}
            >
                <div
                    style={{
                        display: (activeView === 'whiteboard' || isSplit) ? 'block' : 'none',
                        position: 'relative',
                        width: isSplit ? `${splitRatio}%` : '100%',
                        height: '100%',
                        minWidth: 0,
                        flexShrink: 0,
                    }}
                >
                    <Whiteboard
                        presenting={presenting}
                        onTogglePresentation={togglePresentation}
                        modeActive={compact}
                        threads={isFullscreen ? undefined : threads}
                        readOnly={readOnly}
                        onError={message => addToast(message, 'error')}
                        active={activeView === 'whiteboard' || isSplit}
                        roomId={roomId}
                        followingId={followingId}
                        presence={presenceMap}
                        initialData={room}
                        isDarkMode={isDarkMode}
                        onToggleTheme={toggleTheme}
                        onOpenShortcuts={() => setIsShortcutsOpen(true)}
                    />
                </div>

                {isSplit && (
                    <div
                        role="separator"
                        aria-orientation="vertical"
                        aria-label="Resize whiteboard and code panels"
                        data-testid="split-pane-divider"
                        data-dragging={isDraggingSplit}
                        title="Drag or use arrow keys to resize · Enter or double click to reset"
                        className="studio-split-divider"
                        onPointerDown={e => {
                            if (e.pointerType === 'mouse') return;
                            e.preventDefault();
                            e.currentTarget.setPointerCapture(e.pointerId);
                            setIsDraggingSplit(true);
                        }}
                        onPointerMove={e => {
                            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                            const rect = workspacePaneRef.current.getBoundingClientRect();
                            setSplitRatio(Math.max(25, Math.min(75, (e.clientX - rect.left) * 100 / Math.max(1, rect.width))));
                        }}
                        onLostPointerCapture={() => setIsDraggingSplit(false)}
                        tabIndex={0}
                        aria-valuemin={25} aria-valuemax={75} aria-valuenow={Math.round(splitRatio)}
                        onKeyDown={e => {
                            const next = { ArrowLeft: splitRatio - 5, ArrowRight: splitRatio + 5, Home: 25, End: 75, Enter: 50 }[e.key];
                            if (typeof next !== 'number') return;
                            e.preventDefault();
                            setSplitRatio(Math.min(75, Math.max(25, next)));
                        }}
                        onMouseDown={handleSplitMouseDown}
                        onDoubleClick={() => setSplitRatio(50)}
                    >
                        <span className="studio-split-grip" />
                    </div>
                )}

                <div
                    style={{
                        display: (activeView === 'code' || isSplit) ? 'block' : 'none',
                        flex: 1,
                        width: isSplit ? `${100 - splitRatio}%` : '100%',
                        height: '100%',
                        minWidth: 0,
                        padding: 0,
                        boxSizing: 'border-box',
                    }}
                >
                    <div style={{ width: '100%', height: '100%', overflow: 'hidden' }}>
                        {editorOpened && (
                            <Suspense fallback={<p role="status" style={{ padding: 24, fontFamily: 'var(--font-mono)', fontSize: 13 }}>Opening editor…</p>}>
                                <CodeEditor
                                    threads={isFullscreen ? undefined : threads}
                                    onDiscuss={isFullscreen ? undefined : discussSelection}
                                    key={readOnly ? 'viewer' : 'editor'}
                                    readOnly={readOnly}
                                    roomId={roomId}
                                    userName={user?.name}
                                    initialData={room}
                                    user={user}
                                    isDarkMode={isDarkMode}
                                />
                            </Suspense>
                        )}
                    </div>
                </div>
            </div>

            {/* ═══════════════ TOP NAVIGATION APP SHELL (Z-INDEX 10) ═══════════════ */}
            {compact && <div className="mode-strip">
                <strong>{presenting ? 'Presenting' : 'Focus'}</strong>
                <span>{presenting ? 'Teammates can follow your view' : displayRoomName}</span>
                <button type="button" onClick={toggleMute} aria-label={voiceError ? 'Retry microphone access' : isMuted ? 'Unmute microphone' : 'Mute microphone'}>
                    {isMuted ? <MicOff size={16} /> : <Mic size={16} />}
                </button>
                <button type="button" aria-label="Open commands" title="Commands (Ctrl+K)" onClick={() => setIsCommandPaletteOpen(true)}>
                    <Command size={16} />
                </button>
                <button type="button" onClick={presenting ? togglePresentation : () => setFocused(false)}>
                    {presenting ? 'End presentation' : 'Exit focus'} <X size={14} />
                </button>
            </div>}
            <header className="studio-head">
                <div className="studio-id">
                    <button className="studio-home" title="Back to dashboard" aria-label="Back to dashboard" onClick={() => navigate('/dashboard')}>
                        <BrutalistMark size={32} color="#0c0c0e" />
                    </button>
                    <div className="studio-id-meta">
                        <div className="studio-title-row">
                            {isEditingTitle && host ? (
                                <input
                                    autoFocus
                                    aria-label="Room title"
                                    className="studio-title-input"
                                    value={customTitle}
                                    maxLength={80}
                                    onChange={(e) => setCustomTitle(e.target.value)}
                                    onBlur={commitRoomTitle}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            commitRoomTitle();
                                        } else if (e.key === 'Escape') {
                                            setCustomTitle(room?.name || '');
                                            setIsEditingTitle(false);
                                        }
                                    }}
                                />
                            ) : (
                                <>
                                    <h1
                                        title={displayRoomName}
                                        onDoubleClick={() => host && setIsEditingTitle(true)}
                                    >
                                        {displayRoomName}
                                    </h1>
                                    {host && (
                                        <button
                                            type="button"
                                            className="studio-title-edit-btn"
                                            title="Rename room title"
                                            aria-label="Rename room title"
                                            onClick={() => setIsEditingTitle(true)}
                                        >
                                            <Edit3 size={12} />
                                        </button>
                                    )}
                                </>
                            )}
                        </div>
                        <div className="studio-status-row">
                            <button
                                type="button"
                                className="studio-code-pill"
                                title="Copy room invite link"
                                onClick={copyQuickInvite}
                            >
                                {copiedCodePill ? <Check size={11} /> : <Copy size={11} />}
                                <span>{room?.roomId}</span>
                            </button>
                            <span
                                className="studio-sync-status"
                                title={`Status: ${connectionStatus}`}
                                aria-label={`Status: ${connectionStatus}`}
                                data-status={connectionStatus}
                            >
                                {connectionStatus}{readOnly && ' · View only'}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Panel Mode Switcher: Whiteboard / Split / Code */}
                <div className="studio-views" role="group" aria-label="Workspace view">
                    <button type="button" aria-pressed={activeView === 'whiteboard'} onClick={() => switchView('whiteboard')} title="Whiteboard (Alt+1)">
                        <PenLine size={15} /> Whiteboard
                    </button>
                    {!isMobile && (
                        <button type="button" aria-pressed={activeView === 'split'} onClick={() => switchView('split')}
                            onFocus={prepareEditor} onPointerEnter={prepareEditor} title="Split view (Alt+2)">
                            <Columns2 size={15} /> Split
                        </button>
                    )}
                    <button type="button" aria-pressed={activeView === 'code'} onClick={() => switchView('code')}
                        onFocus={prepareEditor} onPointerEnter={prepareEditor} title="Code (Alt+3)">
                        <Code2 size={16} /> Code
                    </button>
                </div>

                {/* Live Collaborator Stack + Invite */}
                <div className="studio-team">
                    <div className="studio-peers">
                        {room?.participants?.slice(0, 4).map(p => {
                            const presence = getPresenceInfo(p._id);
                            return (
                                <button
                                    type="button"
                                    key={p._id}
                                    data-speaking={presence.speaking}
                                    style={{ borderColor: presence.ring }}
                                    title={`${p.name} · ${presence.tooltip}`}
                                    aria-label={p._id === user?._id ? 'View room participants' : `${followingId === p._id ? 'Stop following' : 'Follow'} ${p.name} · ${presence.tooltip}`}
                                    aria-pressed={p._id === user?._id ? undefined : followingId === p._id}
                                    onClick={() => follow(p._id)}
                                >
                                    <img
                                        alt={p.name}
                                        src={p.avatar || `data:image/svg+xml,${encodeURIComponent(
                                            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><text x="16" y="21" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="bold">' +
                                            (p.name || '?').charAt(0).toUpperCase().replace(/[<>&]/g, '?') + '</text></svg>'
                                        )}`}
                                    />
                                    {presence.speaking && <AudioLines size={14} />}
                                </button>
                            );
                        })}
                    </div>
                    <button type="button" className="studio-roll" aria-haspopup="dialog"
                        title="People in this room" aria-label="People in this room" onClick={() => peopleDialog.current.showModal()}>
                        <Users size={16} /> {room?.participants?.length ?? 0}
                    </button>
                    <button
                        type="button"
                        className="studio-invite"
                        onClick={async () => {
                            if (host) return setSharing(true);
                            await copyQuickInvite();
                        }}
                    >
                        <Copy size={14} /> Invite
                    </button>
                </div>

                {/* Studio Actions */}
                <div className="studio-actions">
                    <button type="button" title="Commands (Ctrl+K)" onClick={() => setIsCommandPaletteOpen(true)}>
                        <Command size={16} /><kbd>K</kbd>
                    </button>
                    <button
                        type="button"
                        onClick={toggleMute}
                        aria-label={voiceError ? 'Retry microphone access' : isMuted ? 'Unmute microphone' : 'Mute microphone'}
                        aria-keyshortcuts="Shift+M"
                        title={voiceError || (isMuted ? 'Unmute (Shift+M)' : 'Mute (Shift+M)')}
                        className={`studio-mic-btn ${isMuted ? 'sound-off' : 'sound-on'}`}
                        data-speaking={!isMuted && isSpeaking}
                        style={{ '--mic-level': Math.round(audioLevel * 100) + '%' }}
                    >
                        {isMuted ? <MicOff /> : <Mic />}
                        <span className="studio-audio" aria-hidden="true">
                            {[.4, .7, 1, .55, .8, .45, .3].map((scale, index) => (
                                <i key={index} style={{ transform: `scaleY(${isMuted ? .12 : .15 + scale * Math.min(1, audioLevel * 2)})` }} />
                            ))}
                        </span>
                        {!isMuted && (
                            <span
                                className="studio-mic-meter"
                                aria-hidden="true"
                                style={{ transform: `scaleY(${Math.max(0.2, audioLevel)})` }}
                            />
                        )}
                        {peers.length > 0 && <small className="studio-voice-peers" title={`${peers.length} voice peer(s)`}>{peers.length}</small>}
                    </button>
                    <button
                        type="button"
                        onClick={toggleLoopback}
                        aria-pressed={loopbackActive}
                        title={loopbackActive ? 'Stop Mic Test (Loopback)' : 'Test Mic (Loopback)'}
                    >
                        <Headphones />
                    </button>
                    <button
                        type="button"
                        className="studio-desktop-only"
                        onClick={() => setIsShortcutsOpen(prev => !prev)}
                        aria-pressed={isShortcutsOpen}
                        title="Keyboard Shortcuts (?)"
                    >
                        <Keyboard />
                    </button>
                    <button type="button" className="studio-desktop-only" onClick={() => setFocused(true)} title="Focus mode (Shift+F)" aria-label="Enter focus mode"><Focus /></button>
                    <button type="button" className="studio-desktop-only" onClick={toggleFullscreen} title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}>
                        {isFullscreen ? <Minimize2 /> : <Maximize2 />}
                    </button>
                    {!isFullscreen && (
                        <button
                            type="button"
                            className="studio-chat-toggle"
                            aria-label={isSidebarOpen ? "Hide chat" : "Show chat"}
                            onClick={() => { setUnread(0); setIsSidebarOpen(!isSidebarOpen); }}
                            aria-expanded={isSidebarOpen}
                            title={isSidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
                        >
                            {isSidebarOpen ? <PanelRightClose /> : <PanelRightOpen />}
                            {!isSidebarOpen && unread > 0 && (
                                <small aria-label={`${unread} unread messages`}>{unread > 99 ? '99+' : unread}</small>
                            )}
                        </button>
                    )}
                    <button type="button" onClick={() => navigate('/dashboard')} className="studio-exit" title="Leave Room">
                        <LogOut />
                    </button>
                </div>
            </header>

            <dialog ref={peopleDialog} className="studio-people" aria-labelledby="people-title"
                onKeyDown={e => e.stopPropagation()}>
                <header>
                    <h2 id="people-title">In the <em>room</em></h2>
                    <button type="button" aria-label="Close participant list" onClick={() => peopleDialog.current.close()}><X size={20} /></button>
                </header>
                <p>Follow someone to see their part of the board or switch to their editor.</p>
                <ul>
                    {room?.participants?.map(p => {
                        const status = getPresenceInfo(p._id);
                        const watching = p._id === followingId;
                        return (
                            <li key={p._id} data-following={watching}>
                                <span className="studio-initial" aria-hidden="true">
                                    {status.speaking ? <AudioLines size={20} /> : (p.name || '?')[0].toUpperCase()}
                                </span>
                                <div><strong>{p.name}</strong><small>{status.tooltip}</small></div>
                                {p._id === user?._id ? <span>You</span> :
                                    <button type="button" onClick={() => follow(p._id)} aria-pressed={watching}
                                        aria-label={`${watching ? 'Stop following' : 'Follow'} ${p.name}`}>
                                        {watching ? <EyeOff size={14} /> : <MousePointer2 size={14} />}
                                        {watching ? 'Stop' : 'Follow'}
                                    </button>}
                            </li>
                        );
                    })}
                </ul>
            </dialog>

            {followingId && (
                <button type="button" className="studio-follow" onClick={() => setFollowingId(null)} title="Stop Following">
                    Following {room?.participants?.find(p => p._id === followingId)?.name} <EyeOff size={15} />
                </button>
            )}

            {/* ═══════════════ RESIZABLE SIDEBAR (Z-INDEX 20/40) ═══════════════ */}
            {!isFullscreen && (
                <>
                    {!compact && isMobile && isSidebarOpen && (
                        <div
                            style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(12,12,14,0.5)', zIndex: 35, backdropFilter: 'blur(2px)' }}
                            onClick={() => setIsSidebarOpen(false)}
                        />
                    )}
                    <div
                        className="studio-side-pane"
                        style={{
                            position: isMobile ? 'fixed' : 'absolute', top: isMobile ? 0 : 'var(--head)', right: 0, bottom: 0,
                            width: isSidebarOpen ? (isMobile ? '90%' : `min(${sidebarWidth}px, 44vw)`) : '0px',
                            maxWidth: isMobile ? '400px' : 'none',
                            borderLeft: isSidebarOpen ? `1px solid ${t.border}` : 'none',
                            backgroundColor: t.bg, zIndex: isMobile ? 40 : 20,
                            display: 'flex', flexDirection: 'column',
                            transition: isSidebarOpen ? (isMobile ? 'transform 0.3s cubic-bezier(0.16,1,0.3,1)' : 'none') : 'width 0.3s cubic-bezier(0.16,1,0.3,1), transform 0.3s cubic-bezier(0.16,1,0.3,1)',
                            transform: (isMobile && !isSidebarOpen) ? 'translateX(100%)' : 'translateX(0)',
                            overflow: 'hidden',
                        }}
                    >
                        {isSidebarOpen && (
                            <>
                                {!isMobile && (
                                    <div
                                        data-testid="sidebar-resize-handle"
                                        title="Double click to reset"
                                        style={{ position: 'absolute', top: 0, bottom: 0, left: '-4px', width: '8px', cursor: 'col-resize', zIndex: 30 }}
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                            const startX = e.clientX;
                                            const startWidth = sidebarWidth;
                                            const onMouseMove = (moveEvent) => {
                                                const deltaX = startX - moveEvent.clientX;
                                                setSidebarWidth(Math.max(260, Math.min(500, startWidth + deltaX)));
                                            };
                                            const onMouseUp = () => {
                                                document.removeEventListener('mousemove', onMouseMove);
                                                document.removeEventListener('mouseup', onMouseUp);
                                            };
                                            document.addEventListener('mousemove', onMouseMove);
                                            document.addEventListener('mouseup', onMouseUp);
                                        }}
                                        onDoubleClick={() => setSidebarWidth(320)}
                                    />
                                )}

                                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                                    <Chat key={threads.thread?.objectId ? 'thread-' + threads.thread.objectId : 'room'}
                                        threads={threads} draft={threads.thread?.draft || draft} snippetDraft={snippetDraft} onSnippetAdded={setSnippetDraft}
                                        onClose={() => setIsSidebarOpen(false)} roomId={roomId} user={user} isDarkMode={isDarkMode} t={t} />
                                </div>
                            </>
                        )}
                    </div>
                </>
            )}

            {/* ═══════════════ KEYBOARD SHORTCUTS OVERLAY ═══════════════ */}
            {isShortcutsOpen && (
                <div
                    className="studio-shortcuts-backdrop"
                    onClick={(e) => { if (e.target === e.currentTarget) setIsShortcutsOpen(false); }}
                >
                    <div className="studio-shortcuts-modal" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
                        <div className="studio-shortcuts-head">
                            <div>
                                <span className="sharing-kicker">STUDIO HOTKEYS</span>
                                <h2 id="shortcuts-title">Keyboard <em>shortcuts.</em></h2>
                            </div>
                            <button
                                type="button"
                                className="sharing-close"
                                aria-label="Close keyboard shortcuts"
                                onClick={() => setIsShortcutsOpen(false)}
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <div className="studio-shortcuts-grid">
                            {SHORTCUT_GROUPS.map(group => (
                                <div key={group.title} className="studio-shortcuts-col">
                                    <h3>{group.title}</h3>
                                    <ul>
                                        {group.items.map(item => (
                                            <li key={item.label}>
                                                <span>{item.label}</span>
                                                <div className="studio-shortcuts-keys">
                                                    {item.keys.map((k, idx) => <kbd key={idx}>{k}</kbd>)}
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* ═══════════════ TOAST NOTIFICATIONS (Z-INDEX 50) ═══════════════ */}
            <div className="studio-toasts" aria-live="polite">
                {toasts.map(toast => (
                    <div key={toast.id} className="studio-toast" data-type={toast.type}>
                        {toast.message}
                    </div>
                ))}
            </div>

            {sharing && host && <RoomSharing room={room} onClose={() => setSharing(false)} />}
            <CommandPalette
                readOnly={readOnly} mobile={isMobile} focused={focused} presenting={presenting}
                fullscreen={isFullscreen} sidebar={isSidebarOpen && !compact} muted={isMuted} recent={recent}
                isOpen={isCommandPaletteOpen}
                onClose={() => setIsCommandPaletteOpen(false)}
                onExecute={handleExecuteCommand}
            />

            {/* Audio Streams */}
            {peers.map((peerObj) => (
                <Audio key={peerObj.peerID} stream={peerObj.remoteStream} />
            ))}
        </div>
    );
};

const Audio = ({ stream }) => {
    const audioRef = useRef();
    useEffect(() => {
        const audio = audioRef.current;
        audio.srcObject = stream ?? null;
        return () => { audio.srcObject = null; };
    }, [stream]);
    return <audio ref={audioRef} autoPlay playsInline />;
};

export default Room;
