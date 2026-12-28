import express from 'express';
import { createRoom, joinRoom, getRoom, getMyRooms, deleteRoom, deleteAllRooms, getMessages, renameRoom } from '../controllers/roomController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateRoomInput, validateRoomRenameInput } from '../middleware/validationMiddleware.js';

const router = express.Router();

router.post('/create', protect, validateRoomInput, createRoom);
router.post('/join', protect, validateRoomInput, joinRoom);
router.get('/my-rooms', protect, getMyRooms);
router.delete('/all', protect, deleteAllRooms);
router.patch('/:roomId', protect, validateRoomRenameInput, renameRoom);
router.delete('/:roomId', protect, deleteRoom);
router.get('/:roomId/messages', protect, getMessages);
router.get('/:roomId', protect, getRoom);

export default router;
