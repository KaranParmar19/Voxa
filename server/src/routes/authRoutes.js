import express from 'express';
import {
    signup,
    login,
    getMe,
    updateMe,
    getUserCount,
    getAuthProviders,
    googleAuthStart,
    googleAuthCallback,
    exchangeCode,
    googleTokenAuth,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateAuthInput, validateProfileUpdateInput } from '../middleware/validationMiddleware.js';
import { rateLimitLogin, rateLimitSignup } from '../middleware/rateLimitHttpMiddleware.js';

const router = express.Router();

// Public routes with validation and rate limiting
router.get('/providers', getAuthProviders);
router.post('/signup', rateLimitSignup, validateAuthInput, signup);
router.post('/login', rateLimitLogin, validateAuthInput, login);
router.post('/exchange-code', exchangeCode); // OAuth one-time code → JWT exchange
router.get('/user-count', getUserCount);

// Google Auth (GIS token + OAuth 2.0 redirect flow)
router.post('/google/token', rateLimitLogin, googleTokenAuth);
router.get('/google', googleAuthStart);
router.get('/google/callback', googleAuthCallback);

// Protected routes
router.get('/me', protect, getMe);
router.put('/me', protect, validateProfileUpdateInput, updateMe);

export default router;
