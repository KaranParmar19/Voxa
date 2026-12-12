import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import jwt from 'jsonwebtoken';
import User from '../src/models/User.js';
import { googleTokenAuth } from '../src/controllers/authController.js';

const TEST_CLIENT_ID =
  '922522376075-etbfp076ks3kad1krmbdhrd1apfa2g52.apps.googleusercontent.com';

let mongo;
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
  process.env.GOOGLE_CLIENT_ID = TEST_CLIENT_ID;
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}, 30000);

afterEach(async () => {
  global.fetch = originalFetch;
  await User.deleteMany({});
});

afterAll(async () => {
  global.fetch = originalFetch;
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

    const updated = await User.findById(existing._id);
    expect(updated.googleId).toBe('google-sub-linked');
    expect(updated.avatar).toBe('https://lh3.googleusercontent.com/linked.png');
  });
});
