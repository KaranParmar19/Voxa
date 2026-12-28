import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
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

router.post('/create', protect, createInvite);
router.post('/join', protect, joinViaInvite);
router.put('/access', protect, updateAccess);
router.put('/role', protect, updateParticipantRole);
router.delete('/kick', protect, kickParticipant);
router.get('/:roomId', protect, getRoomInvites);
router.delete('/:token', protect, revokeInvite);

export default router;
