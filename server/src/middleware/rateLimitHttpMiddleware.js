import { RateLimiterMemory } from 'rate-limiter-flexible';
import logger from '../lib/logger.js';
import { getClientIp } from './cloudflareMiddleware.js';

const isProduction = process.env.NODE_ENV === 'production';

// Strict in production; generous in local development/test so smoke tests and local dev don't hit false 429s
const authLimiter = new RateLimiterMemory({
    points: isProduction ? 20 : 200,
    duration: 15 * 60,
});

const loginLimiter = new RateLimiterMemory({
    points: isProduction ? 10 : 120,
    duration: 15 * 60,
});

const signupLimiter = new RateLimiterMemory({
    points: isProduction ? 5 : 60,
    duration: 60 * 60,
});

const exchangeCodeLimiter = new RateLimiterMemory({
    points: isProduction ? 20 : 200,
    duration: 5 * 60,
});

const roomWriteLimiter = new RateLimiterMemory({
    points: isProduction ? 30 : 300,
    duration: 15 * 60,
});

const inviteLimiter = new RateLimiterMemory({
    points: isProduction ? 30 : 300,
    duration: 15 * 60,
});

const uploadLimiter = new RateLimiterMemory({
    points: isProduction ? 20 : 120,
    duration: 15 * 60,
});

const apiLimiter = new RateLimiterMemory({
    points: isProduction ? 300 : 3000,
    duration: 5 * 60,
});

// Middleware to apply rate limiting keyed by real client IP (CF-Connecting-IP aware)
const createRateLimitMiddleware = (limiter, message = 'Too many requests, please try again later') => {
    return async (req, res, next) => {
        const key = getClientIp(req);
        try {
            await limiter.consume(key);
            next();
        } catch (error) {
            const retryAfter = Math.ceil((error.msBeforeNext || 60000) / 1000);
            logger.warn(
                {
                    ip: key,
                    cfRay: req.cfRay,
                    endpoint: req.originalUrl,
                    remaining: error.remainingPoints,
                    retryAfter,
                },
                'rate_limit_exceeded'
            );
            res.set('Retry-After', String(retryAfter));
            res.status(429).json({
                message,
                retryAfter,
            });
        }
    };
};

export const rateLimitAuth = createRateLimitMiddleware(authLimiter, 'Too many auth requests');
export const rateLimitLogin = createRateLimitMiddleware(loginLimiter, 'Too many login attempts');
export const rateLimitSignup = createRateLimitMiddleware(signupLimiter, 'Too many signup attempts');
export const rateLimitExchangeCode = createRateLimitMiddleware(exchangeCodeLimiter, 'Too many auth code attempts');
export const rateLimitRooms = createRateLimitMiddleware(roomWriteLimiter, 'Too many room requests');
export const rateLimitInvites = createRateLimitMiddleware(inviteLimiter, 'Too many invite requests');
export const rateLimitUpload = createRateLimitMiddleware(uploadLimiter, 'Too many upload requests');
export const rateLimitApi = createRateLimitMiddleware(apiLimiter, 'Too many requests, please slow down');
