import 'dotenv/config'; // Load env vars first!
import fs from 'fs';
import express from 'express';
import http from 'http';
import crypto from 'crypto';
import path from 'path';
import { Server } from 'socket.io';
import cors from 'cors';
import session from 'express-session';
import passport from 'passport';
import connectDB from './config/db.js';
import { getAllowedOrigins, getSessionSecret } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import roomRoutes from './routes/roomRoutes.js';
import inviteRoutes from './routes/inviteRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import './config/passport.js';
import pinoHttp from 'pino-http';
import logger from './lib/logger.js';
import { initSentry, setupSentryErrorHandler } from './lib/sentry.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';
import { socketAuthMiddleware } from './socket/authSocket.js';
import { metricsHandler } from './lib/metrics.js';
import socketHandler from './socket/socketHandler.js';

// Connect to MongoDB
connectDB();

// Initialize Express app
const app = express();
const server = http.createServer(app);
initSentry(app);

// Trust proxy for secure cookies behind reverse proxies
app.set('trust proxy', 1);

const allowedOrigins = getAllowedOrigins();
const corsOrigin = allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins;

// Initialize Socket.IO
const io = new Server(server, {
    cors: {
        origin: corsOrigin,
        methods: ['GET', 'POST'],
        credentials: true,
    },
});

app.set('io', io);

// Middleware
app.use(cors({
    origin: corsOrigin,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Ensure uploads directory exists and serve uploaded files as static assets
const uploadsDir = path.join(process.cwd(), 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

app.use(
    pinoHttp({
        logger,
        genReqId: (req) => req.headers['x-request-id'] || crypto.randomUUID(),
    })
);

// Session & Passport
app.use(
    session({
        secret: getSessionSecret(),
        resave: false,
        saveUninitialized: false,
        proxy: true,
        cookie: {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
            maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
        },
    })
);
app.use(passport.initialize());
app.use(passport.session());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/invites', inviteRoutes);
app.use('/api/upload', uploadRoutes);
app.get('/metrics', metricsHandler);

// Health check route
app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        message: 'Voxa server is running!',
        timestamp: new Date().toISOString(),
    });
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

// Start server
const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
    logger.info({ port: PORT, allowedOrigins }, 'server_started');
});
