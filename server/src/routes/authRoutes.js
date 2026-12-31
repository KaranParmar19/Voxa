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
import {
    rateLimitAuth,
    rateLimitExchangeCode,
    rateLimitLogin,
    rateLimitSignup,
} from '../middleware/rateLimitHttpMiddleware.js';
import { verifyTurnstile } from '../middleware/cloudflareMiddleware.js';

const router = express.Router();

// Public routes with validation, rate limiting, and optional Cloudflare Turnstile verification
router.get('/providers', getAuthProviders);
router.post('/signup', rateLimitSignup, verifyTurnstile('signup'), validateAuthInput, signup);
router.post('/login', rateLimitLogin, verifyTurnstile('login'), validateAuthInput, login);
router.post('/exchange-code', rateLimitExchangeCode, exchangeCode); // OAuth one-time code -> JWT exchange
router.get('/user-count', getUserCount);

// Google Auth (GIS token + OAuth 2.0 redirect flow)
router.post('/google/token', rateLimitLogin, googleTokenAuth);
router.get('/google', rateLimitAuth, googleAuthStart);
router.get('/google/callback', rateLimitAuth, googleAuthCallback);

// Protected routes
router.get('/me', protect, getMe);
router.put('/me', protect, validateProfileUpdateInput, updateMe);

export default router;
