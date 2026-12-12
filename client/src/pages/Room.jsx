import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { getRoom } from '../services/api';
import socket, { connectSocket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import Whiteboard from '../components/Whiteboard';
import CodeEditor from '../components/CodeEditor';
import Chat from '../components/Chat';
import CommandPalette from '../components/CommandPalette';
import useVoiceChat from '../hooks/useVoiceChat';
import { Mic, MicOff, Copy, Check, LogOut, Users, Crown, Sparkles, PenLine, Code2, Maximize2, Minimize2, PanelRightClose, PanelRightOpen, Share2, Eye, EyeOff, Headphones, AudioLines, Volume2 } from 'lucide-react';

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

/* ──────────────────────────────────────────────
   MAIN ROOM COMPONENT
   ────────────────────────────────────────────── */
const Room = () => {
    const { roomId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [room, setRoom] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeView, setActiveView] = useState('whiteboard');
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [toasts, setToasts] = useState([]);
    const [connectionStatus, setConnectionStatus] = useState('connecting');
    const [followingId, setFollowingId] = useState(null);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const [isDarkMode, setIsDarkMode] = useState(false);

    // ── Presence Awareness ──
    const [presenceMap, setPresenceMap] = useState({}); // userId → { view, speaking, lastActivity }
    const idleTimerRef = useRef(null);
    const IDLE_TIMEOUT_MS = 2 * 60 * 1000; // 2 minutes

    const t = getTokens(isDarkMode);

    const mainPanelRef = useRef(null);
    const notifiedUsersRef = useRef(new Set());

    const { peers, isMuted, toggleMute, loopbackActive, toggleLoopback } = useVoiceChat(roomId, user, socket);

    const [sidebarWidth, setSidebarWidth] = useState(() => {
        const saved = localStorage.getItem(`room-sidebar-width-${roomId}`);
        return saved ? parseInt(saved, 10) : 320;
    });
    const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
        const saved = localStorage.getItem(`room-sidebar-open-${roomId}`);
        return saved !== 'false';
    });
    const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

    const addToast = useCallback((message, type = 'info') => {
        const id = Date.now() + Math.random();
        setToasts(prev => [...prev, { id, message, type }]);
        setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
    }, []);

    const toggleFullscreen = () => {
        if (!mainPanelRef.current) return;
        if (!document.fullscreenElement) {
            mainPanelRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => { });
        } else {
            document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => { });
        }
    };

    useEffect(() => {
        const onChange = () => setIsFullscreen(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', onChange);
        return () => document.removeEventListener('fullscreenchange', onChange);
    }, []);

    useEffect(() => {
        const onResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        localStorage.setItem(`room-sidebar-width-${roomId}`, sidebarWidth);
        localStorage.setItem(`room-sidebar-open-${roomId}`, isSidebarOpen);
    }, [sidebarWidth, isSidebarOpen, roomId]);

    // Command Palette Keyboard Shortcut
    useEffect(() => {
        const down = (e) => {
            if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                setIsCommandPaletteOpen((open) => !open);
            }
        };
        document.addEventListener('keydown', down);
        return () => document.removeEventListener('keydown', down);
    }, []);

    const handleExecuteCommand = (commandId) => {
        // We broadcast an event on the window object so that child components
        // like Whiteboard can listen for specific command intents natively.
        window.dispatchEvent(new CustomEvent('voxa-command', { detail: { commandId } }));

        // Handle generic/global commands here
        switch (commandId) {
            case 'action-sidebar':
                setIsSidebarOpen(prev => !prev);
                break;
            case 'action-leave':
                navigate('/dashboard');
                break;
            default:
                break;
        }
    };

    /* ── Room data & socket logic ── */
    useEffect(() => {
        const fetchRoom = async () => {
            try { const data = await getRoom(roomId); setRoom(data); }
            catch (err) { setError(err.response?.data?.message || 'Failed to fetch room'); }
            finally { setLoading(false); }
        };
        if (roomId) fetchRoom();
    }, [roomId]);

    useEffect(() => {
        if (!user || !room) return;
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
            setRoom(prev => {
                if (!prev) return prev;
                const p = prev.participants.find(part => part._id === data._id || (data.socketId && part.socketId === data.socketId));
                if (p) {
                    if (notifiedUsersRef.current.has(p._id)) {
                        notifiedUsersRef.current.delete(p._id);
                        addToast(`${p.name} left the room`);
                    }
                } else if (data.name && notifiedUsersRef.current.has(data._id)) {
                    notifiedUsersRef.current.delete(data._id);
                    addToast(`${data.name} left the room`);
                }
                return { ...prev, participants: prev.participants.filter(part => part._id !== data._id && part.socketId !== data.socketId) };
            });
        };
        const handleConnect = () => {
            setConnectionStatus('connected');
            socket.emit('join-room', { roomId });
        };
        const handleDisconnect = () => setConnectionStatus('offline');
        const handleSocketError = (payload) => {
            if (payload?.message) addToast(payload.message, 'error');
        };
        const handleRateLimited = (payload) => {
            if (payload?.event === 'chat') addToast('Too many chat messages. Slow down.', 'warning');
        };

        connectSocket();
        if (socket.connected) handleConnect();

        socket.on('connect', handleConnect);
        socket.on('disconnect', handleDisconnect);
        socket.on('user-joined', onUserJoined);
        socket.on('user-left', onUserLeft);
        socket.on('error-message', handleSocketError);
        socket.on('rate-limited', handleRateLimited);
        socket.io?.on('reconnect_attempt', () => setConnectionStatus('reconnecting'));

        return () => {
            socket.emit('leave-room', { roomId });
            socket.off('connect', handleConnect);
            socket.off('disconnect', handleDisconnect);
            socket.off('user-joined', onUserJoined);
            socket.off('user-left', onUserLeft);
            socket.off('error-message', handleSocketError);
            socket.off('rate-limited', handleRateLimited);
            socket.disconnect();
        };
    }, [roomId, user, room?._id]);

    useEffect(() => {
        const handler = (data) => setActiveView(data.view);
        socket.on('view-change', handler);
        return () => socket.off('view-change', handler);
    }, []);

    useEffect(() => {
        const onThemeToggle = (darkMode) => setIsDarkMode(darkMode);
        socket.on('toggle-theme', onThemeToggle);
        return () => socket.off('toggle-theme', onThemeToggle);
    }, []);

    // ── Presence: listen for updates from other users ──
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
            setPresenceMap(prev => ({ ...prev, ...map }));
        };
        socket.on('presence-update', handlePresenceUpdate);
        socket.on('presence-sync', handlePresenceSync);
        return () => {
            socket.off('presence-update', handlePresenceUpdate);
            socket.off('presence-sync', handlePresenceSync);
        };
    }, []);

    // ── Presence: broadcast own state + idle detection ──
    const broadcastPresence = useCallback((overrides = {}) => {
        socket.emit('presence-update', {
            roomId,
            view: activeView,
            speaking: !isMuted,
            ...overrides,
        });
    }, [roomId, activeView, isMuted]);

    // Reset idle timer on user activity
    const resetIdleTimer = useCallback(() => {
        if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
        broadcastPresence({ idle: false });
        idleTimerRef.current = setTimeout(() => {
            broadcastPresence({ idle: true });
        }, IDLE_TIMEOUT_MS);
    }, [broadcastPresence]);

    useEffect(() => {
        const events = ['mousemove', 'keydown', 'mousedown', 'touchstart'];
        events.forEach(ev => window.addEventListener(ev, resetIdleTimer, { passive: true }));
        resetIdleTimer(); // Start timer
        return () => {
            events.forEach(ev => window.removeEventListener(ev, resetIdleTimer));
            if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
        };
    }, [resetIdleTimer]);

    // Broadcast presence when view or mute changes
    useEffect(() => {
        broadcastPresence();
    }, [activeView, isMuted, broadcastPresence]);

    const toggleTheme = () => {
        const newMode = !isDarkMode;
        setIsDarkMode(newMode);
        socket.emit('toggle-theme', { roomId, darkMode: newMode });
    };

    const switchView = (view) => {
        setActiveView(view);
        socket.emit('view-change', { roomId, view });
    };

    // ── Presence helper: get ring color and tooltip for a participant ──
    const getPresenceInfo = (participantId) => {
        const p = presenceMap[participantId];
        if (!p) return { ring: 'var(--border)', tooltip: 'Offline', glow: 'none' };
        if (p.idle) return { ring: 'var(--voxa-yellow)', tooltip: 'Idle', glow: 'none' };
        if (p.speaking) return { ring: 'var(--voxa-coral)', tooltip: `Speaking • ${p.view === 'code' ? 'Code Editor' : 'Whiteboard'}`, glow: 'none' };
        if (p.view === 'code') return { ring: 'var(--voxa-blue)', tooltip: 'Code Editor', glow: 'none' };
        return { ring: 'var(--voxa-green)', tooltip: 'Whiteboard', glow: 'none' };
    };

    /* ═══ LOADING ═══ */
    if (loading) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                    <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: 'var(--voxa-coral-soft)', color: 'var(--voxa-coral)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Sparkles size={20} />
                    </div>
                    <p style={{ fontSize: '13px', color: t.text3 }}>Opening room…</p>
                </div>
            </div>
        );
    }

    /* ═══ ERROR ═══ */
    if (error) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
                <div style={{ maxWidth: '380px', textAlign: 'center', padding: '40px', borderRadius: '8px', border: `1px solid ${t.border}`, backgroundColor: t.surface }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: 'var(--color-bad-soft)', border: '1px solid var(--color-bad)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', color: 'var(--color-bad)' }}>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-bad)', marginBottom: '8px' }}>Room unavailable</h2>
                    <p style={{ fontSize: '14px', color: t.text3, marginBottom: '24px' }}>{error}</p>
                    <button onClick={() => navigate('/dashboard')} className="primary-action" style={{ padding: '12px 24px', borderRadius: t.r10, border: 'none', background: t.gradient, color: 'white', fontWeight: 600, fontSize: '14px', cursor: 'pointer' }}>
                        Back to Dashboard
                    </button>
                </div>
            </div>
        );
    }

    /* ═══ MAIN ROOM ═══ */
    return (
        <div
            ref={mainPanelRef}
            data-lenis-prevent
            style={{ position: 'fixed', inset: 0, overflow: 'hidden', color: t.text1, display: 'flex', backgroundColor: t.bg }}
        >

            {/* ═══════════════ CANVAS LAYER (Z-INDEX 0) ═══════════════ */}
            <div
                style={{
                    position: 'absolute', inset: 0, zIndex: 0,
                    right: isSidebarOpen && !isFullscreen && !isMobile ? `${sidebarWidth}px` : 0,
                    transition: 'right 0.3s cubic-bezier(0.16,1,0.3,1)',
                }}
            >
                <div style={{ display: activeView === 'whiteboard' ? 'block' : 'none', width: '100%', height: '100%' }}>
                    <Whiteboard roomId={roomId} followingId={followingId} initialData={room} isDarkMode={isDarkMode} onToggleTheme={toggleTheme} />
                </div>
                <div style={{ display: activeView === 'code' ? 'block' : 'none', width: '100%', height: '100%', padding: '60px 16px 16px 16px', boxSizing: 'border-box' }}>
                    <div style={{ width: '100%', height: '100%', borderRadius: t.r12, overflow: 'hidden', border: `1px solid ${t.border}` }}>
                        <CodeEditor roomId={roomId} userName={user?.name} initialData={room} user={user} />
                    </div>
                </div>
            </div>

            {/* ═══════════════ TOP NAVIGATION APP SHELL (Z-INDEX 10) ═══════════════ */}
            <header
                style={{
                    position: 'absolute', top: 0, left: 0, right: isSidebarOpen && !isFullscreen && !isMobile ? `${sidebarWidth}px` : 0,
                    height: '56px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '0 16px', pointerEvents: 'none', zIndex: 10,
                    transition: 'right 0.3s cubic-bezier(0.16,1,0.3,1)',
                }}
            >
                {/* Left: Project Info & Views - Slid in from Left */}
                <div
                    style={{ display: 'flex', alignItems: 'center', gap: '16px', pointerEvents: 'auto' }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '6px 12px', backgroundColor: t.surface, backdropFilter: 'blur(12px)', borderRadius: t.r10, border: `1px solid ${t.borderHover}`, boxShadow: t.panelShadow }}>
                        <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: t.gradient, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Sparkles size={14} color="white" />
                        </div>
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <h1 style={{ fontSize: '13px', fontWeight: 600, color: t.text1, lineHeight: 1.2 }}>{room?.name}</h1>
                                <div title={`Status: ${connectionStatus}`} style={{
                                    width: '8px', height: '8px', borderRadius: '50%',
                                    backgroundColor: connectionStatus === 'connected' ? 'var(--color-ok)' : connectionStatus === 'reconnecting' ? 'var(--color-accent)' : 'var(--color-bad)',
                                    boxShadow: 'none'
                                }} />
                            </div>
                            <div style={{ fontSize: '11px', color: t.text3 }}>Room: {room?.roomId}</div>
                        </div>
                    </div>

                    {/* View Switcher inline */}
                    <div style={{ display: 'flex', gap: '2px', backgroundColor: t.surface, backdropFilter: 'blur(12px)', padding: '4px', borderRadius: t.r10, border: `1px solid ${t.borderHover}`, boxShadow: t.panelShadow }}>
                        {[
                            { id: 'whiteboard', label: 'Whiteboard', icon: PenLine, activeColor: t.accent, activeBg: t.accentDim },
                            { id: 'code', label: 'Code', icon: Code2, activeColor: isDarkMode ? '#34D399' : '#047857', activeBg: isDarkMode ? 'rgba(52,211,153,0.14)' : 'rgba(4,120,87,0.1)' },
                        ].map(tab => (
                            <button key={tab.id} onClick={() => switchView(tab.id)} style={{
                                display: 'flex', alignItems: 'center', gap: '6px',
                                padding: '6px 12px', borderRadius: '6px', border: 'none', cursor: 'pointer',
                                fontSize: '12px', fontWeight: 500, transition: 'all 0.15s',
                                backgroundColor: activeView === tab.id ? tab.activeBg : 'transparent',
                                color: activeView === tab.id ? tab.activeColor : t.text3,
                            }}>
                                <tab.icon size={13} />
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>
                {/* ═══════════════ CENTER: TOP FLOATING P2P VOICE ISLAND (MOCKUP VISION) ═══════════════ */}
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '2px',
                        pointerEvents: 'auto',
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '4px 12px 4px 10px',
                            backgroundColor: '#0F172A',
                            borderRadius: '24px',
                            border: '1px solid rgba(255, 255, 255, 0.12)',
                            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
                            backdropFilter: 'blur(16px)',
                            color: '#FFFFFF',
                        }}
                    >
                        {/* Status Icon */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', paddingRight: '4px', borderRight: '1px solid rgba(255, 255, 255, 0.12)' }}>
                            <span style={{
                                width: '6px', height: '6px', borderRadius: '50%',
                                backgroundColor: isMuted ? '#EF4444' : '#10B981',
                                boxShadow: isMuted ? 'none' : '0 0 8px #10B981',
                            }} />
                            <AudioLines size={14} color={isMuted ? '#94A3B8' : '#34D399'} />
                        </div>

                        {/* Participant Voice Chips */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {/* You */}
                            <div
                                onClick={toggleMute}
                                title={isMuted ? "You are muted, click to unmute" : "You are speaking live, click to mute"}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    padding: '3px 8px',
                                    borderRadius: '16px',
                                    backgroundColor: isMuted ? 'rgba(239, 68, 68, 0.18)' : 'rgba(16, 185, 129, 0.22)',
                                    border: `1px solid ${isMuted ? 'rgba(239, 68, 68, 0.35)' : 'rgba(16, 185, 129, 0.4)'}`,
                                    cursor: 'pointer',
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    color: isMuted ? '#FCA5A5' : '#6EE7B7',
                                    transition: 'all 0.15s ease',
                                }}
                            >
                                {isMuted ? <MicOff size={11} /> : <Volume2 size={11} />}
                                <span>You</span>
                            </div>

                            {/* Other peers in the room */}
                            {room?.participants?.filter(p => p._id !== user?._id).slice(0, 3).map((p) => {
                                const presence = presenceMap[p._id];
                                const isSpeaking = presence?.speaking && !presence?.idle;
                                return (
                                    <div
                                        key={p._id}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '5px',
                                            padding: '3px 8px',
                                            borderRadius: '16px',
                                            backgroundColor: isSpeaking ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255, 255, 255, 0.06)',
                                            border: `1px solid ${isSpeaking ? 'rgba(56, 189, 248, 0.4)' : 'rgba(255, 255, 255, 0.08)'}`,
                                            fontSize: '11px',
                                            fontWeight: 500,
                                            color: isSpeaking ? '#7DD3FC' : 'rgba(255, 255, 255, 0.75)',
                                            transition: 'all 0.2s ease',
                                        }}
                                    >
                                        {isSpeaking ? (
                                            <Volume2 size={11} style={{ animation: 'pulse 1s infinite' }} />
                                        ) : (
                                            <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: presence?.idle ? '#F59E0B' : '#10B981' }} />
                                        )}
                                        <span>{p.name?.split(' ')[0] || 'Peer'}</span>
                                    </div>
                                );
                            })}

                            {/* Extra peers counter if > 3 */}
                            {room?.participants?.filter(p => p._id !== user?._id).length > 3 && (
                                <span style={{ fontSize: '10px', color: 'rgba(255, 255, 255, 0.45)', paddingLeft: '2px' }}>
                                    +{room.participants.filter(p => p._id !== user?._id).length - 3}
                                </span>
                            )}
                        </div>

                        {/* Loopback Test quick button */}
                        <button
                            onClick={toggleLoopback}
                            title={loopbackActive ? "Stop loopback mic test" : "Test microphone (Loopback)"}
                            style={{
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                padding: '3px',
                                color: loopbackActive ? '#38BDF8' : 'rgba(255, 255, 255, 0.4)',
                                transition: 'color 0.15s ease',
                            }}
                        >
                            <Headphones size={13} />
                        </button>
                    </div>

                    {/* Sublabel matching the mockup */}
                    <span
                        style={{
                            fontSize: '9.5px',
                            fontWeight: 700,
                            letterSpacing: '0.08em',
                            textTransform: 'uppercase',
                            color: 'var(--text-muted)',
                            fontFamily: 'monospace',
                            opacity: 0.85,
                        }}
                    >
                        P2P voice
                    </span>
                </div>

                {/* Right: Collaboration & Actions - Slid in from Right */}
                <div
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', pointerEvents: 'auto' }}
                >

                    {/* Participants Stack with Presence Rings */}
                    <div style={{ display: 'flex', alignItems: 'center', padding: '4px', backgroundColor: t.surface, backdropFilter: 'blur(12px)', borderRadius: '24px', border: `1px solid ${t.borderHover}`, boxShadow: t.panelShadow }}>
                        <div style={{ display: 'flex', alignItems: 'center', paddingLeft: '4px' }}>
                            {room?.participants?.slice(0, 4).map((p, idx) => {
                                const presence = getPresenceInfo(p._id);
                                return (
                                    <div
                                        key={p._id}
                                        style={{ position: 'relative', marginLeft: idx === 0 ? 0 : '-8px', zIndex: 10 - idx, cursor: 'pointer' }}
                                        title={`${p.name} • ${presence.tooltip}`}
                                        onClick={() => p._id !== user?._id && setFollowingId(prev => prev === p._id ? null : p._id)}
                                    >
                                        {/* Presence Ring */}
                                        <div style={{
                                            width: '34px', height: '34px', borderRadius: '50%',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            background: `conic-gradient(${presence.ring} 0deg, ${presence.ring} 360deg)`,
                                            boxShadow: presence.glow,
                                            transition: 'all 0.3s ease',
                                        }}>
                                            <img
                                                src={p.avatar || `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><rect width="28" height="28" rx="14" fill="%2321242c"/><text x="14" y="18" font-family="monospace" font-size="12" fill="%23f3f4f6" text-anchor="middle" font-weight="bold">${encodeURIComponent((p.name || 'U')[0].toUpperCase())}</text></svg>`}
                                                alt={p.name}
                                                style={{
                                                    width: '28px', height: '28px', borderRadius: '50%',
                                                    border: `2px solid ${t.bg}`,
                                                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                                                }}
                                            />
                                        </div>
                                        {/* Speaking indicator pulse */}
                                        {presenceMap[p._id]?.speaking && !presenceMap[p._id]?.idle && (
                                            <div style={{
                                                position: 'absolute', bottom: '-1px', right: '-1px',
                                                width: '10px', height: '10px', borderRadius: '50%',
                                                backgroundColor: 'var(--color-accent)', border: `2px solid ${t.bg}`,
                                                animation: 'presence-pulse 1.5s ease-in-out infinite',
                                            }} />
                                        )}
                                    </div>
                                );
                            })}
                            {room?.participants?.length > 4 && (
                                <div style={{
                                    width: '34px', height: '34px', borderRadius: '50%',
                                    backgroundColor: t.surfaceHover, border: `2px solid ${t.bg}`,
                                    marginLeft: '-8px', position: 'relative', zIndex: 5,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: '11px', fontWeight: 600, color: t.text2
                                }}>
                                    +{room.participants.length - 4}
                                </div>
                            )}
                        </div>
                        <div style={{ width: '1px', height: '16px', backgroundColor: t.border, margin: '0 8px' }} />
                        <button onClick={() => {
                            const link = `${window.location.origin}/room/${roomId}`;
                            navigator.clipboard.writeText(link);
                            addToast('Invite link copied!');
                        }} style={{
                            display: 'flex', alignItems: 'center', gap: '6px',
                            padding: '6px 14px', borderRadius: '20px', border: 'none', cursor: 'pointer',
                            backgroundColor: 'var(--accent-primary, #2563eb)', color: '#ffffff', fontWeight: 600, fontSize: '12px',
                            boxShadow: '0 2px 8px rgba(37,99,235,0.25)', transition: 'background-color 0.15s',
                        }} className="invite-btn">
                            <Copy size={13} />
                            Invite
                        </button>
                    </div>

                    {/* Window Controls */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', backgroundColor: t.surface, backdropFilter: 'blur(12px)', padding: '4px', borderRadius: t.r10, border: `1px solid ${t.borderHover}`, boxShadow: t.panelShadow }}>
                        {/* Mic */}
                        <button onClick={toggleMute} className={`icon-btn ${isMuted ? 'mic-muted' : 'mic-live'}`} title={isMuted ? "Unmute" : "Mute"}
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: t.r8, cursor: 'pointer', border: 'none', transition: 'all 0.15s' }}>
                            {isMuted ? <MicOff size={14} /> : <Mic size={14} />}
                        </button>

                        {/* Loopback Test */}
                        <button
                            onClick={toggleLoopback}
                            className="icon-btn"
                            title={loopbackActive ? 'Stop Mic Test (Loopback)' : 'Test Mic (Loopback)'}
                            style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                width: '32px', height: '32px', borderRadius: t.r8,
                                cursor: 'pointer', border: 'none', transition: 'all 0.15s',
                                backgroundColor: loopbackActive ? 'var(--color-accent-soft)' : 'transparent',
                                color: loopbackActive ? 'var(--color-accent)' : t.text3,
                                boxShadow: 'none',
                            }}
                        >
                            <Headphones size={14} />
                        </button>

                        <div style={{ width: '1px', height: '16px', backgroundColor: t.border, margin: '0 2px' }} />

                        {/* Fullscreen toggle */}
                        <button onClick={toggleFullscreen} className="icon-btn" title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                            style={{ width: '32px', height: '32px', borderRadius: t.r8, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent', color: t.text3, transition: 'all 0.15s' }}>
                            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                        </button>

                        <div style={{ width: '1px', height: '16px', backgroundColor: t.border, margin: '0 2px' }} />

                        {/* Toggle Sidebar */}
                        <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="icon-btn" title={isSidebarOpen ? "Hide Sidebar" : "Show Sidebar"}
                            style={{ width: '32px', height: '32px', borderRadius: t.r8, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: isSidebarOpen ? t.surfaceHover : 'transparent', color: isSidebarOpen ? t.text1 : t.text3, transition: 'all 0.15s' }}>
                            {isSidebarOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
                        </button>

                        {followingId && (
                            <>
                                <div style={{ width: '1px', height: '16px', backgroundColor: t.border, margin: '0 2px' }} />
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 12px', borderRadius: t.r10, backgroundColor: 'var(--color-cool-soft)', border: '1px solid var(--color-rule-2)' }}>
                                    <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--color-cool)', animation: 'pulse 2s infinite' }} />
                                    <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-cool)' }}>
                                        Following {room?.participants?.find(p => p._id === followingId)?.name}
                                    </span>
                                    <button onClick={() => setFollowingId(null)} title="Stop Following" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted)', padding: 0, marginLeft: '4px', display: 'flex', alignItems: 'center' }}>
                                        <EyeOff size={12} />
                                    </button>
                                </div>
                            </>
                        )}

                        <div style={{ width: '1px', height: '16px', backgroundColor: t.border, margin: '0 2px' }} />

                        {/* Leave */}
                        <button onClick={() => navigate('/dashboard')} className="leave-btn" title="Leave Room"
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: t.r8, cursor: 'pointer', border: 'none', color: t.text3, backgroundColor: 'transparent', transition: 'all 0.15s' }}>
                            <LogOut size={14} />
                        </button>
                    </div>
                </div>
            </header>


            {/* ═══════════════ RESIZABLE SIDEBAR (Z-INDEX 20/40) ═══════════════ */}
            {(!isFullscreen) && (
                <>
                    {/* Mobile backdrop overlay */}
                    {isMobile && isSidebarOpen && (
                        <div
                            style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 35, backdropFilter: 'blur(2px)' }}
                            onClick={() => setIsSidebarOpen(false)}
                        />
                    )}
                    <div
                        style={{
                            position: isMobile ? 'fixed' : 'absolute', top: 0, right: 0, bottom: 0,
                            width: isSidebarOpen ? (isMobile ? '85%' : `${sidebarWidth}px`) : '0px',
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
                                {/* Resize handle (only on desktop) */}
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

                                {/* ── CHAT PANEL ── */}
                                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                                    <Chat roomId={roomId} user={user} isDarkMode={isDarkMode} t={t} />
                                </div>
                            </>
                        )}
                    </div>
                </>
            )}

            {/* ═══════════════ TOAST NOTIFICATIONS (Z-INDEX 50) ═══════════════ */}
            <div style={{
                position: 'fixed', bottom: '24px', left: '24px', zIndex: 50,
                display: 'flex', flexDirection: 'column', gap: '8px', pointerEvents: 'none'
            }}>
                {toasts.map(toast => (
                    <div key={toast.id} style={{
                        padding: '10px 16px', borderRadius: t.r10, backgroundColor: t.surface,
                        border: `1px solid ${t.borderHover}`, boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
                        backdropFilter: 'blur(24px)', color: t.text1, fontSize: '13px', fontWeight: 500,
                        animation: 'toast-slide 0.3s cubic-bezier(0.16,1,0.3,1)', pointerEvents: 'auto',
                    }}>
                        {toast.message}
                    </div>
                ))}
            </div>

            <CommandPalette
                isOpen={isCommandPaletteOpen}
                onClose={() => setIsCommandPaletteOpen(false)}
                onExecute={handleExecuteCommand}
            />

            {/* Audio Streams */}
            {
                peers.map((peerObj) => (
                    <Audio key={peerObj.peerID} peer={peerObj.peer} />
                ))
            }

            {/* ═══ CSS ═══ */}
            <style>{`
                @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.5} }
                @keyframes fadeIn { from{opacity:0;transform:translateY(-4px)} to{opacity:1;transform:translateY(0)} }
                @keyframes toast-slide { from { opacity: 0; transform: translateY(16px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
                @keyframes presence-pulse { 0%,100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.3); opacity: 0.6; } }
                button:focus-visible { outline: 2px solid var(--accent-primary, #2563eb); outline-offset: 2px; }
                .mic-muted { color: #ef4444 !important; }
                .mic-muted:hover { background-color: rgba(239,68,68,0.08) !important; }
                .mic-live { color: #059669 !important; }
                .mic-live:hover { background-color: rgba(5,150,105,0.08) !important; }
                .icon-btn:hover { background-color: ${t.surfaceHover} !important; color: ${t.text1} !important; }
                .leave-btn:hover { color: #dc2626 !important; background-color: rgba(220,38,38,0.08) !important; }
                .btn-primary:hover { box-shadow: 0 4px 16px rgba(37,99,235,0.25) !important; transform: translateY(-1px); }
            `}</style>
        </div>
    );
};

const Audio = ({ peer }) => {
    const audioRef = useRef();
    useEffect(() => {
        // Fix: stream event may fire before this component mounts.
        // Check peer.streams[0] synchronously first, then listen for future events.
        if (peer.streams && peer.streams[0]) {
            if (audioRef.current) audioRef.current.srcObject = peer.streams[0];
        }
        const onStream = (stream) => {
            if (audioRef.current) audioRef.current.srcObject = stream;
        };
        peer.on("stream", onStream);
        return () => peer.off("stream", onStream);
    }, [peer]);
    return <audio ref={audioRef} autoPlay playsInline />;
};

export default Room;
