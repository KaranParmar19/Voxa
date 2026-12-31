import { jest } from '@jest/globals';
import http from 'http';
import express from 'express';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import jwt from 'jsonwebtoken';
import User from '../src/models/User.js';
import AuthCode from '../src/models/AuthCode.js';
import authRoutes from '../src/routes/authRoutes.js';
import { configurePassport, handleGoogleVerifyProfile } from '../src/config/passport.js';
import {
  googleTokenAuth,
  sanitizeNextPath,
  createOAuthState,
  parseOAuthState,
  generateAuthCode,
} from '../src/controllers/authController.js';

const TEST_CLIENT_ID = 'test-google-client-id.example.invalid';
const TEST_CLIENT_SECRET = 'test-google-client-secret-placeholder';

let mongo;
let server;
let baseUrl;
const originalFetch = global.fetch;

const createRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-google-auth-jwt-secret';
  process.env.SESSION_SECRET = 'test-google-auth-session-secret';
  process.env.CLIENT_URL = 'http://localhost:5173';
  process.env.SERVER_URL = 'http://localhost:5001';
  process.env.GOOGLE_CLIENT_ID = TEST_CLIENT_ID;
  process.env.GOOGLE_CLIENT_SECRET = TEST_CLIENT_SECRET;
  process.env.GOOGLE_CALLBACK_URL = 'http://localhost:5001/api/auth/google/callback';
  configurePassport();

  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
}, 30000);

afterEach(async () => {
  global.fetch = originalFetch;
  process.env.GOOGLE_CLIENT_ID = TEST_CLIENT_ID;
  process.env.GOOGLE_CLIENT_SECRET = TEST_CLIENT_SECRET;
  await Promise.all([User.deleteMany({}), AuthCode.deleteMany({})]);
});

afterAll(async () => {
  global.fetch = originalFetch;
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe('googleTokenAuth', () => {
  test('returns 400 when neither accessToken nor idToken is provided', async () => {
    const req = { body: {} };
    const res = createRes();

    await googleTokenAuth(req, res);

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/required/i);
  });

  test('returns 401 when Google token audience does not match GOOGLE_CLIENT_ID', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ aud: 'other-client-id.apps.googleusercontent.com' }),
    });

    const req = { body: { accessToken: 'bad-aud-token' } };
    const res = createRes();

    await googleTokenAuth(req, res);

    expect(res.statusCode).toBe(401);
    expect(res.body.message).toMatch(/audience mismatch/i);
  });

  test('returns 403 when Google email is not verified', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ aud: TEST_CLIENT_ID }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sub: 'google-sub-unverified',
          email: 'unverified@example.com',
          email_verified: false,
          name: 'Unverified User',
        }),
      });

    const req = { body: { accessToken: 'valid-token-unverified' } };
    const res = createRes();

    await googleTokenAuth(req, res);

    expect(res.statusCode).toBe(403);
    expect(res.body.message).toMatch(/verify your google account email/i);
  });

  test('creates a new user and returns a valid JWT for a verified Google accessToken', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ aud: TEST_CLIENT_ID }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sub: 'google-sub-123',
          email: 'NewUser@Example.com',
          email_verified: true,
          name: 'Karan Parmar',
          picture: 'https://lh3.googleusercontent.com/avatar.png',
        }),
      });

    const req = { body: { accessToken: 'valid-access-token' } };
    const res = createRes();

    await googleTokenAuth(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.email).toBe('newuser@example.com');
    expect(res.body.name).toBe('Karan Parmar');
    expect(res.body.avatar).toBe('https://lh3.googleusercontent.com/avatar.png');
    expect(res.body.hasPassword).toBe(false);
    expect(res.body.googleLinked).toBe(true);
    expect(res.body.token).toBeTruthy();

    const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
    expect(decoded.id).toBe(res.body._id.toString());

    const stored = await User.findOne({ googleId: 'google-sub-123' });
    expect(stored).not.toBeNull();
  });

  test('links an existing email account to googleId on Google sign-in', async () => {
    const existing = await User.create({
      name: 'Existing Dev',
      email: 'existing@example.com',
      password: 'password123',
    });

    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        aud: TEST_CLIENT_ID,
        sub: 'google-sub-linked',
        email: 'existing@example.com',
        email_verified: 'true',
        name: 'Existing Dev',
        picture: 'https://lh3.googleusercontent.com/linked.png',
      }),
    });

    const req = { body: { idToken: 'valid-id-token' } };
    const res = createRes();

    await googleTokenAuth(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body._id.toString()).toBe(existing._id.toString());
    expect(res.body.hasPassword).toBe(true);
    expect(res.body.googleLinked).toBe(true);

    const updated = await User.findById(existing._id);
    expect(updated.googleId).toBe('google-sub-linked');
    expect(updated.avatar).toBe('https://lh3.googleusercontent.com/linked.png');
  });
});

describe('Google OAuth 2.0 redirect, state, providers & Passport verify', () => {
  test('sanitizeNextPath allows relative Voxa paths and blocks open redirects', () => {
    expect(sanitizeNextPath('/room/ABC123')).toBe('/room/ABC123');
    expect(sanitizeNextPath('/join/ABC123?invite=tok_123')).toBe('/join/ABC123?invite=tok_123');
    expect(sanitizeNextPath(undefined, 'ab12cd', 'inv9')).toBe('/join/AB12CD?invite=inv9');
    expect(sanitizeNextPath(undefined, 'ab12cd')).toBe('/room/AB12CD');
    expect(sanitizeNextPath('https://evil.com/phish')).toBe('/dashboard');
    expect(sanitizeNextPath('//evil.com/phish')).toBe('/dashboard');
    expect(sanitizeNextPath('/\\evil.com')).toBe('/dashboard');
    expect(sanitizeNextPath('javascript:alert(1)')).toBe('/dashboard');
  });

  test('OAuth state round-trips signed state and rejects tampered state', () => {
    const state = createOAuthState({ next: '/room/XYZ999', from: 'signup' });
    expect(parseOAuthState(state)).toEqual({
      next: '/room/XYZ999',
      from: 'signup',
      valid: true,
    });

    const tampered = `${state.slice(0, -3)}xxx`;
    expect(parseOAuthState(tampered)).toEqual({
      next: '/dashboard',
      from: 'login',
      valid: false,
    });
  });

  test('GET /api/auth/providers reports configured vs unconfigured Google OAuth', async () => {
    const enabledRes = await fetch(`${baseUrl}/api/auth/providers`);
    expect(enabledRes.status).toBe(200);
    expect(await enabledRes.json()).toEqual({ google: true, googleTokenAuth: true });

    process.env.GOOGLE_CLIENT_SECRET = 'your_google_client_secret_here';
    const disabledRes = await fetch(`${baseUrl}/api/auth/providers`);
    expect(disabledRes.status).toBe(200);
    expect(await disabledRes.json()).toEqual({ google: false, googleTokenAuth: true });
  });

  test('GET /api/auth/google redirects to Google with client_id, redirect_uri, scope, and signed state', async () => {
    const res = await fetch(
      `${baseUrl}/api/auth/google?room=abc123&invite=tok99&from=signup`,
      { redirect: 'manual' }
    );
    expect(res.status).toBe(302);
    const location = res.headers.get('location');
    expect(location).toBeTruthy();

    const parsed = new URL(location);
    expect(parsed.hostname).toBe('accounts.google.com');
    expect(parsed.searchParams.get('client_id')).toBe(TEST_CLIENT_ID);
    expect(parsed.searchParams.get('redirect_uri')).toBe('http://localhost:5001/api/auth/google/callback');
    expect(parsed.searchParams.get('scope')).toContain('email');
    expect(parsed.searchParams.get('scope')).toContain('profile');

    const decodedState = parseOAuthState(parsed.searchParams.get('state'));
    expect(decodedState).toEqual({
      next: '/join/ABC123?invite=tok99',
      from: 'signup',
      valid: true,
    });
  });

  test('GET /api/auth/google redirects cleanly with oauth_error when unconfigured', async () => {
    process.env.GOOGLE_CLIENT_SECRET = '';
    const res = await fetch(`${baseUrl}/api/auth/google?from=signup&next=/room/ABC123`, {
      redirect: 'manual',
    });
    expect(res.status).toBe(302);
    const location = new URL(res.headers.get('location'));
    expect(location.origin).toBe('http://localhost:5173');
    expect(location.pathname).toBe('/signup');
    expect(location.searchParams.get('oauth_error')).toBe('google_not_configured');
    expect(location.searchParams.get('next')).toBe('/room/ABC123');
  });

  test('GET /api/auth/google/callback handles cancel/error without crashing or leaking JSON', async () => {
    const state = createOAuthState({ next: '/room/ROOM01', from: 'signup' });
    const res = await fetch(
      `${baseUrl}/api/auth/google/callback?error=access_denied&state=${encodeURIComponent(state)}`,
      { redirect: 'manual' }
    );
    expect(res.status).toBe(302);
    const location = new URL(res.headers.get('location'));
    expect(location.origin).toBe('http://localhost:5173');
    expect(location.pathname).toBe('/signup');
    expect(location.searchParams.get('oauth_error')).toBe('access_denied');
    expect(location.searchParams.get('next')).toBe('/room/ROOM01');
  });

  test('handleGoogleVerifyProfile handles missing photos, short displayName, email linking & missing emails safely', async () => {
    // Missing emails array should not throw
    const missingResult = await new Promise((resolve) =>
      handleGoogleVerifyProfile({ id: 'g-no-email' }, (err, user, info) => resolve({ err, user, info }))
    );
    expect(missingResult.err).toBeNull();
    expect(missingResult.user).toBe(false);
    expect(missingResult.info.code).toBe('incomplete_profile');

    // New password-less user with 1-char name & no photos array
    const createdResult = await new Promise((resolve) =>
      handleGoogleVerifyProfile(
        {
          id: 'g-new-1',
          displayName: 'K',
          emails: [{ value: 'K@Example.com', verified: true }],
        },
        (err, user) => resolve({ err, user })
      )
    );
    expect(createdResult.err).toBeNull();
    expect(createdResult.user.email).toBe('k@example.com');
    expect(createdResult.user.name.length).toBeGreaterThanOrEqual(2);
    expect(createdResult.user.googleId).toBe('g-new-1');

    // Subsequent login syncs Google avatar when previously default ui-avatars
    const syncedResult = await new Promise((resolve) =>
      handleGoogleVerifyProfile(
        {
          id: 'g-new-1',
          displayName: 'K',
          emails: [{ value: 'k@example.com', verified: true }],
          photos: [{ value: 'https://lh3.googleusercontent.com/synced.png' }],
        },
        (err, user) => resolve({ err, user })
      )
    );
    expect(syncedResult.err).toBeNull();
    expect(syncedResult.user.avatar).toBe('https://lh3.googleusercontent.com/synced.png');
  });

  test('POST /api/auth/exchange-code returns JWT + safe next once and rejects reuse; GET /api/auth/me exposes account flags', async () => {
    const oauthUser = await User.create({
      name: 'OAuth Member',
      email: 'oauth-member@example.com',
      googleId: 'g-exchange-1',
    });

    const code = await generateAuthCode(oauthUser._id, '/room/JOIN42');

    const firstRes = await fetch(`${baseUrl}/api/auth/exchange-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    expect(firstRes.status).toBe(200);
    const firstBody = await firstRes.json();
    expect(firstBody.token).toBeTruthy();
    expect(firstBody.next).toBe('/room/JOIN42');
    expect(firstBody.hasPassword).toBe(false);
    expect(firstBody.googleLinked).toBe(true);

    // One-time use: second exchange must fail with 401
    const secondRes = await fetch(`${baseUrl}/api/auth/exchange-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    expect(secondRes.status).toBe(401);

    // GET /api/auth/me with returned token exposes hasPassword & googleLinked (never password)
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${firstBody.token}` },
    });
    expect(meRes.status).toBe(200);
    const meBody = await meRes.json();
    expect(meBody).toMatchObject({
      _id: oauthUser._id.toString(),
      name: 'OAuth Member',
      email: 'oauth-member@example.com',
      hasPassword: false,
      googleLinked: true,
    });
    expect(meBody.password).toBeUndefined();
  });
});
