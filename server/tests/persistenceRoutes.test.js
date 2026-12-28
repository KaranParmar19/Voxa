import http from 'http';
import express from 'express';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import jwt from 'jsonwebtoken';
import User from '../src/models/User.js';
import Room from '../src/models/Room.js';
import authRoutes from '../src/routes/authRoutes.js';
import roomRoutes from '../src/routes/roomRoutes.js';

let mongo;
let server;
let baseUrl;

const signToken = (userId) => jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '1h' });

const requestJson = async (path, { method = 'GET', token, body } = {}) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return { status: res.status, data };
};

beforeAll(async () => {
    process.env.JWT_SECRET = 'test-persistence-routes-secret';
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());

    const app = express();
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    app.use('/api/rooms', roomRoutes);

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
}, 30000);

afterEach(async () => {
    await Promise.all([User.deleteMany({}), Room.deleteMany({})]);
});

afterAll(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
});

describe('PATCH /api/rooms/:roomId (renameRoom)', () => {
    test('allows room host to rename room with trimmed name and persists change', async () => {
        const host = await User.create({
            name: 'Host User',
            email: 'host@example.com',
            password: 'password123',
        });
        await Room.create({
            roomId: 'ABC123',
            name: 'Old Room Name',
            host: host._id,
            participants: [host._id],
        });

        const res = await requestJson('/api/rooms/ABC123', {
            method: 'PATCH',
            token: signToken(host._id),
            body: { name: '  Design System Sync  ' },
        });

        expect(res.status).toBe(200);
        expect(res.data.room).toBeDefined();
        expect(res.data.room.roomId).toBe('ABC123');
        expect(res.data.room.name).toBe('Design System Sync');

        const updated = await Room.findOne({ roomId: 'ABC123' });
        expect(updated.name).toBe('Design System Sync');
    });

    test('forbids non-owner participant from renaming room (403)', async () => {
        const host = await User.create({
            name: 'Host User',
            email: 'host2@example.com',
            password: 'password123',
        });
        const guest = await User.create({
            name: 'Guest User',
            email: 'guest@example.com',
            password: 'password123',
        });
        await Room.create({
            roomId: 'XYZ789',
            name: 'Original Title',
            host: host._id,
            participants: [host._id, guest._id],
        });

        const res = await requestJson('/api/rooms/XYZ789', {
            method: 'PATCH',
            token: signToken(guest._id),
            body: { name: 'Hijacked Title' },
        });

        expect(res.status).toBe(403);
        const unchanged = await Room.findOne({ roomId: 'XYZ789' });
        expect(unchanged.name).toBe('Original Title');
    });

    test('validates name length 1..80 trimmed and rejects unauthenticated requests', async () => {
        const host = await User.create({
            name: 'Host User',
            email: 'host3@example.com',
            password: 'password123',
        });
        await Room.create({
            roomId: 'VAL123',
            name: 'Valid Room',
            host: host._id,
            participants: [host._id],
        });
        const token = signToken(host._id);

        const unauth = await requestJson('/api/rooms/VAL123', {
            method: 'PATCH',
            body: { name: 'New Name' },
        });
        expect(unauth.status).toBe(401);

        const blank = await requestJson('/api/rooms/VAL123', {
            method: 'PATCH',
            token,
            body: { name: '    ' },
        });
        expect(blank.status).toBe(400);

        const tooLong = await requestJson('/api/rooms/VAL123', {
            method: 'PATCH',
            token,
            body: { name: 'x'.repeat(81) },
        });
        expect(tooLong.status).toBe(400);
    });
});

describe('PUT /api/auth/me (updateMe)', () => {
    test('updates authenticated user name (1..60 trimmed) and omits password fields', async () => {
        const user = await User.create({
            name: 'Initial Name',
            email: 'profile@example.com',
            password: 'password123',
        });

        const res = await requestJson('/api/auth/me', {
            method: 'PUT',
            token: signToken(user._id),
            body: { name: '  Komal Sharma  ' },
        });

        expect(res.status).toBe(200);
        expect(res.data.user).toEqual({
            _id: user._id.toString(),
            name: 'Komal Sharma',
            email: 'profile@example.com',
            avatar: user.avatar,
        });
        expect(res.data.user.password).toBeUndefined();
        expect(res.data.user.passwordHash).toBeUndefined();

        const stored = await User.findById(user._id);
        expect(stored.name).toBe('Komal Sharma');

        // Also supports 1-char trimmed name per 1..60 validation spec
        const singleChar = await requestJson('/api/auth/me', {
            method: 'PUT',
            token: signToken(user._id),
            body: { name: ' K ' },
        });
        expect(singleChar.status).toBe(200);
        expect(singleChar.data.user.name).toBe('K');
    });

    test('validates name length 1..60 trimmed and rejects unauthenticated requests', async () => {
        const user = await User.create({
            name: 'Profile User',
            email: 'profile2@example.com',
            password: 'password123',
        });
        const token = signToken(user._id);

        const unauth = await requestJson('/api/auth/me', {
            method: 'PUT',
            body: { name: 'New Name' },
        });
        expect(unauth.status).toBe(401);

        const blank = await requestJson('/api/auth/me', {
            method: 'PUT',
            token,
            body: { name: '   ' },
        });
        expect(blank.status).toBe(400);

        const tooLong = await requestJson('/api/auth/me', {
            method: 'PUT',
            token,
            body: { name: 'a'.repeat(61) },
        });
        expect(tooLong.status).toBe(400);
    });
});
