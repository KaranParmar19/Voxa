import 'dotenv/config'; // Load env vars first!
import fs from 'fs';
import express from 'express';
import http from 'http';
import crypto from 'crypto';
import path from 'path';
import mongoose from 'mongoose';
import helmet from 'helmet';
import compression from 'compression';
import { Server } from 'socket.io';
import cors from 'cors';
import passport from 'passport';
import connectDB from './config/db.js';
import { getAllowedOrigins, validateProductionEnv } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import roomRoutes from './routes/roomRoutes.js';
import inviteRoutes from './routes/inviteRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import './config/passport.js';
import pinoHttp from 'pino-http';
import logger from './lib/logger.js';
import { initSentry, setupSentryErrorHandler } from './lib/sentry.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';
import { cloudflareContext } from './middleware/cloudflareMiddleware.js';
import { rateLimitApi } from './middleware/rateLimitHttpMiddleware.js';
import { socketAuthMiddleware } from './socket/authSocket.js';
import { metricsHandler } from './lib/metrics.js';
import socketHandler from './socket/socketHandler.js';

// Fail fast on invalid production configuration before opening sockets
validateProductionEnv();

// Connect to MongoDB with production pool sizing & runtime listeners
connectDB();

// Initialize Express app
const app = express();
const server = http.createServer(app);
initSentry(app);

// Hide framework fingerprint & trust reverse proxies (Cloudflare / Render / Railway / Nginx)
app.disable('x-powered-by');
app.set('trust proxy', 1);

const allowedOrigins = getAllowedOrigins();
const corsOrigin = allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins;
const isProduction = process.env.NODE_ENV === 'production';

// Initialize Socket.IO with production buffer bounds, timeouts & WebSocket compression
const io = new Server(server, {
    cors: {
        origin: corsOrigin,
        methods: ['GET', 'POST'],
        credentials: true,
    },
    maxHttpBufferSize: 1_000_000, // 1MB ceiling per message to prevent memory DoS
    pingTimeout: 20_000,
    pingInterval: 25_000,
    perMessageDeflate: {
        threshold: 1024,
    },
});

app.set('io', io);

// Hardened HTTP security headers (HSTS in production, nosniff, frame deny, CORP cross-origin for uploads)
app.use(
    helmet({
        crossOriginResourcePolicy: { policy: 'cross-origin' },
        contentSecurityPolicy: false, // API server — upload static route sets its own strict sandbox CSP
        hsts: isProduction
            ? { maxAge: 31536000, includeSubDomains: true, preload: true }
            : false,
    })
);

// HTTP gzip/deflate compression for API responses >= 1KB
app.use(
    compression({
        threshold: 1024,
    })
);

// Normalize Cloudflare headers (CF-Connecting-IP, CF-Ray) before rate limiting & logging
app.use(cloudflareContext);

// CORS
app.use(
    cors({
        origin: corsOrigin,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'CF-Turnstile-Response'],
        credentials: true,
        maxAge: 86400, // Cache preflight responses for 24h
    })
);

// Bounded body parsers to prevent oversized payload DoS
app.use(express.json({ limit: '512kb' }));
app.use(express.urlencoded({ extended: true, limit: '64kb', parameterLimit: 100 }));

// Hardened static file serving for uploads (sandboxed CSP + nosniff + long-lived immutable cache)
const uploadsDir = path.join(process.cwd(), 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use(
    '/uploads',
    express.static(uploadsDir, {
        dotfiles: 'deny',
        index: false,
        maxAge: isProduction ? '365d' : 0,
        immutable: isProduction,
        setHeaders: (res) => {
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        },
    })
);

app.use(
    pinoHttp({
        logger,
        genReqId: (req) => req.headers['x-request-id'] || req.cfRay || crypto.randomUUID(),
        autoLogging: {
            ignore: (req) => req.url === '/api/health' || req.url === '/api/ready',
        },
    })
);

// Stateless Passport initialization (OAuth uses HMAC-signed state + atomic MongoDB exchange codes, no MemoryStore!)
app.use(passport.initialize());

// Global API baseline rate limit
app.use('/api', rateLimitApi);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/invites', inviteRoutes);
app.use('/api/upload', uploadRoutes);
app.get('/metrics', metricsHandler);

// Production Health & Readiness Probes (checks actual MongoDB connection state)
const healthPayload = () => {
    const dbReady = mongoose.connection.readyState === 1;
    return {
        dbReady,
        body: {
            status: dbReady ? 'OK' : 'DEGRADED',
            message: dbReady ? 'Voxa server is running!' : 'Database connection unavailable',
            database: dbReady ? 'connected' : 'disconnected',
            uptimeSeconds: Math.round(process.uptime()),
            timestamp: new Date().toISOString(),
        },
    };
};

app.get('/api/health', (_req, res) => {
    const { dbReady, body } = healthPayload();
    res.status(dbReady ? 200 : 503).json(body);
});

app.get('/api/ready', (_req, res) => {
    const { dbReady, body } = healthPayload();
    res.status(dbReady ? 200 : 503).json(body);
});

// Socket.IO connection handling
io.use(socketAuthMiddleware);
socketHandler(io);

setupSentryErrorHandler(app);
app.use(notFound);
app.use(errorHandler);

process.on('unhandledRejection', (reason) => {
    logger.error({ err: reason }, 'unhandled_promise_rejection');
});

process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'uncaught_exception');
    process.exit(1);
});

// Graceful shutdown for zero-downtime deploys & container restarts
let shuttingDown = false;
const gracefulShutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'graceful_shutdown_started');

    const forceTimer = setTimeout(() => {
        logger.error('graceful_shutdown_timeout_forcing_exit');
        process.exit(1);
    }, 10_000);
    forceTimer.unref?.();

    try {
        await new Promise((resolve) => io.close(() => resolve()));
        await new Promise((resolve) => server.close(() => resolve()));
        await mongoose.connection.close(false);
        logger.info('graceful_shutdown_complete');
        process.exit(0);
    } catch (err) {
        logger.error({ err }, 'graceful_shutdown_error');
        process.exit(1);
    }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Start server
const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
    logger.info({ port: PORT, allowedOrigins, env: process.env.NODE_ENV || 'development' }, 'server_started');
});
