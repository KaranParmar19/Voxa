import Room from '../models/Room.js';
import Message from '../models/Message.js';
import { readAnchor } from '../services/threadAnchor.js';
import logger from '../lib/logger.js';
import { ensureRoomMember, cacheRoomMember, evictRoomMember } from './roomGuard.js';
import { consumeSocketRateLimit } from './rateLimit.js';
import { saveWhiteboardMutation } from '../services/whiteboardService.js';
import {
    activeSocketConnections,
    socketEventsTotal,
    updateRoomGauge,
} from '../lib/metrics.js';
import { syncCode } from '../services/codeService.js';
import { inOrder } from '../services/roomWrites.js';

// ── Socket-to-User mapping for ghost participant cleanup ──
const socketUserMap = new Map(); // socketId → { userId, rooms: Set<roomId> }

// ── Presence tracking (with periodic stale-entry pruning to prevent long-uptime memory growth) ──
const userPresence = new Map(); // `${roomId}:${userId}` → { view, lastActivity, speaking }
const PRESENCE_TTL_MS = 10 * 60 * 1000;
const presenceCleanupTimer = setInterval(() => {
    const cutoff = Date.now() - PRESENCE_TTL_MS;
    for (const [key, val] of userPresence) {
        if (!val || val.lastActivity < cutoff) {
            userPresence.delete(key);
        }
    }
}, 5 * 60 * 1000);
presenceCleanupTimer.unref?.();

const cursorTools = new Set(['select', 'pencil', 'eraser', 'hand', 'square', 'circle', 'triangle',
    'arrow', 'text', 'sticky', 'flowchart', 'wireframe', 'comment']);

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
            const room = await Room.findOne({ roomId, participants: user._id, isActive: true })
                .select('participantRoles host');
            if (!room) throw new Error('Room unavailable');
            if (room.host.toString() !== userId && room.participantRoles?.get(userId) === 'viewer') {
                socket.emit('error-message', {
                    code: 'VIEWER_READONLY',
                    message: 'You have view-only access to this room.',
                });
                return;
            }

            return fn();
        };

        const withGuard = async (roomId, fn) => {
            try {
                await ensureRoomMember(socket, roomId);
                await fn();
            } catch (error) {
                log.warn({ err: error, roomId }, 'room_guard_blocked_event');
                socket.emit('error-message', {
                    code: error.code || 'ROOM_AUTH_FAILED',
                    message: error.code === 'ROOM_FORBIDDEN' ? 'Room access denied.' : 'Room sync failed. Please reconnect.',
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

        // Only joined sockets can send ephemeral signals. Persistent operations
        // verify membership separately, including during initial connection.
        const persistent = new Set(['join-room', 'yjs-join', 'yjs-update', 'chat-message',
            'draw-data', 'delete-object', 'clear-canvas', 'code-change']);
        socket.use(([event, payload], next) => {
            if (!payload || typeof payload !== 'object') return;
            if (event === 'sending-signal' || event === 'returning-signal') {
                const target = io.sockets.sockets.get(event === 'sending-signal' ? payload.userToSignal : payload.callerId);
                if (target && [...socket.rooms].some(id => id !== socket.id && target.rooms.has(id))) next();
                return;
            }
            const id = payload.roomId;
            if (typeof id !== 'string' || !id || id.length > 100) return;
            if (persistent.has(event) || socket.rooms.has(id)) next();
        });

        // A member may have several tabs. Keep a single entry in the people strip.
        const onlineMembers = roomId => {
            const people = new Map();
            for (const id of io.sockets.adapter.rooms.get(roomId) ?? []) {
                if (id === socket.id) continue;
                const member = io.sockets.sockets.get(id)?.data.user;
                if (!member) continue;
                const key = member._id.toString();
                people.set(key, { _id: key, name: member.name, avatar: member.avatar });
            }
            return people;
        };

        socket.on('join-room', async ({ roomId, version }) => {
            let access;
            try {
                access = await Room.findOne({ roomId, participants: user._id, isActive: true })
                    .select('participantRoles inviteOnly').lean();
            } catch {
                return socket.emit('error-message', { code: 'ROOM_JOIN_FAILED', message: 'Could not join room. Please reconnect.' });
            }
            if (!access) return socket.emit('error-message', { code: 'ROOM_FORBIDDEN', message: 'Room access denied.' });
            if (!socket.connected || socket.rooms.has(roomId)) return;
            socket.join(roomId);
            const online = onlineMembers(roomId);
            const self = { _id: user._id.toString(), name: user.name, avatar: user.avatar };
            const alreadyOnline = online.has(self._id);
            online.set(self._id, self);
            socket.emit('room-ready', { roomId, ...access, online: [...online.values()] });
            // Close the REST-to-socket gap, and replay a fresh board on reconnect.
            inOrder('board:' + roomId, () => withGuard(roomId, async () => {
                const snapshot = await Room.findOne({ roomId, version: { $ne: version ?? null } })
                    .select('whiteboardObjects').lean();
                if (snapshot && socket.rooms.has(roomId)) socket.emit('board-sync', snapshot.whiteboardObjects);
            })).catch((err) => log.error({ err, roomId }, 'board_sync_error'));

            // Track membership for ghost cleanup
            const mapping = socketUserMap.get(socket.id);
            if (mapping) mapping.rooms.add(roomId);
            if (user?._id) cacheRoomMember(roomId, user._id);

            updateRoomGauge(io);
            log.info({ roomId, name: user?.name }, 'room_joined');

            // Notify others in room
            if (!alreadyOnline) socket.to(roomId).emit('user-joined', { ...self, socketId: socket.id });

            // Send current presence state to the joining user
            const roomPresence = [];
            for (const [key, val] of userPresence) {
                if (key.startsWith(`${roomId}:`)) {
                    roomPresence.push(val);
                }
            }
            socket.emit('presence-sync', roomPresence);
        });

        const notifyDeparture = roomId => {
            const userId = user._id.toString();
            const stillOnline = onlineMembers(roomId).has(userId);
            // Voice needs the individual socket ID even if another tab remains.
            socket.to(roomId).emit('user-left', {
                _id: userId, name: user.name, socketId: socket.id, stillOnline,
            });
            if (stillOnline) return;
            userPresence.delete(roomId + ':' + userId);
            socket.to(roomId).emit('presence-update', { userId, status: 'offline' });
        };

        socket.on('leave-room', ({ roomId }) => {
            socket.leave(roomId);
            socket.data.voiceRoom = null;
            socketUserMap.get(socket.id)?.rooms.delete(roomId);
            evictRoomMember(roomId, user._id);
            updateRoomGauge(io);
            notifyDeparture(roomId);
        });

        socket.on('disconnecting', () => {
            for (const roomId of socket.rooms) {
                if (roomId !== socket.id) notifyDeparture(roomId);
            }
        });

        // ── Presence Updates ──
        socket.on('presence-update', ({ roomId, view, speaking, idle }) => {
            const userId = user?._id?.toString?.();
            if (!userId || !roomId) return;

            const presenceKey = `${roomId}:${userId}`;
            const data = {
                userId,
                name: user?.name,
                avatar: user?.avatar,
                view: view || 'whiteboard',
                speaking: Boolean(speaking),
                idle: Boolean(idle),
                lastActivity: Date.now(),
                socketId: socket.id,
            };
            userPresence.set(presenceKey, data);
            socket.to(roomId).volatile.emit('presence-update', data);
        });

        function boardWrite(roomId, mutation, event, payload) {
            socketEventsTotal.inc({ event });
            return inOrder('board:' + roomId, () => withRateLimit('draw', roomId, () =>
                withGuard(roomId, () => withEditorGuard(roomId, async () => {
                    await saveWhiteboardMutation({ roomId, mutation });
                    socket.to(roomId).emit(event, payload);
                }))
            )).catch((err) => log.error({ err, roomId, event }, 'board_write_error'));
        }

        socket.on('draw-data', ({ roomId, data }) => {
            if (data?.action === 'clear') return boardWrite(roomId, data, 'clear-canvas');
            if (!data?.id || !data.type) return;
            return boardWrite(roomId, data, 'draw-data', data);
        });
        socket.on('delete-object', ({ roomId, objectId }) => {
            if (objectId) return boardWrite(roomId, { action: 'delete', id: objectId }, 'delete-object', objectId);
        });
        socket.on('clear-canvas', ({ roomId }) => boardWrite(roomId, { action: 'clear' }, 'clear-canvas'));

        // Handle Theme Toggle
        socket.on('toggle-theme', ({ roomId, darkMode }) => {
            socket.to(roomId).emit('toggle-theme', darkMode);
        });

        socket.on('chat-message', async ({ roomId, message }, ack) => {
            socketEventsTotal.inc({ event: 'chat-message' });
            const respond = typeof ack === 'function' ? ack : () => {};
            const text = typeof message?.text === 'string' ? message.text.trim() : '';
            if (!text || text.length > 5000) return respond({ error: 'Enter 1 to 5000 characters.' });
            try {
                await consumeSocketRateLimit('chat', socket.id + ':' + roomId);
                await ensureRoomMember(socket, roomId);
                const identity = { roomId, senderId: user._id };
                if (message.anchor != null) {
                    const anchor = readAnchor(message.anchor);
                    if (!anchor) return respond({ error: 'Check the board or code selection.' });
                    if (!await Room.exists({ roomId, isActive: true, 'whiteboardObjects.id': anchor.objectId })) {
                        return respond({ error: 'This object isn’t on the saved board. Check the board before retrying.' });
                    }
                    identity.anchor = anchor;
                }
                if (typeof message.clientId === 'string' && /^[a-z0-9-]{1,64}$/i.test(message.clientId)) {
                    identity.clientId = message.clientId;
                }
                let saved;
                try {
                    saved = await Message.create({ ...identity, user: user.name || 'Anonymous', text });
                } catch (err) {
                    if (err.code !== 11000 || !identity.clientId) throw err;
                    return respond({ message: await Message.findOne({ roomId, senderId: user._id, clientId: identity.clientId }) });
                }
                socket.to(roomId).emit('chat-message', saved);
                respond({ message: saved });
            } catch (error) {
                if (error.msBeforeNext) return respond({ error: 'Slow down and try again.' });
                log.error({ err: error, roomId }, 'chat_message_save_error');
                respond({ error: 'Message could not be saved.' });
            }
        });

        // A teammate can start following while the presenter is on a still frame.
        socket.on('request-stage', ({ roomId, presenter }) => {
            for (const id of io.sockets.adapter.rooms.get(roomId) ?? []) {
                const peer = io.sockets.sockets.get(id);
                if (peer && id !== socket.id && peer.data.user?._id?.toString() === presenter) {
                    peer.emit('request-stage', { roomId });
                }
            }
        });

        // Sync whiteboard zoom/pan across users
        socket.on('viewport-change', ({ roomId, viewport }) => {
            socket.to(roomId).emit('viewport-change', { ...viewport, userId: user._id.toString() });
        });

        // Sync code editor content across users (editors only)
        socket.on('code-change', async ({ roomId, code, userName }) => {
            socketEventsTotal.inc({ event: 'code-change' });
            try {
                await withRateLimit('code', roomId, async () =>
                    withGuard(roomId, async () =>
                        withEditorGuard(roomId, async () => {
                            socket.to(roomId).emit('code-change', { code, userName });
                            const state = await inOrder('code:' + roomId, () => syncCode(roomId, null, code));
                            socket.to(roomId).emit('yjs-update', state, roomId);
                        })
                    )
                );
            } catch (err) {
                log.error({ err, roomId }, 'code_change_error');
            }
        });

        // Sync cursor positions across users
        socket.on('cursor-change', ({ roomId, userName, line, col }) => {
            socket.to(roomId).emit('cursor-change', { userName, line, col });
        });

        // Sync code execution output across users
        socket.on('code-output', ({ roomId, output, running, durationMs }) => {
            socket.to(roomId).emit('code-output', { output, running, durationMs });
        });

        // Sync active view (whiteboard/code) across users
        socket.on('view-change', ({ roomId, view }) => {
            socket.to(roomId).emit('view-change', { view, userId: user._id.toString() });
        });

        // --- WebRTC Signaling ---

        // Wait until the recipient has installed its signaling listeners.
        socket.on('voice-ready', ({ roomId }) => {
            if (socket.data.voiceRoom === roomId) return;
            socket.data.voiceRoom = roomId;
            socket.to(roomId).emit('voice-ready', { socketId: socket.id });
        });

        // A peer wants to signal another peer (handshake)
        socket.on("sending-signal", payload => {
            // payload: { userToSignal, callerId, signal }
            io.to(payload.userToSignal).emit('user-joined-signal', {
                signal: payload.signal,
                callerId: socket.id,
                user: { _id: user._id, name: user.name, avatar: user.avatar }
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
        socket.on('cursor-move', ({ roomId, data, x, y, color, tool }) => {
            // data: { x, y, user, color }
            socket.to(roomId).volatile.emit('cursor-move', {
                x: data?.x ?? x, y: data?.y ?? y, color: data?.color ?? color,
                tool: cursorTools.has(tool) ? tool : 'select',
                name: user.name, user: user.name, userId: user._id.toString(), socketId: socket.id,
            });
        });

        // ── Yjs CRDT Relay ──

        socket.on('yjs-join', ({ roomId }) => inOrder('code:' + roomId, () =>
            withGuard(roomId, async () => {
                const state = await syncCode(roomId);
                socket.emit('yjs-sync', state, roomId);
            })
        ).catch((err) => log.error({ err, roomId }, 'yjs_join_error')));

        socket.on('yjs-update', ({ roomId, update }, ack) => inOrder('code:' + roomId, async () => {
            let saved = false;
            await withGuard(roomId, () => withEditorGuard(roomId, async () => {
                const validPayload =
                    Array.isArray(update) ||
                    update instanceof Uint8Array ||
                    update instanceof ArrayBuffer;
                if (!validPayload) throw new Error('Invalid update');
                const bytes = update instanceof ArrayBuffer ? new Uint8Array(update) : new Uint8Array(update);
                await syncCode(roomId, bytes);
                socket.to(roomId).emit('yjs-update', bytes, roomId);
                saved = true;
            }));
            if (typeof ack === 'function') ack({ saved });
        }).catch((err) => {
            log.error({ err, roomId }, 'yjs_update_error');
            if (typeof ack === 'function') ack({ saved: false });
        }));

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
                // Drop cached access for this socket’s rooms
                for (const roomId of mapping.rooms) {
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
