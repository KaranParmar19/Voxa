import { createServer } from 'http';
import { Server } from 'socket.io';
import { io as Client } from 'socket.io-client';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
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
});

afterAll(async () => {
  if (clientA?.connected) clientA.disconnect();
  if (clientB?.connected) clientB.disconnect();

  await mongoose.disconnect();
  await mongo.stop();
  await new Promise((resolve) => io.close(resolve));
  await new Promise((resolve) => httpServer.close(resolve));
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

  const payload = { user: 'Alice', text: 'hello team', ts: Date.now() };
  clientA.emit('chat-message', { roomId: 'ABC123', message: payload });

  const message = await incomingForB;
  expect(message.text).toBe('hello team');
  await waitFor(async () => {
    const room = await Room.findOne({ roomId: 'ABC123' }).select('chatMessages');
    return room?.chatMessages?.length > 0;
  }, 3000);

  clientA.disconnect();
  clientB.disconnect();
}, 15000);
