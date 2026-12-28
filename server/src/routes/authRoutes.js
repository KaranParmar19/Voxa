import express from 'express';
import passport from 'passport';
import { signup, login, getMe, updateMe, getUserCount, googleCallback, exchangeCode, googleTokenAuth } from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateAuthInput, validateProfileUpdateInput } from '../middleware/validationMiddleware.js';
import { rateLimitLogin, rateLimitSignup } from '../middleware/rateLimitHttpMiddleware.js';

const router = express.Router();

// Public routes with validation and rate limiting
router.post('/signup', rateLimitSignup, validateAuthInput, signup);
router.post('/login', rateLimitLogin, validateAuthInput, login);
router.post('/exchange-code', exchangeCode); // OAuth code → JWT exchange
router.get('/user-count', getUserCount);

// Google Auth
router.post('/google/token', rateLimitLogin, googleTokenAuth);
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'], prompt: 'select_account' }));
router.get(
    '/google/callback',
    passport.authenticate('google', { failureRedirect: '/login' }),
    googleCallback
);

// Protected routes
router.get('/me', protect, getMe);
router.put('/me', protect, validateProfileUpdateInput, updateMe);

export default router;
