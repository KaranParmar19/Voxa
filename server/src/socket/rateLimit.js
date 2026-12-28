import { RateLimiterMemory } from 'rate-limiter-flexible';

const drawLimiter = new RateLimiterMemory({ points: 100, duration: 1 });
const chatLimiter = new RateLimiterMemory({ points: 5, duration: 1 });
const codeLimiter = new RateLimiterMemory({ points: 15, duration: 1 });

const limiters = {
  draw: drawLimiter,
  chat: chatLimiter,
  code: codeLimiter,
};

export const consumeSocketRateLimit = async (kind, key) => {
  const limiter = limiters[kind];
  if (!limiter) return null;
  return limiter.consume(key);
};
