import express from 'express';
import { createRoom, joinRoom, getRoom, getMyRooms, deleteRoom, deleteAllRooms, getMessages } from '../controllers/roomController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateRoomInput } from '../middleware/validationMiddleware.js';

const router = express.Router();

router.post('/create', protect, validateRoomInput, createRoom);
router.post('/join', protect, validateRoomInput, joinRoom);
router.get('/my-rooms', protect, getMyRooms);
router.delete('/all', protect, deleteAllRooms);
router.delete('/:roomId', protect, deleteRoom);
router.get('/:roomId/messages', protect, getMessages);
router.get('/:roomId', protect, getRoom);

export default router;
