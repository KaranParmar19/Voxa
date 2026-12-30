import { RateLimiterMemory } from 'rate-limiter-flexible';
import logger from '../lib/logger.js';

const isProduction = process.env.NODE_ENV === 'production';

// Strict in production; generous in local development/test so smoke tests and local dev don't hit false 429s
const authLimiter = new RateLimiterMemory({
    points: isProduction ? 10 : 120,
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

// Middleware to apply rate limiting
const createRateLimitMiddleware = (limiter, message = 'Too many requests, please try again later') => {
    return async (req, res, next) => {
        try {
            const key = req.ip || req.socket?.remoteAddress || 'unknown';
            await limiter.consume(key);
            next();
        } catch (error) {
            logger.warn(
                {
                    ip: req.ip,
                    endpoint: req.originalUrl,
                    remaining: error.remainingPoints,
                    resetTime: error.msBeforeNext,
                },
                'rate_limit_exceeded'
            );
            res.status(429).json({
                message,
                retryAfter: Math.ceil((error.msBeforeNext || 60000) / 1000),
            });
        }
    };
};

export const rateLimitAuth = createRateLimitMiddleware(authLimiter, 'Too many auth requests');
export const rateLimitLogin = createRateLimitMiddleware(loginLimiter, 'Too many login attempts');
export const rateLimitSignup = createRateLimitMiddleware(signupLimiter, 'Too many signup attempts');
