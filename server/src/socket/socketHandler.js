import Room from '../models/Room.js';
import Message from '../models/Message.js';
import logger from '../lib/logger.js';
import { ensureRoomMember, cacheRoomMember, evictRoomMember } from './roomGuard.js';
import { consumeSocketRateLimit } from './rateLimit.js';
import { saveWhiteboardMutation } from '../services/whiteboardService.js';
import {
    activeSocketConnections,
    socketEventsTotal,
    updateRoomGauge,
} from '../lib/metrics.js';
import * as Y from 'yjs';

// ── Socket-to-User mapping for ghost participant cleanup ──
const socketUserMap = new Map(); // socketId → { userId, rooms: Set<roomId> }

// ── Presence tracking ──
const userPresence = new Map(); // `${roomId}:${userId}` → { view, lastActivity, speaking }

// ── Role cache for viewer enforcement ──
const userRoleCache = new Map(); // `${roomId}:${userId}` → 'editor' | 'viewer'

// ── Yjs documents per room (server-side relay) ──
const yjsDocs = new Map(); // roomId → Y.Doc

/** Get or create the Yjs document for a room */
const getYjsDoc = async (roomId) => {
    if (yjsDocs.has(roomId)) return yjsDocs.get(roomId);

    const doc = new Y.Doc();

    // Try to load persisted state from MongoDB
    try {
        const room = await Room.findOne({ roomId }).select('codeData');
        if (room?.codeData) {
            const ytext = doc.getText('monaco');
            if (ytext.length === 0) {
                ytext.insert(0, room.codeData);
            }
        }
    } catch (err) {
        // Non-fatal: start with empty doc
    }

    yjsDocs.set(roomId, doc);
    return doc;
};

// Periodically persist Yjs state to MongoDB (every 30 seconds)
setInterval(async () => {
    for (const [roomId, doc] of yjsDocs) {
        try {
            const ytext = doc.getText('monaco');
            const code = ytext.toString();
            await Room.updateOne({ roomId }, { $set: { codeData: code } });
        } catch (err) {
            // Silently fail — next interval will retry
        }
    }
}, 30_000);

export default (io) => {
    io.on('connection', (socket) => {
        const user = socket.data.user;
        const log = logger.child({
            socketId: socket.id,
            userId: user?._id?.toString?.(),
        });

        activeSocketConnections.inc();
        log.info('socket_connected');

        // Track this socket
        socketUserMap.set(socket.id, {
            userId: user?._id?.toString?.(),
            rooms: new Set(),
        });

        /**
         * Check if user has 'editor' role in the room.
         * Viewers are blocked from mutating room state (draw, code, clear).
         */
        const withEditorGuard = async (roomId, fn) => {
            const userId = user?._id?.toString?.();
            const cacheKey = `${roomId}:${userId}`;
            let role = userRoleCache.get(cacheKey);

            if (!role) {
                // Fetch from DB and cache
                const room = await Room.findOne({ roomId }).select('participantRoles host');
                if (room) {
                    // Host is always an editor
                    if (room.host.toString() === userId) {
                        role = 'editor';
                    } else {
                        role = room.participantRoles?.get(userId) || 'editor'; // Default to editor for backward compatibility
                    }
                    userRoleCache.set(cacheKey, role);
                }
            }

            if (role === 'viewer') {
                socket.emit('error-message', {
                    code: 'VIEWER_READONLY',
                    message: 'You have view-only access to this room.',
                });
                return;
            }

            await fn();
        };

        const withGuard = async (roomId, fn) => {
            try {
                await ensureRoomMember(socket, roomId);
                await fn();
            } catch (error) {
                log.warn({ err: error, roomId }, 'room_guard_blocked_event');
                socket.emit('error-message', {
                    code: error.code || 'ROOM_AUTH_FAILED',
                    message: error.message,
                });
            }
        };

        const withRateLimit = async (kind, roomId, fn) => {
            try {
                await consumeSocketRateLimit(kind, `${socket.id}:${roomId}`);
                await fn();
            } catch (error) {
                if (error?.msBeforeNext) {
                    socket.emit('rate-limited', {
                        event: kind,
                        retryMs: error.msBeforeNext,
                    });
                    return;
                }
                throw error;
            }
        };

        // Join Room
        socket.on('join-room', async ({ roomId }) => {
            try {
                await ensureRoomMember(socket, roomId);
            } catch (error) {
                return socket.emit('error-message', {
                    code: error.code || 'ROOM_JOIN_FORBIDDEN',
                    message: error.message,
                });
            }

            socket.join(roomId);

            // Track membership for ghost cleanup
            const mapping = socketUserMap.get(socket.id);
            if (mapping) mapping.rooms.add(roomId);
            if (user?._id) cacheRoomMember(roomId, user._id);

            updateRoomGauge(io);
            log.info({ roomId, name: user?.name }, 'room_joined');

            // Notify others in room
            socket.to(roomId).emit('user-joined', {
                _id: user?._id?.toString?.(),
                name: user?.name,
                email: user?.email,
                avatar: user?.avatar,
                socketId: socket.id,
            });

            // Send current presence state to the joining user
            const roomPresence = [];
            for (const [key, val] of userPresence) {
                if (key.startsWith(`${roomId}:`)) {
                    roomPresence.push(val);
                }
            }
            socket.emit('presence-sync', roomPresence);
        });

        // Leave Room - Manual
        socket.on('leave-room', ({ roomId }) => {
            socket.leave(roomId);
            const mapping = socketUserMap.get(socket.id);
            if (mapping) mapping.rooms.delete(roomId);

            // Clean up presence
            const presenceKey = `${roomId}:${user?._id?.toString?.()}`;
            userPresence.delete(presenceKey);

            updateRoomGauge(io);
            log.info({ roomId, name: user?.name }, 'room_left');
            socket.to(roomId).emit('user-left', {
                _id: user?._id?.toString?.(),
                name: user?.name,
                socketId: socket.id,
            });

            // Broadcast presence removal
            socket.to(roomId).emit('presence-update', {
                userId: user?._id?.toString?.(),
                status: 'offline',
            });
        });

        // Handle Disconnect (Tab Close)
        socket.on('disconnecting', () => {
            const rooms = [...socket.rooms];
            rooms.forEach(roomId => {
                if (roomId === socket.id) return;
                socket.to(roomId).emit('user-left', {
                    _id: user?._id?.toString?.(),
                    name: user?.name,
                    socketId: socket.id,
                });

                // Clean up presence
                const presenceKey = `${roomId}:${user?._id?.toString?.()}`;
                userPresence.delete(presenceKey);

                socket.to(roomId).emit('presence-update', {
                    userId: user?._id?.toString?.(),
                    status: 'offline',
                });
            });
        });

        // ── Presence Updates ──
        socket.on('presence-update', ({ roomId, view, speaking }) => {
            const userId = user?._id?.toString?.();
            if (!userId || !roomId) return;

            const presenceKey = `${roomId}:${userId}`;
            const data = {
                userId,
                name: user?.name,
                avatar: user?.avatar,
                view: view || 'whiteboard',
                speaking: speaking || false,
                lastActivity: Date.now(),
                socketId: socket.id,
            };
            userPresence.set(presenceKey, data);
            socket.to(roomId).volatile.emit('presence-update', data);
        });

        // Handle Drawing (editors only)
        socket.on('draw-data', async ({ roomId, data }) => {
            socketEventsTotal.inc({ event: 'draw-data' });
            await withRateLimit('draw', roomId, async () =>
                withGuard(roomId, async () =>
                    withEditorGuard(roomId, async () => {
                        socket.to(roomId).emit('draw-data', data);
                        await saveWhiteboardMutation({ roomId, mutation: data });
                    })
                )
            );
        });

        // Handle Object Deletion (editors only)
        socket.on('delete-object', async ({ roomId, objectId }) => {
            socketEventsTotal.inc({ event: 'delete-object' });
            await withGuard(roomId, async () =>
                withEditorGuard(roomId, async () => {
                    socket.to(roomId).emit('delete-object', objectId);
                    await saveWhiteboardMutation({ roomId, mutation: { action: 'delete', id: objectId } });
                })
            );
        });

        // Handle Clear Canvas (editors only)
        socket.on('clear-canvas', async ({ roomId }) => {
            socketEventsTotal.inc({ event: 'clear-canvas' });
            await withGuard(roomId, async () =>
                withEditorGuard(roomId, async () => {
                    socket.to(roomId).emit('clear-canvas');
                    await saveWhiteboardMutation({ roomId, mutation: { action: 'clear' } });
                })
            );
        });

        // Handle Theme Toggle
        socket.on('toggle-theme', ({ roomId, darkMode }) => {
            socket.to(roomId).emit('toggle-theme', darkMode);
        });

        // Handle Chat Message — now saves to separate Message collection
        socket.on('chat-message', async ({ roomId, message }) => {
            socketEventsTotal.inc({ event: 'chat-message' });
            await withRateLimit('chat', roomId, async () =>
                withGuard(roomId, async () => {
                    socket.to(roomId).emit('chat-message', message);
                    // Save to dedicated Message collection (not Room document)
                    try {
                        await Message.create({
                            roomId,
                            senderId: user?._id,
                            user: message.user || user?.name || 'Anonymous',
                            text: message.text,
                            isSystem: message.isSystem || false,
                        });
                    } catch (err) {
                        log.error({ err, roomId }, 'chat_message_save_error');
                    }
                })
            );
        });

        // Sync whiteboard zoom/pan across users
        socket.on('viewport-change', ({ roomId, viewport }) => {
            socket.to(roomId).emit('viewport-change', viewport);
        });

        // Sync code editor content across users (editors only)
        socket.on('code-change', async ({ roomId, code, userName }) => {
            socketEventsTotal.inc({ event: 'code-change' });
            await withRateLimit('code', roomId, async () =>
                withGuard(roomId, async () =>
                    withEditorGuard(roomId, async () => {
                        socket.to(roomId).emit('code-change', { code, userName });
                        await Room.updateOne({ roomId }, { $set: { codeData: code } });
                    })
                )
            );
        });

        // Sync cursor positions across users
        socket.on('cursor-change', ({ roomId, userName, line, col }) => {
            socket.to(roomId).emit('cursor-change', { userName, line, col });
        });

        // Sync code execution output across users
        socket.on('code-output', ({ roomId, output, running }) => {
            socket.to(roomId).emit('code-output', { output, running });
        });

        // Sync active view (whiteboard/code) across users
        socket.on('view-change', ({ roomId, view }) => {
            socket.to(roomId).emit('view-change', { view });
        });

        // --- WebRTC Signaling ---

        // A peer wants to signal another peer (handshake)
        socket.on("sending-signal", payload => {
            // payload: { userToSignal, callerId, signal }
            io.to(payload.userToSignal).emit('user-joined-signal', {
                signal: payload.signal,
                callerId: payload.callerId,
                user: payload.user // pass caller info
            });
        });

        // A peer answers the signal
        socket.on("returning-signal", payload => {
            // payload: { signal, callerId }
            io.to(payload.callerId).emit('receiving-returned-signal', {
                signal: payload.signal,
                id: socket.id
            });
        });

        // Live Drawing / Cursor Events
        socket.on('interaction-start', ({ roomId, data }) => {
            socket.to(roomId).emit('interaction-start', { ...data, socketId: socket.id });
        });

        socket.on('interaction-update', ({ roomId, data }) => {
            socket.to(roomId).emit('interaction-update', { ...data, socketId: socket.id });
        });

        socket.on('interaction-end', ({ roomId }) => {
            socket.to(roomId).emit('interaction-end', { socketId: socket.id });
        });

        // Sync object selections for multiplayer highlighting
        socket.on('selection-change', ({ roomId, objectIds, color, name }) => {
            socket.to(roomId).emit('selection-change', { socketId: socket.id, objectIds, color, name });
        });

        // Sync live cursors (high-frequency)
        socket.on('cursor-move', ({ roomId, data }) => {
            // data: { x, y, user, color }
            socket.to(roomId).volatile.emit('cursor-move', { ...data, socketId: socket.id });
        });

        // ── Yjs CRDT Relay ──

        // Client joins a Yjs room — send the full document state
        socket.on('yjs-join', async ({ roomId }) => {
            try {
                const doc = await getYjsDoc(roomId);
                const state = Y.encodeStateAsUpdate(doc);
                socket.emit('yjs-sync', Array.from(state));
            } catch (err) {
                log.error({ err, roomId }, 'yjs_join_error');
            }
        });

        // Relay incremental Yjs updates to other clients in the room
        socket.on('yjs-update', async ({ roomId, update }) => {
            try {
                const doc = await getYjsDoc(roomId);
                const uint8Update = new Uint8Array(update);
                Y.applyUpdate(doc, uint8Update);
                socket.to(roomId).emit('yjs-update', update);
            } catch (err) {
                log.error({ err, roomId }, 'yjs_update_error');
            }
        });

        // Relay Yjs awareness updates (cursor positions, selections, user names)
        socket.on('yjs-awareness', ({ roomId, update }) => {
            socket.to(roomId).volatile.emit('yjs-awareness', update);
        });

        // Handle disconnect
        socket.on('disconnect', (reason) => {
            activeSocketConnections.dec();

            // Ghost cleanup: remove socket mapping
            const mapping = socketUserMap.get(socket.id);
            if (mapping) {
                // Clean up presence for all rooms this socket was in
                for (const roomId of mapping.rooms) {
                    const presenceKey = `${roomId}:${mapping.userId}`;
                    userPresence.delete(presenceKey);
                    if (mapping.userId) {
                        evictRoomMember(roomId, mapping.userId);
                    }
                }
                socketUserMap.delete(socket.id);
            }

            updateRoomGauge(io);
            log.info({ reason }, 'socket_disconnected');
        });
    });
};
