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

export const metricsHandler = async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
};

export const updateRoomGauge = (io) => {
  const roomCount = [...io.sockets.adapter.rooms.keys()].filter(
    (key) => !io.sockets.sockets.has(key)
  ).length;
  activeCollabRooms.set(roomCount);
};
