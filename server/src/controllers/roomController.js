import crypto from 'crypto';
import Room from '../models/Room.js';
import Message from '../models/Message.js';
import logger from '../lib/logger.js';

// Generate a cryptographically secure 6-character room ID
const generateRoomId = () => {
    // crypto.randomBytes is CSPRNG — not guessable like Math.random()
    const bytes = crypto.randomBytes(4);
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
        result += chars.charAt(bytes[i % bytes.length] % chars.length);
    }
    return result;
};

// @desc    Create a new room
// @route   POST /api/rooms/create
// @access  Private
export const createRoom = async (req, res) => {
    try {
        const { name } = req.body;

        // Retry loop with unique index as the safety net (no TOCTOU race)
        let room = null;
        for (let attempt = 0; attempt < 5; attempt++) {
            try {
                const roomId = generateRoomId();
                room = await Room.create({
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

        const room = await Room.findOne({ roomId: roomId.toUpperCase() });

        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }

        if (!room.isActive) {
            return res.status(400).json({ message: 'This room is no longer active' });
        }

        // Check if user is already in the room
        const isParticipant = room.participants.includes(req.user._id);

        if (!isParticipant) {
            room.participants.push(req.user._id);
            await room.save();
        }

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

// @desc    Get room details
// @route   GET /api/rooms/:roomId
// @access  Private
export const getRoom = async (req, res) => {
    try {
        const room = await Room.findOne({ roomId: req.params.roomId })
            .populate('host', 'name email avatar')
            .populate('participants', 'name email avatar');

        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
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
            .select('roomId name host participants updatedAt isActive');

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
        const room = await Room.findOne({ roomId: req.params.roomId });
        if (!room) return res.status(404).json({ message: 'Room not found' });

        // Remove user from participants
        room.participants = room.participants.filter(
            p => p.toString() !== req.user._id.toString()
        );

        if (room.participants.length === 0) {
            await Room.deleteOne({ _id: room._id });
            // Also clean up messages for the deleted room
            await Message.deleteMany({ roomId: req.params.roomId });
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
        const { roomId } = req.params;
        const limit = Math.min(parseInt(req.query.limit) || 50, 100);
        const before = req.query.before; // cursor: ISO date string

        const query = { roomId };
        if (before) {
            query.createdAt = { $lt: new Date(before) };
        }

        const messages = await Message.find(query)
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean();

        // Return in chronological order
        messages.reverse();

        const hasMore = messages.length === limit;

        res.json({ messages, hasMore });
    } catch (error) {
        logger.error({ err: error }, 'get_messages_error');
        res.status(500).json({ message: 'Server error fetching messages' });
    }
};
