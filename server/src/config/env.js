import crypto from 'crypto';
import logger from '../lib/logger.js';

const PLACEHOLDER_REGEX = /^(your_|change_this|placeholder|example)/i;

let fallbackSessionSecret = null;
let warnedMissingSessionSecret = false;

export const isPlaceholderValue = (value) => {
    if (typeof value !== 'string') return true;
    const trimmed = value.trim();
    if (!trimmed) return true;
    return PLACEHOLDER_REGEX.test(trimmed) || /your_.*_here|change_this_in_production/i.test(trimmed);
};

export const getAllowedOrigins = () => {
    const raw = process.env.CLIENT_URL || 'http://localhost:5173';
    const origins = raw
        .split(',')
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter(Boolean);
    return origins.length > 0 ? origins : ['http://localhost:5173'];
};

export const getPrimaryClientUrl = () => getAllowedOrigins()[0];

export const getServerUrl = () => {
    const fallbackPort = process.env.PORT || 5001;
    const raw = process.env.SERVER_URL || `http://localhost:${fallbackPort}`;
    return raw.trim().replace(/\/+$/, '');
};

export const getGoogleCallbackUrl = () => {
    if (process.env.GOOGLE_CALLBACK_URL && !isPlaceholderValue(process.env.GOOGLE_CALLBACK_URL)) {
        return process.env.GOOGLE_CALLBACK_URL.trim();
    }
    return `${getServerUrl()}/api/auth/google/callback`;
};

export const isGoogleTokenAuthConfigured = () => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    return !isPlaceholderValue(clientId) && clientId.trim().length > 20;
};

export const isGoogleOAuthConfigured = () => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    return (
        !isPlaceholderValue(clientId) &&
        !isPlaceholderValue(clientSecret) &&
        clientId.trim().length > 20 &&
        clientSecret.trim().length > 20
    );
};

export const getSessionSecret = () => {
    if (process.env.SESSION_SECRET && !isPlaceholderValue(process.env.SESSION_SECRET)) {
        return process.env.SESSION_SECRET.trim();
    }
    if (process.env.JWT_SECRET && !isPlaceholderValue(process.env.JWT_SECRET)) {
        if (!warnedMissingSessionSecret && process.env.NODE_ENV !== 'test') {
            warnedMissingSessionSecret = true;
            logger.warn('SESSION_SECRET is not set — falling back to JWT_SECRET');
        }
        return process.env.JWT_SECRET.trim();
    }
    if (!fallbackSessionSecret) {
        fallbackSessionSecret = crypto.randomBytes(32).toString('hex');
    }
    return fallbackSessionSecret;
};
