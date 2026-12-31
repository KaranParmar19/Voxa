import { createServer } from 'http';
import { Server } from 'socket.io';
import { io as Client } from 'socket.io-client';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import * as Y from 'yjs';
import { createInvite, joinViaInvite, revokeInvite, updateAccess } from '../src/controllers/inviteController.js';
import { createRoom, joinRoom } from '../src/controllers/roomController.js';
import { getMessages } from '../src/controllers/roomController.js';
import Message from '../src/models/Message.js';
import Room from '../src/models/Room.js';
import socketHandler from '../src/socket/socketHandler.js';

let io;
let httpServer;
let mongo;
let baseUrl;
let clientA;
let clientB;

const waitFor = async (predicate, timeoutMs = 3000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error('Timed out waiting for condition');
};

const userA = new mongoose.Types.ObjectId();
const userB = new mongoose.Types.ObjectId();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  httpServer = createServer();
  io = new Server(httpServer, { cors: { origin: '*' } });

  io.use((socket, next) => {
    const id = socket.handshake.auth?.testUserId;
    socket.data.user = {
      _id: new mongoose.Types.ObjectId(id),
      name: id === userA.toString() ? 'Alice' : 'Bob',
      email: 'test@example.com',
      avatar: '',
    };
    next();
  });

  socketHandler(io);

  await new Promise((resolve) => httpServer.listen(0, resolve));
  const port = httpServer.address().port;
  baseUrl = `http://localhost:${port}`;

  await Room.create({
    roomId: 'ABC123',
    name: 'Test Room',
    host: userA,
    participants: [userA, userB],
  });
}, 30000);

afterAll(async () => {
  if (clientA?.connected) clientA.disconnect();
  if (clientB?.connected) clientB.disconnect();

  await mongoose.disconnect();
  await mongo?.stop();
  if (io) await new Promise((resolve) => io.close(resolve));
  if (httpServer) await new Promise((resolve) => httpServer.close(resolve));
});

test('chat messages broadcast to the room', async () => {
  clientA = new Client(baseUrl, {
    transports: ['websocket'],
    auth: { testUserId: userA.toString() },
  });
  clientB = new Client(baseUrl, {
    transports: ['websocket'],
    auth: { testUserId: userB.toString() },
  });

  await Promise.all([
    new Promise((resolve) => clientA.on('connect', resolve)),
    new Promise((resolve) => clientB.on('connect', resolve)),
  ]);

  clientA.emit('join-room', { roomId: 'ABC123' });
  clientB.emit('join-room', { roomId: 'ABC123' });
  await waitFor(() => io.sockets.adapter.rooms.get('ABC123')?.size === 2);

  const incomingForB = new Promise((resolve) => {
    clientB.once('chat-message', resolve);
  });

  const payload = { user: 'Wrong', isSystem: true, text: 'hello team', ts: Date.now() };
  clientA.emit('chat-message', { roomId: 'ABC123', message: payload });

  const message = await incomingForB;
  expect(message.text).toBe('hello team');
  expect(message.user).toBe('Alice');
  expect(message.isSystem).toBe(false);
  const saved = await Message.findById(message._id);
  expect(saved.text).toBe(message.text);
  expect(String(saved.senderId)).toBe(String(userA));
  clientA.disconnect();
  clientB.disconnect();
}, 15000);


const connect = async (userId) => {
  const client = new Client(baseUrl, { transports: ['websocket'], auth: { testUserId: String(userId) } });
  await new Promise(resolve => client.once('connect', resolve));
  return client;
};

test('a late follower can request the current presentation frame', async () => {
  const roomId = 'TOUR01';
  await Room.create({ roomId, host: userA, participants: [userA, userB] });
  const a = await connect(userA);
  const b = await connect(userB);
  try {
    await Promise.all([a, b].map(client => new Promise(resolve => {
      client.once('room-ready', resolve);
      client.emit('join-room', { roomId });
    })));
    const viewport = { zoom: 2, offsetX: -120, offsetY: 30, stageWidth: 960, stageHeight: 600 };
    const request = new Promise(resolve => a.once('request-stage', resolve));
    b.emit('request-stage', { roomId, presenter: String(userA) });
    expect(await request).toEqual({ roomId });
    const frame = new Promise(resolve => b.once('viewport-change', resolve));
    a.emit('viewport-change', { roomId, viewport });
    expect(await frame).toEqual({ ...viewport, userId: String(userA) });
  } finally {
    a.disconnect();
    b.disconnect();
  }
}, 15000);

test('object threads reach peers, survive board moves and stay separate from unrelated chat', async () => {
  const roomId = 'PINS01';
  const shape = { id: 'step-1', type: 'Rect', left: 10 };
  await Room.create({ roomId, host: userA, participants: [userA, userB], whiteboardObjects: [shape] });
  const a = await connect(userA);
  const b = await connect(userB);
  try {
    await Promise.all([a, b].map(client => new Promise(resolve => {
      client.once('room-ready', resolve);
      client.emit('join-room', { roomId });
    })));
    const anchor = { objectId: shape.id, label: 'Sync', code: {
      start: { client: 42, clock: 2 }, end: { client: 42, clock: 9 }, title: 'Line 3',
    } };
    const send = (client, message) => client.timeout(3000).emitWithAck('chat-message', { roomId, message });
    const incoming = new Promise(resolve => b.once('chat-message', resolve));
    const first = await send(a, { text: 'Retry here?', clientId: 'q1', anchor });
    expect(first.message.anchor).toEqual(anchor);
    expect((await incoming).anchor).toEqual(anchor);
    expect((await send(a, { text: 'Retry here?', clientId: 'q1', anchor })).message._id).toBe(first.message._id);
    a.emit('draw-data', { roomId, data: { ...shape, left: 90 } });
    await waitFor(() => Room.exists({ roomId, 'whiteboardObjects.left': 90 }));
    await send(b, { text: 'Yes', anchor: { objectId: shape.id, label: 'Sync' } });
    await send(a, { text: 'General chat' });
    const history = async (query, user = userB) => {
      const res = { status(n) { this.code = n; return this; }, json(data) { this.data = data; } };
      await getMessages({ params: { roomId }, query, user: { _id: user } }, res);
      return res;
    };
    expect((await history({ pins: '1' })).data.pins).toEqual([shape.id]);
    expect((await history({ pins: '1' }, new mongoose.Types.ObjectId())).code).toBe(403);
    const page = (await history({ objectId: shape.id })).data;
    expect(page.messages.map(m => m.text)).toEqual(['Retry here?', 'Yes']);
    expect(page.messages[0].anchor).toEqual(anchor);
    expect((await send(a, { text: 'Bad', anchor: { ...anchor, objectId: 'missing' } })).error).toBeTruthy();
    expect((await send(a, { text: 'Bad', anchor: { ...anchor, code: {} } })).error).toBeTruthy();
  } finally {
    a.disconnect();
    b.disconnect();
  }
}, 20000);

test('the online roster excludes absent members and keeps a teammate until their last tab leaves', async () => {
  const roomId = 'TABS01';
  await Room.create({ roomId, name: 'Tabs', host: userA, participants: [userA, userB] });
  const join = client => new Promise(resolve => {
    client.once('room-ready', resolve);
    client.emit('join-room', { roomId });
  });
  const clientA = await connect(userA);
  const clientB = await connect(userB);
  const extra = await connect(userB);
  try {
    expect((await join(clientA)).online.map(u => u.name)).toEqual(['Alice']);
    await join(clientB);
    expect((await join(extra)).online).toHaveLength(2);
    const left = () => new Promise(resolve => clientA.once('user-left', resolve));
    const first = left();
    extra.disconnect();
    expect((await first).stillOnline).toBe(true);
    const last = left();
    clientB.emit('leave-room', { roomId });
    expect((await last).stillOnline).toBe(false);
  } finally { extra.disconnect(); clientA.disconnect(); clientB.disconnect(); }
});

test('concurrent editors share one durable seed, preserve clears and respect changed roles', async () => {
  const roomId = 'ABC123';
  clientA = await connect(userA);
  clientB = await connect(userB);
  const sync = client => new Promise(resolve => {
    client.once('yjs-sync', state => {
      const doc = new Y.Doc();
      Y.applyUpdate(doc, new Uint8Array(state));
      resolve(doc);
    });
    client.emit('yjs-join', { roomId });
  });
  const [a, b] = await Promise.all([sync(clientA), sync(clientB)]);
  expect(Y.encodeStateVector(a)).toEqual(Y.encodeStateVector(b));
  const text = a.getText('monaco');
  text.delete(0, text.length);
  const send = (client, doc) => client.timeout(3000).emitWithAck('yjs-update', {
    roomId, update: Y.encodeStateAsUpdate(doc),
  });
  expect(await send(clientA, a)).toEqual({ saved: true });
  expect((await sync(clientB)).getText('monaco').toString()).toBe('');
  const field = 'participantRoles.' + userB;
  await Room.updateOne({ roomId }, { $set: { [field]: 'viewer' } });
  b.getText('monaco').insert(0, 'blocked');
  expect(await send(clientB, b)).toEqual({ saved: false });
  expect((await Room.findOne({ roomId })).codeData).toBe('');
  await Room.updateOne({ roomId }, { $set: { [field]: 'editor' } });
  expect(await send(clientB, b)).toEqual({ saved: true });
  expect((await Room.findOne({ roomId })).codeData).toBe('blocked');
  clientA.disconnect();
  clientB.disconnect();
});

test('a nonparticipant cannot load editor content', async () => {
  clientA = await connect(new mongoose.Types.ObjectId());
  const result = new Promise(resolve => {
    clientA.once('error-message', resolve);
    clientA.once('yjs-sync', () => resolve(null));
  });
  clientA.emit('yjs-join', { roomId: 'ABC123' });
  expect(await result).toMatchObject({ code: 'ROOM_FORBIDDEN' });
  clientA.disconnect();
});

test.each([
  ['architecture', 5, 'gateway'],
  ['wireframe', 6, 'form'],
  ['pair-coding', 3, 'tests'],
  ['blank', 0, null],
])('%s is persisted on creation and linked edits reach another participant', async (templateId, count, node) => {
  let result;
  const response = {
    status(code) { expect(code).toBe(201); return this; },
    json(room) { result = room; },
  };
  await createRoom({ body: { templateId }, user: { _id: userA, name: 'Alice' } }, response);
  const { roomId } = result;
  const saved = await Room.findOne({ roomId }).lean();
  expect(saved.templateId).toBe(templateId);
  expect(saved.whiteboardObjects).toHaveLength(count);
  if (templateId === 'pair-coding') expect(saved.codeData).toContain('clampValue');
  if (!node) return;
  const ids = saved.whiteboardObjects.map(o => o.id);
  expect(ids).toContain(node);
  for (const item of saved.whiteboardObjects) {
    for (const target of item.links) expect(ids).toContain(target);
  }
  await Room.updateOne({ roomId }, { $addToSet: { participants: userB } });
  clientA = await connect(userA);
  clientB = await connect(userB);
  for (const client of [clientA, clientB]) client.emit('join-room', { roomId });
  await waitFor(() => io.sockets.adapter.rooms.get(roomId)?.size === 2);
  const update = new Promise(resolve => clientB.once('draw-data', resolve));
  const moved = { ...saved.whiteboardObjects[0], left: 250, top: 280 };
  clientA.emit('draw-data', {roomId, data: moved});
  expect(await update).toMatchObject(moved);
  const reloaded = await Room.findOne({roomId}).lean();
  expect(reloaded.whiteboardObjects).toHaveLength(count);
  expect(reloaded.whiteboardObjects[0]).toMatchObject(moved);
  clientA.disconnect();
  clientB.disconnect();
});

test('whiteboard draw, move, delete and clear reach peers in durable order', async () => {
  const roomId = 'ABC123';
  clientA = await connect(userA);
  clientB = await connect(userB);
  for (const c of [clientA, clientB]) c.emit('join-room', { roomId });
  await waitFor(() => io.sockets.adapter.rooms.get(roomId)?.size === 2);
  const seen = [];
  clientB.on('draw-data', data => seen.push(data.left));
  clientB.on('delete-object', id => seen.push(id));
  clientB.on('clear-canvas', () => seen.push('clear'));
  for (const left of [10, 20, 30]) {
    clientA.emit('draw-data', { roomId, data: { id: 'shape', type: 'Rect', left } });
  }
  clientA.emit('delete-object', { roomId, objectId: 'shape' });
  clientA.emit('draw-data', { roomId, data: { id: 'other', type: 'Circle', left: 60 } });
  clientA.emit('clear-canvas', { roomId });
  await waitFor(() => seen.length === 6);
  expect(seen).toEqual([10, 20, 30, 'shape', 60, 'clear']);
  const room = await Room.findOne({ roomId });
  expect(room.whiteboardObjects).toHaveLength(0);
  clientA.disconnect();
  clientB.disconnect();
});

test('history is member-only and paginates messages with the exact same timestamp', async () => {
  const roomId = 'PAGE12';
  const createdAt = new Date();
  await Room.create({ roomId, host: userA, participants: [userA] });
  await Message.insertMany(['first', 'second', 'third', 'fourth'].map(text => ({
    roomId, user: 'Alice', text, createdAt,
  })));
  const page = async (id, before) => {
    const response = { status(n) { this.code = n; return this; }, json(value) { this.value = value; } };
    await getMessages({ user: { _id: id }, params: { roomId }, query: { before, limit: 2 } }, response);
    return response;
  };
  expect((await page(userB)).code).toBe(403);
  expect((await page(userA, 'invalid')).code).toBe(400);
  const latest = (await page(userA)).value;
  expect(latest.hasMore).toBe(true);
  const anchor = latest.messages[0];
  const older = (await page(userA, anchor.createdAt.toISOString() + '|' + anchor._id)).value;
  expect(older.hasMore).toBe(false);
  expect([...older.messages, ...latest.messages].map(m => m.text)).toEqual(['first', 'second', 'third', 'fourth']);
});

test('restricted rooms require a valid invite, cap simultaneous uses, and honor revocation', async () => {
  const roomId = 'LOCK12';
  const userC = new mongoose.Types.ObjectId();
  await Room.create({ roomId, host: userA, participants: [userA] });
  const call = async (action, _id, body) => {
    const res = { code: 200, status(n) { this.code = n; return this; }, json(data) { this.data = data; } };
    await action({ body: { roomId, ...body }, params: body, user: { _id }, app: { get: () => io } }, res);
    return res;
  };
  expect((await call(updateAccess, userB, { inviteOnly: true })).code).toBe(403);
  expect((await call(updateAccess, userA, { inviteOnly: true })).code).toBe(200);
  expect((await call(joinRoom, userB, {})).code).toBe(404);
  const invite = await call(createInvite, userA, { role: 'viewer', maxUses: 1 });
  expect(invite.code).toBe(201);
  const { token } = invite.data;
  const attempts = await Promise.all([userB, userC].map(id => call(joinViaInvite, id, { token })));
  expect(attempts.map(r => r.code).sort()).toEqual([200, 410]);
  const accepted = attempts[0].code === 200 ? userB : userC;
  expect((await call(joinViaInvite, accepted, { token })).data.role).toBe('viewer');
  const room = await Room.findOne({ roomId });
  expect(room.participants).toHaveLength(2);
  expect(room.participantRoles.get(String(accepted))).toBe('viewer');
  expect((await call(revokeInvite, userA, { token })).code).toBe(200);
  expect((await call(joinViaInvite, userC, { token })).code).toBe(404);
});

test('retries acknowledge one durable chat message and reconnects replay the current board', async () => {
  const roomId = 'CHAT12';
  await Room.create({ roomId, host: userA, participants: [userA], whiteboardObjects: [{ id: 'first', type: 'Rect' }] });
  clientA = await connect(userA);
  const snapshot = new Promise(resolve => clientA.once('board-sync', resolve));
  clientA.emit('join-room', { roomId, version: null });
  expect(await snapshot).toEqual([{ id: 'first', type: 'Rect' }]);
  const payload = { roomId, message: { clientId: 'same-id', text: 'Once' } };
  const first = await clientA.timeout(3000).emitWithAck('chat-message', payload);
  const repeat = await clientA.timeout(3000).emitWithAck('chat-message', payload);
  expect(first.message._id).toBe(repeat.message._id);
  expect(await Message.countDocuments({ roomId })).toBe(1);
  clientA.disconnect();
});
