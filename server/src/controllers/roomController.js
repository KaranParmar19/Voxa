import crypto from 'crypto';
import { validObjectId } from '../services/threadAnchor.js';
import { roomTemplate } from '../services/roomTemplates.js';
import Room from '../models/Room.js';
import Message from '../models/Message.js';
import logger from '../lib/logger.js';

// Generate a cryptographically secure 6-character room ID
const generateRoomId = () => {
    // crypto.randomBytes is CSPRNG — not guessable like Math.random()
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    return Array.from({ length: 6 }, () => chars[crypto.randomInt(chars.length)]).join('');
};

// @desc    Create a new room
// @route   POST /api/rooms/create
// @access  Private
export const createRoom = async (req, res) => {
    try {
        const { name } = req.body;
        const starter = roomTemplate(req.body.templateId);
        if (!starter) return res.status(400).json({ message: 'Unknown room template' });

        // Retry loop with unique index as the safety net (no TOCTOU race)
        let room = null;
        for (let attempt = 0; attempt < 5; attempt++) {
            try {
                const roomId = generateRoomId();
                room = await Room.create({
                    ...starter,
                    roomId,
                    name: name || `${req.user.name}'s Room`,
                    host: req.user._id,
                    participants: [req.user._id],
                });
                break; // Success
            } catch (err) {
                // E11000 = duplicate key — retry with a new ID
                if (err.code === 11000 && attempt < 4) continue;
                throw err;
            }
        }

        if (!room) {
            return res.status(500).json({ message: 'Failed to generate unique room ID' });
        }

        logger.info(
            { roomId: room.roomId, roomName: room.name, hostId: req.user._id.toString() },
            'room_created'
        );

        res.status(201).json(room);
    } catch (error) {
        logger.error({ err: error, userId: req.user?._id?.toString?.() }, 'create_room_error');
        res.status(500).json({ message: 'Server error creating room' });
    }
};

// @desc    Join an existing room
// @route   POST /api/rooms/join
// @access  Private
export const joinRoom = async (req, res) => {
    try {
        const { roomId } = req.body;

        if (!roomId) {
            return res.status(400).json({ message: 'Room ID is required' });
        }

        const room = await Room.findOneAndUpdate(
            {
                roomId: roomId.toUpperCase(), isActive: true,
                $or: [{ inviteOnly: { $ne: true } }, { participants: req.user._id }, { host: req.user._id }],
            },
            { $addToSet: { participants: req.user._id } },
            { new: true }
        );
        if (!room) return res.status(404).json({ message: 'Room not found, inactive, or requires an invite link' });

        logger.info(
            { roomId: room.roomId, userId: req.user._id.toString(), participantCount: room.participants.length },
            'room_joined_via_api'
        );

        res.json(room);
    } catch (error) {
        logger.error({ err: error, userId: req.user?._id?.toString?.() }, 'join_room_error');
        res.status(500).json({ message: 'Server error joining room' });
    }
};

const roomIdCandidates = (rawId) => {
    const trimmed = String(rawId || '').trim();
    const upper = trimmed.toUpperCase();
    return trimmed === upper ? [trimmed] : [trimmed, upper];
};

// @desc    Get room details
// @route   GET /api/rooms/:roomId
// @access  Private
export const getRoom = async (req, res) => {
    try {
        const room = await Room.findOne({ roomId: { $in: roomIdCandidates(req.params.roomId) }, isActive: true })
            .populate('host', 'name email avatar')
            .populate('participants', 'name email avatar')
            .lean();

        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }

        if (!room.participants.some(p => String(p._id) === String(req.user._id))) {
            return res.status(403).json({ code: 'JOIN_REQUIRED', message: 'Join this room first.' });
        }
        res.json(room);
    } catch (error) {
        logger.error({ err: error }, 'get_room_error');
        res.status(500).json({ message: 'Server error fetching room' });
    }
};

// @desc    Get rooms the user has participated in
// @route   GET /api/rooms/my-rooms
// @access  Private
export const getMyRooms = async (req, res) => {
    try {
        const rooms = await Room.find({ participants: req.user._id })
            .populate('host', 'name')
            .populate('participants', 'name email avatar')
            .sort({ updatedAt: -1 })
            .limit(10)
            .select('roomId name host participants updatedAt isActive')
            .lean();

        res.json(rooms);
    } catch (error) {
        logger.error({ err: error }, 'get_my_rooms_error');
        res.status(500).json({ message: 'Server error fetching rooms' });
    }
};

// @desc    Remove user from a room (delete from recent)
// @route   DELETE /api/rooms/:roomId
// @access  Private
export const deleteRoom = async (req, res) => {
    try {
        const room = await Room.findOne({ roomId: { $in: roomIdCandidates(req.params.roomId) } });
        if (!room) return res.status(404).json({ message: 'Room not found' });

        // Remove user from participants
        room.participants = room.participants.filter(
            p => p.toString() !== req.user._id.toString()
        );

        if (room.participants.length === 0) {
            await Room.deleteOne({ _id: room._id });
            // Also clean up messages for the deleted room
            await Message.deleteMany({ roomId: room.roomId });
        } else {
            await room.save();
        }

        res.json({ message: 'Room removed' });
    } catch (error) {
        logger.error({ err: error }, 'delete_room_error');
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Remove user from all rooms (clear history)
// @route   DELETE /api/rooms
// @access  Private
export const deleteAllRooms = async (req, res) => {
    try {
        // Remove user from all participant lists
        await Room.updateMany(
            { participants: req.user._id },
            { $pull: { participants: req.user._id } }
        );
        // Clean up rooms with no participants left
        const emptyRooms = await Room.find({ participants: { $size: 0 } }).select('roomId');
        const emptyRoomIds = emptyRooms.map(r => r.roomId);
        await Room.deleteMany({ participants: { $size: 0 } });
        // Clean up messages for deleted rooms
        if (emptyRoomIds.length > 0) {
            await Message.deleteMany({ roomId: { $in: emptyRoomIds } });
        }

        res.json({ message: 'All rooms cleared' });
    } catch (error) {
        logger.error({ err: error }, 'delete_all_rooms_error');
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get paginated chat messages for a room
// @route   GET /api/rooms/:roomId/messages
// @access  Private
export const getMessages = async (req, res) => {
    try {
        const roomDoc = await Room.findOne({
            roomId: { $in: roomIdCandidates(req.params.roomId) },
            participants: req.user._id,
            isActive: true,
        }).select('roomId').lean();
        if (!roomDoc) {
            return res.status(403).json({ message: 'Join this room first.' });
        }
        const roomId = roomDoc.roomId;
        const limit = Math.max(1, Math.min(Number.parseInt(req.query.limit, 10) || 50, 100));
        const query = { roomId };
        if (req.query.pins === '1') {
            const pins = await Message.distinct('anchor.objectId', { roomId, 'anchor.objectId': { $exists: true } });
            return res.json({ pins });
        }
        if (req.query.objectId !== undefined) {
            if (!validObjectId(req.query.objectId)) return res.status(400).json({ message: 'Invalid board object.' });
            query['anchor.objectId'] = req.query.objectId;
        }
        if (req.query.before) {
            const [date, id] = String(req.query.before).split('|');
            const time = new Date(date);
            if (Number.isNaN(time.getTime()) || (id && !/^[a-f0-9]{24}$/i.test(id))) {
                return res.status(400).json({ message: 'Invalid message cursor' });
            }
            if (id) query.$or = [{ createdAt: { $lt: time } }, { createdAt: time, _id: { $lt: id } }];
            else query.createdAt = { $lt: time };
        }
        const page = await Message.find(query).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean();
        res.json({ messages: page.slice(0, limit).reverse(), hasMore: page.length > limit });
    } catch (error) {
        logger.error({ err: error }, 'get_messages_error');
        res.status(500).json({ message: 'Server error fetching messages' });
    }
};

// @desc    Rename a room (owner-only)
// @route   PATCH /api/rooms/:roomId
// @access  Private (Host only)
export const renameRoom = async (req, res) => {
    try {
        const rawName = req.body?.name;
        if (typeof rawName !== 'string') {
            return res.status(400).json({ message: 'Room name must be a string between 1 and 80 characters' });
        }
        const trimmedName = rawName.trim();
        if (trimmedName.length < 1 || trimmedName.length > 80) {
            return res.status(400).json({ message: 'Room name must be between 1 and 80 characters' });
        }

        const rawRoomId = String(req.params.roomId || '').trim();
        const candidateIds = rawRoomId === rawRoomId.toUpperCase()
            ? [rawRoomId]
            : [rawRoomId, rawRoomId.toUpperCase()];

        const room = await Room.findOne({ roomId: { $in: candidateIds }, isActive: true });
        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }

        if (room.host.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Only the room owner can rename this room' });
        }

        room.name = trimmedName;
        await room.save();

        await room.populate('host', 'name email avatar');
        await room.populate('participants', 'name email avatar');

        const io = req.app?.get?.('io');
        if (io) {
            io.to(room.roomId).emit('room-renamed', { roomId: room.roomId, name: room.name });
        }

        logger.info(
            { roomId: room.roomId, roomName: room.name, hostId: req.user._id.toString() },
            'room_renamed'
        );

        res.json({ room });
    } catch (error) {
        logger.error({ err: error, userId: req.user?._id?.toString?.() }, 'rename_room_error');
        res.status(500).json({ message: 'Server error renaming room' });
    }
};
