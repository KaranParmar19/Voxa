import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import passport from 'passport';
import User from '../models/User.js';
import AuthCode from '../models/AuthCode.js';
import logger from '../lib/logger.js';
import {
    getPrimaryClientUrl,
    getSessionSecret,
    isGoogleOAuthConfigured,
    isGoogleTokenAuthConfigured,
    isTurnstileConfigured,
} from '../config/env.js';
import { findOrCreateGoogleUser } from '../services/googleAuthService.js';

// Generate JWT token
const generateToken = (userId) => {
    return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
        expiresIn: '30d',
    });
};

const formatAuthUser = (user) => ({
    _id: user._id,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    hasPassword: Boolean(user.password),
    googleLinked: Boolean(user.googleId),
});

// ── Safe relative redirect sanitization (prevents open redirects) ──
export const sanitizeNextPath = (rawNext, rawRoom, rawInvite) => {
    if (typeof rawNext === 'string' && rawNext.trim()) {
        const candidate = rawNext.trim();
        if (
            candidate.startsWith('/') &&
            !candidate.startsWith('//') &&
            !candidate.startsWith('/\\') &&
            !/[\r\n\0]/.test(candidate)
        ) {
            try {
                const parsed = new URL(candidate, 'http://voxa.local');
                if (parsed.origin === 'http://voxa.local' && parsed.pathname.startsWith('/')) {
                    const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`;
                    // Avoid looping back onto login/signup/root auth query
                    if (!normalized.startsWith('/api/')) {
                        return normalized;
                    }
                }
            } catch {
                // Fall through to default
            }
        }
    }

    if (typeof rawRoom === 'string' && /^[a-z0-9]{6}$/i.test(rawRoom.trim())) {
        const roomId = rawRoom.trim().toUpperCase();
        if (rawInvite !== undefined && rawInvite !== null) {
            return `/join/${roomId}?invite=${encodeURIComponent(String(rawInvite))}`;
        }
        return `/room/${roomId}`;
    }

    return '/dashboard';
};

export const sanitizeFromPage = (rawFrom) => {
    return rawFrom === 'signup' ? 'signup' : 'login';
};

// ── HMAC-signed short-lived OAuth state (survives restarts, prevents tampering) ──
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

const signOAuthStatePayload = (encodedPayload) => {
    return crypto
        .createHmac('sha256', getSessionSecret())
        .update(encodedPayload)
        .digest('base64url');
};

export const createOAuthState = ({ next = '/dashboard', from = 'login' } = {}) => {
    const payload = {
        next: sanitizeNextPath(next),
        from: sanitizeFromPage(from),
        nonce: crypto.randomBytes(12).toString('base64url'),
        exp: Date.now() + OAUTH_STATE_TTL_MS,
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = signOAuthStatePayload(encoded);
    return `${encoded}.${sig}`;
};

export const parseOAuthState = (stateParam) => {
    const fallback = { next: '/dashboard', from: 'login', valid: false };
    if (typeof stateParam !== 'string' || !stateParam.includes('.')) {
        return fallback;
    }

    const parts = stateParam.split('.');
    if (parts.length !== 2) return fallback;
    const [encoded, sig] = parts;
    if (!encoded || !sig) return fallback;

    const expectedSig = signOAuthStatePayload(encoded);
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return fallback;
    }

    try {
        const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
        if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
            return fallback;
        }
        return {
            next: sanitizeNextPath(parsed.next),
            from: sanitizeFromPage(parsed.from),
            valid: true,
        };
    } catch {
        return fallback;
    }
};

const buildOAuthErrorRedirect = (errorCode, { from = 'login', next = '/dashboard' } = {}) => {
    const clientUrl = getPrimaryClientUrl();
    const safeFrom = sanitizeFromPage(from);
    const safeNext = sanitizeNextPath(next);
    const params = new URLSearchParams({ oauth_error: errorCode });
    if (safeNext && safeNext !== '/dashboard') {
        params.set('next', safeNext);
    }
    return `${clientUrl}/${safeFrom}?${params.toString()}`;
};

// ── Short-lived, horizontally scalable auth code store (MongoDB TTL + SHA-256 hash) ──
// Instead of passing JWT in the URL or relying on single-process RAM,
// we persist only the SHA-256 hash of a one-time 256-bit code in MongoDB
// and consume it atomically via findOneAndDelete.
const AUTH_CODE_TTL_MS = 60_000; // 60 seconds

const hashAuthCode = (code) => crypto.createHash('sha256').update(String(code)).digest('hex');

export const generateAuthCode = async (userId, next = '/dashboard') => {
    const code = crypto.randomBytes(32).toString('hex');
    await AuthCode.create({
        codeHash: hashAuthCode(code),
        userId,
        next: sanitizeNextPath(next),
        expiresAt: new Date(Date.now() + AUTH_CODE_TTL_MS),
    });
    return code;
};

// @desc    Public capability endpoint for auth providers
// @route   GET /api/auth/providers
// @access  Public
export const getAuthProviders = (req, res) => {
    const payload = {
        google: isGoogleOAuthConfigured(),
        googleTokenAuth: isGoogleTokenAuthConfigured(),
    };
    if (isTurnstileConfigured()) {
        payload.turnstile = true;
        if (process.env.TURNSTILE_SITE_KEY) {
            payload.turnstileSiteKey = process.env.TURNSTILE_SITE_KEY.trim();
        }
    }
    res.json(payload);
};

// @desc    Register new user
// @route   POST /api/auth/signup
// @access  Public
export const signup = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        // Validation (already done by middleware, but double-check)
        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Please provide all required fields' });
        }

        // Check if user already exists
        const userExists = await User.findOne({ email });
        if (userExists) {
            // Don't reveal whether email exists (security best practice)
            return res.status(400).json({ message: 'Unable to create account. Please try again or use a different email.' });
        }

        // Create user
        const user = await User.create({
            name,
            email,
            password,
        });

        if (user) {
            logger.info({ userId: user._id.toString() }, 'user_signup_success');
            res.status(201).json({
                ...formatAuthUser(user),
                hasPassword: true,
                token: generateToken(user._id),
            });
        } else {
            res.status(400).json({ message: 'Unable to create account' });
        }
    } catch (error) {
        logger.error({ err: error }, 'signup_error');
        // Don't expose error details in production
        res.status(500).json({ message: 'Server error during signup' });
    }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
export const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Validation
        if (!email || !password) {
            return res.status(400).json({ message: 'Please provide email and password' });
        }

        // Find user by email (include password for comparison)
        const user = await User.findOne({ email }).select('+password');

        if (!user) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        // Check if user has a password (they might be a Google OAuth user)
        if (!user.password) {
            return res.status(401).json({ message: 'This account uses Google Sign-In. Please use Google to log in.' });
        }

        // Check password
        const isPasswordCorrect = await user.comparePassword(password);

        if (!isPasswordCorrect) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        logger.info({ userId: user._id.toString() }, 'user_login_success');
        res.json({
            ...formatAuthUser(user),
            token: generateToken(user._id),
        });
    } catch (error) {
        logger.error({ err: error }, 'login_error');
        res.status(500).json({ message: 'Server error during login' });
    }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('+password').lean();

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.json(formatAuthUser(user));
    } catch (error) {
        logger.error({ err: error }, 'get_me_error');
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Update current user profile (name)
// @route   PUT /api/auth/me
// @access  Private
export const updateMe = async (req, res) => {
    try {
        const rawName = req.body?.name;
        if (typeof rawName !== 'string') {
            return res.status(400).json({ message: 'Name must be a string between 1 and 60 characters' });
        }
        const trimmedName = rawName.trim();
        if (trimmedName.length < 1 || trimmedName.length > 60) {
            return res.status(400).json({ message: 'Name must be between 1 and 60 characters' });
        }

        const user = await User.findByIdAndUpdate(
            req.user._id,
            { name: trimmedName },
            { new: true }
        ).select('-password');

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        logger.info({ userId: user._id.toString() }, 'user_profile_updated');
        res.json({
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                avatar: user.avatar,
            },
        });
    } catch (error) {
        logger.error({ err: error, userId: req.user?._id?.toString?.() }, 'update_me_error');
        res.status(500).json({ message: 'Server error updating profile' });
    }
};

// @desc    Get total user count
// @route   GET /api/auth/user-count
// @access  Public
export const getUserCount = async (req, res) => {
    try {
        const count = await User.countDocuments();
        res.json({ count });
    } catch (error) {
        logger.error({ err: error }, 'user_count_error');
        res.status(500).json({ count: 0 });
    }
};

// @desc    Initiate Google OAuth 2.0 redirect with signed state
// @route   GET /api/auth/google
// @access  Public
export const googleAuthStart = (req, res, next) => {
    const safeNext = sanitizeNextPath(req.query?.next, req.query?.room, req.query?.invite);
    const safeFrom = sanitizeFromPage(req.query?.from);

    if (!isGoogleOAuthConfigured()) {
        logger.warn('google_oauth_start_not_configured');
        return res.redirect(buildOAuthErrorRedirect('google_not_configured', { from: safeFrom, next: safeNext }));
    }

    const state = createOAuthState({ next: safeNext, from: safeFrom });

    return passport.authenticate('google', {
        scope: ['profile', 'email'],
        prompt: 'select_account',
        session: false,
        state,
    })(req, res, next);
};

// @desc    Google OAuth callback — validates signed state, issues one-time code, preserves safe redirect
// @route   GET /api/auth/google/callback
// @access  Public
export const googleAuthCallback = (req, res, next) => {
    const parsedState = parseOAuthState(req.query?.state);

    if (!isGoogleOAuthConfigured()) {
        return res.redirect(buildOAuthErrorRedirect('google_not_configured', parsedState));
    }

    // Handle user cancellation or provider-level errors cleanly
    if (req.query?.error) {
        const errorCode = req.query.error === 'access_denied' ? 'access_denied' : 'oauth_failed';
        logger.info({ oauthError: req.query.error }, 'google_oauth_callback_provider_error');
        return res.redirect(buildOAuthErrorRedirect(errorCode, parsedState));
    }

    // Enforce signed OAuth state to prevent login-CSRF attacks
    if (!parsedState.valid) {
        logger.warn('google_oauth_callback_invalid_state');
        return res.redirect(buildOAuthErrorRedirect('invalid_state', parsedState));
    }

    return passport.authenticate('google', { session: false }, async (err, user, info) => {
        if (err) {
            logger.error({ err }, 'google_oauth_callback_strategy_error');
            return res.redirect(buildOAuthErrorRedirect('oauth_failed', parsedState));
        }

        if (!user) {
            const errorCode = info?.code || 'oauth_failed';
            logger.warn({ info }, 'google_oauth_callback_no_user');
            return res.redirect(buildOAuthErrorRedirect(errorCode, parsedState));
        }

        try {
            const code = await generateAuthCode(user._id, parsedState.next);
            logger.info({ userId: user._id.toString() }, 'google_oauth_callback_success');
            const params = new URLSearchParams({ code, next: parsedState.next });
            return res.redirect(`${getPrimaryClientUrl()}/?${params.toString()}`);
        } catch (error) {
            logger.error({ err: error }, 'google_callback_error');
            return res.redirect(buildOAuthErrorRedirect('oauth_failed', parsedState));
        }
    })(req, res, next);
};

// Legacy alias kept for compatibility
export const googleCallback = async (req, res) => {
    try {
        const parsedState = parseOAuthState(req.query?.state);
        if (!parsedState.valid) {
            return res.redirect(buildOAuthErrorRedirect('invalid_state', parsedState));
        }
        const code = await generateAuthCode(req.user._id, parsedState.next);
        logger.info({ userId: req.user._id.toString() }, 'google_oauth_callback_success');
        const params = new URLSearchParams({ code, next: parsedState.next });
        res.redirect(`${getPrimaryClientUrl()}/?${params.toString()}`);
    } catch (error) {
        logger.error({ err: error }, 'google_callback_error');
        res.redirect(buildOAuthErrorRedirect('oauth_failed'));
    }
};

// @desc    Exchange one-time auth code for JWT (atomic across horizontally scaled instances)
// @route   POST /api/auth/exchange-code
// @access  Public
export const exchangeCode = async (req, res) => {
    try {
        const { code } = req.body || {};
        if (!code || typeof code !== 'string' || code.length > 128) {
            return res.status(400).json({ message: 'Auth code is required' });
        }

        // Atomic one-time consumption: prevents replay races across multiple replicas
        const entry = await AuthCode.findOneAndDelete({
            codeHash: hashAuthCode(code),
            expiresAt: { $gt: new Date() },
        }).lean();

        if (!entry) {
            return res.status(401).json({ message: 'Invalid or expired auth code' });
        }

        const user = await User.findById(entry.userId).select('+password').lean();
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        logger.info({ userId: user._id.toString() }, 'auth_code_exchanged');
        res.json({
            ...formatAuthUser(user),
            token: generateToken(user._id),
            next: sanitizeNextPath(entry.next),
        });
    } catch (error) {
        logger.error({ err: error }, 'exchange_code_error');
        res.status(500).json({ message: 'Server error exchanging auth code' });
    }
};

// @desc    Sign up or log in with a Google Identity Services accessToken or idToken
// @route   POST /api/auth/google/token
// @access  Public
export const googleTokenAuth = async (req, res) => {
    try {
        if (!isGoogleTokenAuthConfigured()) {
            return res.status(503).json({ message: 'Google authentication is not configured on the server' });
        }
        const expectedClientId = process.env.GOOGLE_CLIENT_ID.trim();

        const { accessToken, idToken } = req.body || {};
        if (!accessToken && !idToken) {
            return res.status(400).json({ message: 'Google access token or ID token is required' });
        }

        let googleId;
        let email;
        let emailVerified = false;
        let displayName;
        let picture;

        if (idToken) {
            const infoRes = await fetch(
                `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
                { signal: AbortSignal.timeout(10_000) }
            );
            if (!infoRes.ok) {
                return res.status(401).json({ message: 'Invalid or expired Google token' });
            }
            const info = await infoRes.json();
            if (info.aud !== expectedClientId) {
                return res.status(401).json({ message: 'Google token audience mismatch' });
            }
            googleId = info.sub;
            email = info.email;
            emailVerified = info.email_verified === true || info.email_verified === 'true';
            displayName = info.name;
            picture = info.picture;
        } else {
            const tokenInfoRes = await fetch(
                `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`,
                { signal: AbortSignal.timeout(10_000) }
            );
            if (!tokenInfoRes.ok) {
                return res.status(401).json({ message: 'Invalid or expired Google access token' });
            }
            const tokenInfo = await tokenInfoRes.json();
            if (tokenInfo.aud !== expectedClientId && tokenInfo.azp !== expectedClientId) {
                return res.status(401).json({ message: 'Google token audience mismatch' });
            }

            const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: { Authorization: `Bearer ${accessToken}` },
                signal: AbortSignal.timeout(10_000),
            });
            if (!profileRes.ok) {
                return res.status(401).json({ message: 'Unable to fetch Google account profile' });
            }
            const profile = await profileRes.json();
            googleId = profile.sub;
            email = profile.email;
            emailVerified = profile.email_verified === true || profile.email_verified === 'true';
            displayName = profile.name;
            picture = profile.picture;
        }

        if (!googleId || !email) {
            return res.status(401).json({ message: 'Incomplete Google account information' });
        }
        if (!emailVerified) {
            return res.status(403).json({ message: 'Please verify your Google account email before signing in' });
        }

        const user = await findOrCreateGoogleUser({
            googleId,
            email,
            displayName,
            picture,
        });

        logger.info({ userId: user._id.toString() }, 'google_token_auth_success');
        return res.status(200).json({
            ...formatAuthUser(user),
            token: generateToken(user._id),
        });
    } catch (error) {
        logger.error({ err: error }, 'google_token_auth_error');
        return res.status(500).json({ message: 'Server error during Google authentication' });
    }
};
