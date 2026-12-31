import crypto from 'crypto';
import client from 'prom-client';

client.collectDefaultMetrics();

export const activeSocketConnections = new client.Gauge({
  name: 'voxa_active_socket_connections',
  help: 'Current number of active Socket.IO connections',
});

export const activeCollabRooms = new client.Gauge({
  name: 'voxa_active_collab_rooms',
  help: 'Current number of active collaborative rooms',
});

export const socketEventsTotal = new client.Counter({
  name: 'voxa_socket_events_total',
  help: 'Total number of socket events handled',
  labelNames: ['event'],
});

const safeTokenEqual = (provided, expected) => {
  const a = Buffer.from(String(provided || ''));
  const b = Buffer.from(String(expected || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

export const metricsHandler = async (req, res) => {
  const metricsToken = process.env.METRICS_TOKEN?.trim();
  const isProduction = process.env.NODE_ENV === 'production';

  if (metricsToken) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token || !safeTokenEqual(token, metricsToken)) {
      return res.status(401).json({ message: 'Unauthorized' });
    }
  } else if (isProduction) {
    // Do not expose internal telemetry publicly in production without METRICS_TOKEN
    return res.status(404).json({ message: 'Endpoint not found' });
  }

  res.set('Content-Type', client.register.contentType);
  return res.end(await client.register.metrics());
};

export const updateRoomGauge = (io) => {
  const roomCount = [...io.sockets.adapter.rooms.keys()].filter(
    (key) => !io.sockets.sockets.has(key)
  ).length;
  activeCollabRooms.set(roomCount);
};
