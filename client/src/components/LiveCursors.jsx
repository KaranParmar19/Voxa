import { useEffect, useState, useRef } from 'react';
import socket from '../services/socket';
import { MousePointer2 } from 'lucide-react';

/* ──────────────────────────────────────────────
   LIVE CURSORS COMPONENT
   ──────────────────────────────────────────────
   Renders remote users' cursors accurately mapped
   to the Fabric.js canvas coordinate system.
*/

export default function LiveCursors({ roomId, viewport, onJump }) {
    const [cursors, setCursors] = useState({});
    const timeoutsRef = useRef({});

    useEffect(() => {
        if (!socket) return;

        const timers = timeoutsRef.current;
        const handleCursorMove = (data) => {
            const { socketId, x, y } = data;
            const user = { name: data.user?.name || data.name || data.user || 'Teammate' };
            const color = data.color || data.user?.color;

            setCursors((prev) => ({
                ...prev,
                [socketId]: { x, y, user, color, lastUpdate: Date.now() },
            }));

            // Auto-remove cursor after 3 seconds of inactivity
            if (timers[socketId]) {
                clearTimeout(timers[socketId]);
            }
            timers[socketId] = setTimeout(() => {
                setCursors((prev) => {
                    const newCursors = { ...prev };
                    delete newCursors[socketId];
                    return newCursors;
                });
            }, 3000);
        };

        const handleUserLeft = (data) => {
            if (data.socketId) {
                setCursors(prev => {
                    const next = { ...prev };
                    delete next[data.socketId];
                    return next;
                });
            }
        };

        socket.on('cursor-move', handleCursorMove);
        socket.on('user-left', handleUserLeft);

        return () => {
            socket.off('cursor-move', handleCursorMove);
            socket.off('user-left', handleUserLeft);
            Object.values(timers).forEach(clearTimeout);
        };
    }, [roomId]);

    return (
        <div style={{
            position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 31, overflow: 'hidden'
        }}>
            {Object.entries(cursors).map(([socketId, cursor]) => {
                if (cursor.x == null || cursor.y == null) return null;

                // Calculate position relative to viewport pan/zoom
                const screenX = (cursor.x * viewport.zoom) + viewport.offsetX;
                const screenY = (cursor.y * viewport.zoom) + viewport.offsetY;

                // Determine if cursor is off-screen
                const padding = 24;
                const w = window.innerWidth;
                const h = window.innerHeight;

                const isOffScreen = screenX < padding || screenX > w - padding || screenY < padding || screenY > h - padding;

                if (isOffScreen) {
                    // Clamp to edge
                    const clampedX = Math.max(padding, Math.min(w - padding, screenX));
                    const clampedY = Math.max(padding, Math.min(h - padding, screenY));

                    const nameInitial = cursor.user?.name ? cursor.user.name.charAt(0).toUpperCase() : '?';

                    return (
                        <button type="button"
                            onClick={() => onJump?.(cursor.x, cursor.y)}
                            key={socketId}
                            style={{
                                position: 'absolute',
                                left: 0, top: 0,
                                transform: `translate(${clampedX}px, ${clampedY}px)`,
                                transition: 'transform 0.08s linear',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: '32px', height: '32px',
                                borderRadius: '50%',
                                backgroundColor: cursor.color || '#F23B13',
                                color: '#FFFFFF',
                                fontSize: '13px', fontWeight: 700,
                                boxShadow: '2px 2px 0 #0C0C0E',
                                border: '1.5px solid #0C0C0E',
                                pointerEvents: 'auto', cursor: 'pointer',
                                zIndex: 5
                            }}
                            title={`Jump to ${cursor.user?.name}`}
                        >
                            {nameInitial}
                        </button>
                    );
                }

                return (
                    <div
                        key={socketId}
                        style={{
                            position: 'absolute',
                            left: 0, top: 0,
                            transform: `translate(${screenX}px, ${screenY}px)`,
                            transition: 'transform 0.08s linear', // highly smooth interpolation
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'flex-start',
                        }}
                    >
                        {/* Cursor Icon */}
                        <MousePointer2
                            size={18}
                            fill={cursor.color || '#F23B13'}
                            color="#0C0C0E"
                            strokeWidth={1.75}
                            style={{
                                transform: 'rotate(-15deg)',
                                filter: 'drop-shadow(1px 2px 0 rgba(12,12,14,0.35))'
                            }}
                        />
                        {/* Name Badge */}
                        <div style={{
                            marginTop: '2px', marginLeft: '12px',
                            backgroundColor: cursor.color || '#F23B13',
                            color: '#FFFFFF',
                            padding: '2px 8px',
                            borderRadius: '8px',
                            borderTopLeftRadius: '2px',
                            border: '1px solid #0C0C0E',
                            fontSize: '11px',
                            fontWeight: 700,
                            fontFamily: 'var(--font-mono)',
                            boxShadow: '2px 2px 0 #0C0C0E',
                            whiteSpace: 'nowrap',
                        }}>
                            {cursor.user?.name || 'Anonymous'}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
