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
    const candidates = [
        process.env.SERVER_URL,
        process.env.RENDER_EXTERNAL_URL,
        process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : '',
    ];
    const resolved = candidates.find((val) => typeof val === 'string' && val.trim().length > 0 && !isPlaceholderValue(val));
    const raw = resolved || `http://localhost:${fallbackPort}`;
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

export const isTurnstileConfigured = () => {
    const secret = process.env.TURNSTILE_SECRET;
    return !isPlaceholderValue(secret) && secret.trim().length >= 16;
};

export const getTurnstileHostnames = () => {
    const raw = process.env.TURNSTILE_HOSTNAMES || '';
    const explicit = raw
        .split(',')
        .map((h) => h.trim())
        .filter(Boolean);
    if (explicit.length > 0) return explicit;

    // Derive default hostnames from CLIENT_URL origins
    const derived = [];
    for (const origin of getAllowedOrigins()) {
        try {
            const parsed = new URL(origin);
            if (parsed.hostname) derived.push(parsed.hostname);
        } catch {
            // Skip malformed origin
        }
    }
    return derived;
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

/**
 * Fail-fast production environment validator.
 * Prevents deploying with placeholder credentials or insecure defaults.
 */
export const validateProductionEnv = () => {
    if (process.env.NODE_ENV !== 'production') return;

    const errors = [];
    if (isPlaceholderValue(process.env.MONGO_URI)) {
        errors.push('MONGO_URI is missing or uses a placeholder value.');
    }
    if (isPlaceholderValue(process.env.JWT_SECRET) || process.env.JWT_SECRET.trim().length < 32) {
        errors.push('JWT_SECRET must be set to a strong secret of at least 32 characters in production.');
    }

    if (errors.length > 0) {
        logger.fatal({ errors }, 'production_env_validation_failed');
        throw new Error(`Invalid production environment: ${errors.join(' ')}`);
    }

    const origins = getAllowedOrigins();
    if (origins.some((o) => /localhost|127\.0\.0\.1/i.test(o))) {
        logger.warn({ allowedOrigins: origins }, 'production_client_url_contains_localhost');
    }
    if (isGoogleOAuthConfigured() && /localhost|127\.0\.0\.1/i.test(getGoogleCallbackUrl())) {
        logger.warn({ callbackUrl: getGoogleCallbackUrl() }, 'production_google_callback_points_to_localhost');
    }
    if (!process.env.METRICS_TOKEN) {
        logger.info('METRICS_TOKEN not set — /metrics endpoint disabled in production');
    }
};
