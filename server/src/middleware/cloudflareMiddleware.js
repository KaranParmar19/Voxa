import logger from '../lib/logger.js';
import { getTurnstileHostnames, isTurnstileConfigured } from '../config/env.js';

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1']);

/**
 * Resolve the real client IP, honoring Cloudflare's CF-Connecting-IP header
 * when traffic arrives through Cloudflare's edge network.
 */
export const getClientIp = (req) => {
    const cfIp = req.headers?.['cf-connecting-ip'];
    if (typeof cfIp === 'string' && cfIp.trim()) {
        return cfIp.trim();
    }
    return req.ip || req.socket?.remoteAddress || 'unknown';
};

/**
 * Attach normalized Cloudflare metadata (client IP, ray ID, country) onto req
 * for structured logging and rate-limiting accuracy.
 */
export const cloudflareContext = (req, _res, next) => {
    req.clientIp = getClientIp(req);
    const ray = req.headers?.['cf-ray'];
    if (typeof ray === 'string' && ray.trim()) {
        req.cfRay = ray.trim();
    }
    next();
};

/**
 * Canonical Cloudflare Turnstile server-side Siteverify middleware.
 * - Inactive (passes through) when TURNSTILE_SECRET is not configured, so local dev
 *   and existing tests run without friction.
 * - When TURNSTILE_SECRET is configured, enforces single-use token verification,
 *   expected action match, and approved frontend hostname allowlist, failing closed (403).
 */
export const verifyTurnstile = (expectedAction) => {
    return async (req, res, next) => {
        if (!isTurnstileConfigured()) {
            return next();
        }

        const isProduction = process.env.NODE_ENV === 'production';
        const allowedHostnames = getTurnstileHostnames().filter(
            (hostname) => !isProduction || !LOCAL_HOSTNAMES.has(hostname.toLowerCase())
        );
        const expectedHostnames = new Set(allowedHostnames);

        const token = req.body?.['cf-turnstile-response'] || req.headers?.['cf-turnstile-response'];
        if (
            typeof token !== 'string' ||
            token.length === 0 ||
            token.length > 2048 ||
            expectedHostnames.size === 0
        ) {
            logger.warn(
                { action: expectedAction, ip: getClientIp(req), hasAllowlist: expectedHostnames.size > 0 },
                'turnstile_rejected_missing_or_unconfigured'
            );
            return res.status(403).json({ message: 'Bot verification failed. Please retry.' });
        }

        let result;
        try {
            const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                signal: AbortSignal.timeout(10_000),
                body: new URLSearchParams({
                    secret: process.env.TURNSTILE_SECRET.trim(),
                    response: token,
                    remoteip: getClientIp(req),
                }),
            });
            if (!response.ok) {
                throw new Error(`siteverify HTTP ${response.status}`);
            }
            result = await response.json();
        } catch (err) {
            logger.error({ err, action: expectedAction, ip: getClientIp(req) }, 'turnstile_siteverify_error');
            return res.status(403).json({ message: 'Bot verification failed. Please retry.' });
        }

        if (
            !result?.success ||
            (expectedAction && result.action !== expectedAction) ||
            !expectedHostnames.has(result.hostname)
        ) {
            logger.warn(
                {
                    action: expectedAction,
                    receivedAction: result?.action,
                    hostname: result?.hostname,
                    errorCodes: result?.['error-codes'],
                    ip: getClientIp(req),
                },
                'turnstile_verification_failed'
            );
            return res.status(403).json({ message: 'Bot verification failed. Please retry.' });
        }

        return next();
    };
};
