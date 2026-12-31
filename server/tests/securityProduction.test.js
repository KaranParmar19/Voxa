import { jest } from '@jest/globals';
import http from 'http';
import express from 'express';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import jwt from 'jsonwebtoken';
import User from '../src/models/User.js';
import AuthCode from '../src/models/AuthCode.js';
import authRoutes from '../src/routes/authRoutes.js';
import uploadRoutes from '../src/routes/uploadRoutes.js';
import { configurePassport } from '../src/config/passport.js';
import { generateAuthCode } from '../src/controllers/authController.js';
import { metricsHandler } from '../src/lib/metrics.js';
import { cloudflareContext, getClientIp, verifyTurnstile } from '../src/middleware/cloudflareMiddleware.js';
import { validateProductionEnv } from '../src/config/env.js';

let mongo;
let server;
let baseUrl;
const originalFetch = global.fetch;

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-production-hardening-secret-key-32chars';
  process.env.SESSION_SECRET = 'test-production-session-secret-key-32chars';
  process.env.CLIENT_URL = 'https://voxa.kp5336464.workers.dev';
  process.env.SERVER_URL = 'http://localhost:5001';
  process.env.GOOGLE_CLIENT_ID = 'test-google-client-id.example.invalid';
  process.env.GOOGLE_CLIENT_SECRET = 'test-google-client-secret-placeholder';
  configurePassport();

  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  const app = express();
  app.use(cloudflareContext);
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/upload', uploadRoutes);
  app.get('/metrics', metricsHandler);
  app.post('/test-turnstile', verifyTurnstile('signup'), (req, res) => {
    res.json({ ok: true, ip: req.clientIp });
  });

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
}, 30000);

afterEach(async () => {
  global.fetch = originalFetch;
  delete process.env.TURNSTILE_SECRET;
  delete process.env.TURNSTILE_HOSTNAMES;
  delete process.env.METRICS_TOKEN;
  process.env.NODE_ENV = 'test';
  await Promise.all([User.deleteMany({}), AuthCode.deleteMany({})]);
});

afterAll(async () => {
  global.fetch = originalFetch;
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe('Production Security & Scalability Hardening', () => {
  test('OAuth callback rejects missing or tampered state to prevent login-CSRF', async () => {
    const missingState = await fetch(`${baseUrl}/api/auth/google/callback?code=fake`, {
      redirect: 'manual',
    });
    expect(missingState.status).toBe(302);
    const loc1 = new URL(missingState.headers.get('location'));
    expect(loc1.origin).toBe('https://voxa.kp5336464.workers.dev');
    expect(loc1.searchParams.get('oauth_error')).toBe('invalid_state');

    const badState = await fetch(`${baseUrl}/api/auth/google/callback?code=fake&state=forged.sig`, {
      redirect: 'manual',
    });
    expect(badState.status).toBe(302);
    const loc2 = new URL(badState.headers.get('location'));
    expect(loc2.searchParams.get('oauth_error')).toBe('invalid_state');
  });

  test('AuthCode persists only SHA-256 hash in MongoDB and consumes atomically once', async () => {
    const user = await User.create({
      name: 'Scale Tester',
      email: 'scale@example.com',
      googleId: 'g-scale-1',
    });

    const rawCode = await generateAuthCode(user._id, '/dashboard');
    const storedDocs = await AuthCode.find({}).lean();
    expect(storedDocs).toHaveLength(1);
    expect(storedDocs[0].codeHash).not.toBe(rawCode);
    expect(storedDocs[0].codeHash).toHaveLength(64);

    // Concurrent exchange attempts: only ONE may succeed
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/api/auth/exchange-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: rawCode }),
      }),
      fetch(`${baseUrl}/api/auth/exchange-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: rawCode }),
      }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 401]);
  });

  test('Cloudflare getClientIp prioritizes CF-Connecting-IP header', () => {
    const req = {
      headers: { 'cf-connecting-ip': '203.0.113.42' },
      ip: '10.0.0.5',
    };
    expect(getClientIp(req)).toBe('203.0.113.42');
  });

  test('Cloudflare Turnstile middleware fails closed on invalid/mismatched tokens and passes valid ones', async () => {
    // Unconfigured -> passes through cleanly in local dev
    const devRes = await fetch(`${baseUrl}/test-turnstile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.9' },
      body: JSON.stringify({}),
    });
    expect(devRes.status).toBe(200);
    expect(await devRes.json()).toEqual({ ok: true, ip: '198.51.100.9' });

    // Configured -> rejects missing token
    process.env.TURNSTILE_SECRET = '0x4AAAAAA_test_secret_value_12345';
    process.env.TURNSTILE_HOSTNAMES = 'voxa.kp5336464.workers.dev';
    const missingRes = await fetch(`${baseUrl}/test-turnstile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(missingRes.status).toBe(403);

    const mockSiteverify = (payload) => {
      global.fetch = jest.fn(async (url, init) => {
        if (String(url).includes('challenges.cloudflare.com/turnstile/v0/siteverify')) {
          return {
            ok: true,
            json: async () => payload,
          };
        }
        return originalFetch(url, init);
      });
    };

    // Configured -> rejects hostname mismatch
    mockSiteverify({
      success: true,
      action: 'signup',
      hostname: 'evil.example.com',
    });
    const wrongHost = await fetch(`${baseUrl}/test-turnstile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 'cf-turnstile-response': 'valid-looking-token' }),
    });
    expect(wrongHost.status).toBe(403);

    // Configured -> rejects action mismatch
    mockSiteverify({
      success: true,
      action: 'login',
      hostname: 'voxa.kp5336464.workers.dev',
    });
    const wrongAction = await fetch(`${baseUrl}/test-turnstile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 'cf-turnstile-response': 'wrong-action-token' }),
    });
    expect(wrongAction.status).toBe(403);

    // Configured -> allows matching action + hostname
    mockSiteverify({
      success: true,
      action: 'signup',
      hostname: 'voxa.kp5336464.workers.dev',
    });
    const validRes = await fetch(`${baseUrl}/test-turnstile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 'cf-turnstile-response': 'fresh-real-token' }),
    });
    expect(validRes.status).toBe(200);
  });

  test('/metrics is disabled in production without METRICS_TOKEN and requires Bearer token when set', async () => {
    process.env.NODE_ENV = 'production';
    const hiddenRes = await fetch(`${baseUrl}/metrics`);
    expect(hiddenRes.status).toBe(404);

    process.env.METRICS_TOKEN = 'super-secret-metrics-token-123';
    const unauthRes = await fetch(`${baseUrl}/metrics`);
    expect(unauthRes.status).toBe(401);

    const authRes = await fetch(`${baseUrl}/metrics`, {
      headers: { Authorization: 'Bearer super-secret-metrics-token-123' },
    });
    expect(authRes.status).toBe(200);
    expect(await authRes.text()).toContain('voxa_active_socket_connections');
  });

  test('/api/upload blocks image/svg+xml to prevent stored XSS', async () => {
    const user = await User.create({
      name: 'Upload Tester',
      email: 'upload@example.com',
      password: 'password123',
    });
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);

    const form = new FormData();
    form.append(
      'file',
      new Blob(['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'], {
        type: 'image/svg+xml',
      }),
      'xss.svg'
    );

    const res = await fetch(`${baseUrl}/api/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    expect(res.status).toBe(400);
    expect((await res.json()).message).toMatch(/not allowed/i);
  });

  test('validateProductionEnv fails fast on placeholder or short JWT_SECRET in production', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevJwt = process.env.JWT_SECRET;
    const prevMongo = process.env.MONGO_URI;

    try {
      process.env.NODE_ENV = 'production';
      process.env.MONGO_URI = 'mongodb+srv://user:pass@cluster.mongodb.net/voxa';
      process.env.JWT_SECRET = 'short';
      expect(() => validateProductionEnv()).toThrow(/JWT_SECRET/i);

      process.env.JWT_SECRET = 'a-strong-32-plus-character-production-jwt-secret-key';
      expect(() => validateProductionEnv()).not.toThrow();
    } finally {
      process.env.NODE_ENV = prevEnv;
      process.env.JWT_SECRET = prevJwt;
      process.env.MONGO_URI = prevMongo;
    }
  });
});
