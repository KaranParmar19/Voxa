import express from 'express';
import { createRoom, joinRoom, getRoom, getMyRooms, deleteRoom, deleteAllRooms, getMessages, renameRoom } from '../controllers/roomController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateRoomInput, validateRoomRenameInput } from '../middleware/validationMiddleware.js';
import { rateLimitRooms } from '../middleware/rateLimitHttpMiddleware.js';

const router = express.Router();

router.post('/create', protect, rateLimitRooms, validateRoomInput, createRoom);
router.post('/join', protect, rateLimitRooms, validateRoomInput, joinRoom);
router.get('/my-rooms', protect, getMyRooms);
router.delete('/all', protect, rateLimitRooms, deleteAllRooms);
router.patch('/:roomId', protect, rateLimitRooms, validateRoomRenameInput, renameRoom);
router.delete('/:roomId', protect, rateLimitRooms, deleteRoom);
router.get('/:roomId/messages', protect, getMessages);
router.get('/:roomId', protect, getRoom);

export default router;
