import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { rateLimitInvites } from '../middleware/rateLimitHttpMiddleware.js';
import {
    updateAccess,
    createInvite,
    joinViaInvite,
    getRoomInvites,
    revokeInvite,
    updateParticipantRole,
    kickParticipant,
} from '../controllers/inviteController.js';

const router = express.Router();

router.post('/create', protect, rateLimitInvites, createInvite);
router.post('/join', protect, rateLimitInvites, joinViaInvite);
router.put('/access', protect, rateLimitInvites, updateAccess);
router.put('/role', protect, rateLimitInvites, updateParticipantRole);
router.delete('/kick', protect, rateLimitInvites, kickParticipant);
router.get('/:roomId', protect, getRoomInvites);
router.delete('/:token', protect, rateLimitInvites, revokeInvite);

export default router;
