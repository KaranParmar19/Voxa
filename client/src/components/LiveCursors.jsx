import { useEffect, useState, useRef } from 'react';
import socket from '../services/socket';
import { AudioLines, MousePointer2 } from 'lucide-react';
import StudioGlyph from './StudioGlyph';

const tools = new Set(['pencil', 'eraser', 'hand', 'square', 'circle', 'triangle',
    'arrow', 'text', 'sticky', 'flowchart', 'wireframe', 'comment']);

/* ──────────────────────────────────────────────
   LIVE CURSORS COMPONENT
   ──────────────────────────────────────────────
   Renders remote users' cursors accurately mapped
   to the Fabric.js canvas coordinate system.
*/

export default function LiveCursors({ roomId, viewport, onJump, presence = {} }) {
    const layer = useRef(null);
    const [bounds, setBounds] = useState(null);
    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => {
            if (entry?.contentRect) setBounds(entry.contentRect);
        });
        observer.observe(layer.current);
        return () => observer.disconnect();
    }, []);
    const [cursors, setCursors] = useState({});
    const timeoutsRef = useRef({});

    useEffect(() => {
        if (!socket) return;

        const timers = timeoutsRef.current;
        const handleCursorMove = (data) => {
            const { socketId, x, y } = data;
            if (!socketId || !Number.isFinite(x) || !Number.isFinite(y)) return;
            const user = { name: data.user?.name || data.name || (typeof data.user === 'string' && data.user) || 'Teammate' };
            const color = data.color || data.user?.color;

            setCursors((prev) => ({
                ...prev,
                [socketId]: { x, y, user, color, userId: data.userId, tool: data.tool },
            }));

            // Auto-remove cursor after 3 seconds of inactivity
            if (timers[socketId]) {
                clearTimeout(timers[socketId]);
            }
            timers[socketId] = setTimeout(() => {
                delete timers[socketId];
                setCursors((prev) => {
                    const newCursors = { ...prev };
                    delete newCursors[socketId];
                    return newCursors;
                });
            }, 3000);
        };

        const handleUserLeft = (data) => {
            if (data.socketId) {
                clearTimeout(timers[data.socketId]);
                delete timers[data.socketId];
                setCursors(prev => {
                    const next = { ...prev };
                    delete next[data.socketId];
                    return next;
                });
            }
        };

        const clear = () => {
            Object.values(timers).forEach(clearTimeout);
            setCursors({});
        };
        socket.on('disconnect', clear);
        socket.on('cursor-move', handleCursorMove);
        socket.on('user-left', handleUserLeft);

        return () => {
            socket.off('cursor-move', handleCursorMove);
            socket.off('disconnect', clear);
            socket.off('user-left', handleUserLeft);
            Object.values(timers).forEach(clearTimeout);
        };
    }, [roomId]);

    return (
        <div ref={layer} style={{
            position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 31, overflow: 'hidden'
        }}>
            {Object.entries(cursors).map(([socketId, cursor]) => {
                const speaking = presence[cursor.userId]?.speaking;
                const showTool = tools.has(cursor.tool);

                // Calculate position relative to viewport pan/zoom
                const screenX = (cursor.x * viewport.zoom) + viewport.offsetX;
                const screenY = (cursor.y * viewport.zoom) + viewport.offsetY;

                // Determine if cursor is off-screen
                const w = bounds?.width ?? window.innerWidth;
                const h = bounds?.height ?? window.innerHeight;
                const isOffScreen = screenX < 0 || screenX > w || screenY < 0 || screenY > h;

                if (isOffScreen) {
                    // Clamp to edge
                    const clampedX = Math.max(6, Math.min(w - 38, screenX - 16));
                    const clampedY = Math.max(6, Math.min(h - 38, screenY - 16));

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
                                backgroundColor: '#111114',
                                color: '#FFFFFF',
                                fontSize: '13px', fontWeight: 700,
                                boxShadow: '2px 2px 0 #0C0C0E',
                                border: `3px solid ${cursor.color || '#F23B13'}`,
                                pointerEvents: 'auto', cursor: 'pointer',
                                zIndex: 5
                            }}
                            title={`Jump to ${cursor.user?.name}`}
                            aria-label={`Jump to ${cursor.user?.name}`}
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
                        <div className="studio-cursor-label" style={{
                            position: 'absolute',
                            top: screenY > h - 50 ? '-28px' : '18px',
                            ...(screenX > w - 185 && screenX > w / 2 ? { right: '14px' } : { left: '12px' }),
                            backgroundColor: '#111114',
                            color: '#FFFFFF',
                            padding: '2px 8px',
                            borderRadius: '8px',
                            borderTopLeftRadius: '2px',
                            borderLeft: `5px solid ${cursor.color || '#F23B13'}`,
                            fontSize: '11px',
                            fontWeight: 700,
                            fontFamily: 'var(--font-mono)',
                            boxShadow: '0 0 0 1px #fff',
                            whiteSpace: 'nowrap',
                        }}>
                            {showTool && <StudioGlyph tool={cursor.tool} />}
                            <span>{cursor.user.name}</span>
                            {speaking && <AudioLines size={14} aria-label="Speaking" />}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
