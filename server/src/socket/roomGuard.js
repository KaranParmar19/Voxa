import Room from '../models/Room.js';
import logger from '../lib/logger.js';

// In-memory room membership cache to avoid hitting MongoDB on every socket event.
// Populated on join-room, evicted on leave/disconnect.
// Periodically re-verified from DB every CACHE_TTL_MS for safety.
const CACHE_TTL_MS = 60_000;
const membershipCache = new Map(); // Map<roomId, { members: Set<string>, refreshedAt: number }>

/**
 * Add a user to the in-memory membership cache.
 */
export const cacheRoomMember = (roomId, userId) => {
    const key = userId.toString();
    let entry = membershipCache.get(roomId);
    if (!entry) {
        entry = { members: new Set(), refreshedAt: Date.now() };
        membershipCache.set(roomId, entry);
    }
    entry.members.add(key);
};

/**
 * Remove a user from the in-memory membership cache.
 */
export const evictRoomMember = (roomId, userId) => {
    const key = userId.toString();
    const entry = membershipCache.get(roomId);
    if (entry) {
        entry.members.delete(key);
        if (entry.members.size === 0) {
            membershipCache.delete(roomId);
        }
    }
};

/**
 * Check if a user is allowed in a room.
 * Uses the in-memory cache first, falls back to DB if cache is stale or missing.
 */
export const ensureRoomMember = async (socket, roomId) => {
    const userId = socket.data.user?._id;
    if (!userId || !roomId) {
        const err = new Error('Missing user or room context');
        err.code = 'ROOM_CONTEXT_MISSING';
        throw err;
    }

    const key = userId.toString();
    const entry = membershipCache.get(roomId);

    // Cache hit — check if still fresh
    if (entry && entry.members.has(key)) {
        const age = Date.now() - entry.refreshedAt;
        if (age < CACHE_TTL_MS) {
            return; // Fast path: cached and fresh
        }
    }

    // Cache miss or stale — verify from DB
    const exists = await Room.exists({
        roomId,
        participants: userId,
        isActive: true,
    });

    if (!exists) {
        // Also evict from cache if they were cached
        evictRoomMember(roomId, userId);
        const err = new Error('Forbidden: user is not a room member');
        err.code = 'ROOM_FORBIDDEN';
        throw err;
    }

    // Refresh cache
    cacheRoomMember(roomId, userId);
    if (entry) {
        entry.refreshedAt = Date.now();
    }
};
