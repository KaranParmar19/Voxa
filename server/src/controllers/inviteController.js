import crypto from 'crypto';
import Invite from '../models/Invite.js';
import Room from '../models/Room.js';
import logger from '../lib/logger.js';

// @desc    Create an invite link for a room
// @route   POST /api/invites/create
// @access  Private (host only)
export const createInvite = async (req, res) => {
    try {
        const { roomId, role = 'editor', expiresInHours = 24, maxUses = 0 } = req.body;

        // Verify room exists and user is the host
        const room = await Room.findOne({ roomId });
        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }
        if (room.host.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Only the room host can create invite links' });
        }

        const token = crypto.randomBytes(24).toString('base64url');
        const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);

        const invite = await Invite.create({
            roomId,
            token,
            role,
            expiresAt,
            maxUses,
            createdBy: req.user._id,
        });

        logger.info({ roomId, role, token: token.slice(0, 8) + '...' }, 'invite_created');

        res.status(201).json({
            token: invite.token,
            role: invite.role,
            expiresAt: invite.expiresAt,
            maxUses: invite.maxUses,
            inviteUrl: `${process.env.CLIENT_URL || 'http://localhost:5173'}/join/${roomId}?invite=${token}`,
        });
    } catch (error) {
        logger.error({ err: error }, 'create_invite_error');
        res.status(500).json({ message: 'Server error creating invite' });
    }
};

// @desc    Join a room via invite token
// @route   POST /api/invites/join
// @access  Private
export const joinViaInvite = async (req, res) => {
    try {
        const { token } = req.body;

        if (!token) {
            return res.status(400).json({ message: 'Invite token is required' });
        }

        const invite = await Invite.findOne({ token });
        if (!invite) {
            return res.status(404).json({ message: 'Invite link is invalid or has expired' });
        }

        // Check expiry
        if (new Date() > invite.expiresAt) {
            await Invite.deleteOne({ _id: invite._id });
            return res.status(410).json({ message: 'This invite link has expired' });
        }

        // Check usage limit
        if (invite.maxUses > 0 && invite.usedBy.length >= invite.maxUses) {
            return res.status(410).json({ message: 'This invite link has reached its usage limit' });
        }

        const room = await Room.findOne({ roomId: invite.roomId });
        if (!room || !room.isActive) {
            return res.status(404).json({ message: 'Room not found or no longer active' });
        }

        // Add user to room if not already a participant
        const userId = req.user._id;
        const isParticipant = room.participants.some(p => p.toString() === userId.toString());

        if (!isParticipant) {
            room.participants.push(userId);
            room.participantRoles.set(userId.toString(), invite.role);
            await room.save();

            // Track usage
            invite.usedBy.push(userId);
            await invite.save();
        }

        logger.info({ roomId: invite.roomId, userId: userId.toString(), role: invite.role }, 'invite_join_success');

        res.json({
            roomId: room.roomId,
            name: room.name,
            role: invite.role,
        });
    } catch (error) {
        logger.error({ err: error }, 'join_via_invite_error');
        res.status(500).json({ message: 'Server error joining via invite' });
    }
};

// @desc    Get all active invites for a room
// @route   GET /api/invites/:roomId
// @access  Private (host only)
export const getRoomInvites = async (req, res) => {
    try {
        const { roomId } = req.params;

        const room = await Room.findOne({ roomId });
        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }
        if (room.host.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Only the host can view invites' });
        }

        const invites = await Invite.find({ roomId, expiresAt: { $gt: new Date() } })
            .select('token role expiresAt maxUses usedBy createdAt')
            .sort({ createdAt: -1 });

        res.json(invites);
    } catch (error) {
        logger.error({ err: error }, 'get_room_invites_error');
        res.status(500).json({ message: 'Server error fetching invites' });
    }
};

// @desc    Revoke an invite
// @route   DELETE /api/invites/:token
// @access  Private (host only)
export const revokeInvite = async (req, res) => {
    try {
        const { token } = req.params;
        const invite = await Invite.findOne({ token });

        if (!invite) {
            return res.status(404).json({ message: 'Invite not found' });
        }

        const room = await Room.findOne({ roomId: invite.roomId });
        if (!room || room.host.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Only the host can revoke invites' });
        }

        await Invite.deleteOne({ _id: invite._id });
        logger.info({ roomId: invite.roomId, token: token.slice(0, 8) + '...' }, 'invite_revoked');
        res.json({ message: 'Invite revoked' });
    } catch (error) {
        logger.error({ err: error }, 'revoke_invite_error');
        res.status(500).json({ message: 'Server error revoking invite' });
    }
};

// @desc    Update a participant's role
// @route   PUT /api/invites/role
// @access  Private (host only)
export const updateParticipantRole = async (req, res) => {
    try {
        const { roomId, userId, role } = req.body;

        if (!['editor', 'viewer'].includes(role)) {
            return res.status(400).json({ message: 'Role must be editor or viewer' });
        }

        const room = await Room.findOne({ roomId });
        if (!room) return res.status(404).json({ message: 'Room not found' });
        if (room.host.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Only the host can change roles' });
        }
        if (room.host.toString() === userId) {
            return res.status(400).json({ message: 'Cannot change the host role' });
        }

        room.participantRoles.set(userId, role);
        await room.save();

        logger.info({ roomId, userId, role }, 'participant_role_updated');
        res.json({ message: 'Role updated', userId, role });
    } catch (error) {
        logger.error({ err: error }, 'update_role_error');
        res.status(500).json({ message: 'Server error updating role' });
    }
};

// @desc    Kick a participant from the room
// @route   DELETE /api/invites/kick
// @access  Private (host only)
export const kickParticipant = async (req, res) => {
    try {
        const { roomId, userId } = req.body;

        const room = await Room.findOne({ roomId });
        if (!room) return res.status(404).json({ message: 'Room not found' });
        if (room.host.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Only the host can kick participants' });
        }
        if (room.host.toString() === userId) {
            return res.status(400).json({ message: 'Cannot kick the host' });
        }

        room.participants = room.participants.filter(p => p.toString() !== userId);
        room.participantRoles.delete(userId);
        await room.save();

        logger.info({ roomId, kickedUserId: userId }, 'participant_kicked');
        res.json({ message: 'Participant removed' });
    } catch (error) {
        logger.error({ err: error }, 'kick_participant_error');
        res.status(500).json({ message: 'Server error' });
    }
};
