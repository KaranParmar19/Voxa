import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User.js';
import logger from '../lib/logger.js';

// Generate JWT token
const generateToken = (userId) => {
    return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
        expiresIn: '30d',
    });
};

// ── Short-lived auth code store for secure OAuth callback ──
// Instead of passing JWT in the URL (logged in browser history, Referer headers, etc.),
// we issue a one-time code that the client exchanges for the JWT via a POST request.
const authCodeStore = new Map(); // code → { userId, expiresAt }
const AUTH_CODE_TTL_MS = 60_000; // 60 seconds

const generateAuthCode = (userId) => {
    const code = crypto.randomBytes(32).toString('hex');
    authCodeStore.set(code, {
        userId,
        expiresAt: Date.now() + AUTH_CODE_TTL_MS,
    });
    // Cleanup expired codes periodically
    if (authCodeStore.size > 1000) {
        const now = Date.now();
        for (const [k, v] of authCodeStore) {
            if (v.expiresAt < now) authCodeStore.delete(k);
        }
    }
    return code;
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
                _id: user._id,
                name: user.name,
                email: user.email,
                avatar: user.avatar,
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
            _id: user._id,
            name: user.name,
            email: user.email,
            avatar: user.avatar,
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
        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.json({
            _id: user._id,
            name: user.name,
            email: user.email,
            avatar: user.avatar,
        });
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

// @desc    Google auth callback — issue a one-time code, NOT a JWT in URL
// @route   GET /api/auth/google/callback
// @access  Public
export const googleCallback = (req, res) => {
    try {
        const code = generateAuthCode(req.user._id);
        logger.info({ userId: req.user._id.toString() }, 'google_oauth_callback_success');
        res.redirect(`${process.env.CLIENT_URL}/?code=${code}`);
    } catch (error) {
        logger.error({ err: error }, 'google_callback_error');
        res.redirect(`${process.env.CLIENT_URL}/login?error=Google auth failed`);
    }
};

// @desc    Exchange one-time auth code for JWT
// @route   POST /api/auth/exchange-code
// @access  Public
export const exchangeCode = async (req, res) => {
    try {
        const { code } = req.body;
        if (!code) {
            return res.status(400).json({ message: 'Auth code is required' });
        }

        const entry = authCodeStore.get(code);
        if (!entry) {
            return res.status(401).json({ message: 'Invalid or expired auth code' });
        }

        // One-time use: delete immediately
        authCodeStore.delete(code);

        // Check expiry
        if (Date.now() > entry.expiresAt) {
            return res.status(401).json({ message: 'Auth code has expired' });
        }

        const user = await User.findById(entry.userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        logger.info({ userId: user._id.toString() }, 'auth_code_exchanged');
        res.json({
            _id: user._id,
            name: user.name,
            email: user.email,
            avatar: user.avatar,
            token: generateToken(user._id),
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
        const expectedClientId = process.env.GOOGLE_CLIENT_ID;
        if (!expectedClientId) {
            return res.status(503).json({ message: 'Google authentication is not configured on the server' });
        }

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
                `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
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
                `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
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

        const normalizedEmail = email.toLowerCase().trim();
        let user = await User.findOne({ googleId });

        if (!user) {
            user = await User.findOne({ email: normalizedEmail });
            if (user) {
                user.googleId = googleId;
                if (picture && (!user.avatar || user.avatar.includes('ui-avatars.com'))) {
                    user.avatar = picture;
                }
                await user.save();
            } else {
                const fallbackName = normalizedEmail.split('@')[0] || 'Voxa User';
                const rawName = (displayName || fallbackName).trim();
                const safeName = rawName.length >= 2 ? rawName : `${rawName} User`;
                user = await User.create({
                    name: safeName,
                    email: normalizedEmail,
                    googleId,
                    ...(picture ? { avatar: picture } : {}),
                });
            }
        }

        logger.info({ userId: user._id.toString() }, 'google_token_auth_success');
        return res.status(200).json({
            _id: user._id,
            name: user.name,
            email: user.email,
            avatar: user.avatar,
            token: generateToken(user._id),
        });
    } catch (error) {
        logger.error({ err: error }, 'google_token_auth_error');
        return res.status(500).json({ message: 'Server error during Google authentication' });
    }
};
