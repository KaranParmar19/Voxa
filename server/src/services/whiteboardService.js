import Room from '../models/Room.js';

const MAX_RETRIES = 5;

export const saveWhiteboardMutation = async ({ roomId, mutation }) => {
  for (let attempt = 0; attempt < MAX_RETRIES; attempt += 1) {
    // Exponential backoff: 0ms, 100ms, 200ms, 400ms, 800ms
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 50 * Math.pow(2, attempt)));
    }
    const room = await Room.findOne({ roomId }).select('whiteboardObjects version');
    if (!room) {
      throw new Error('Room not found');
    }

    const nextObjects = [...room.whiteboardObjects];

    if (mutation.action === 'clear') {
      nextObjects.length = 0;
    } else if (mutation.action === 'delete') {
      const deleteIndex = nextObjects.findIndex((obj) => obj.id === mutation.id);
      if (deleteIndex > -1) nextObjects.splice(deleteIndex, 1);
    } else {
      const objectIndex = nextObjects.findIndex((obj) => obj.id === mutation.id);
      if (objectIndex > -1) nextObjects[objectIndex] = mutation;
      else nextObjects.push(mutation);
    }

    const updated = await Room.findOneAndUpdate(
      { roomId, version: room.version },
      { $set: { whiteboardObjects: nextObjects }, $inc: { version: 1 } },
      { new: true }
    );

    if (updated) return updated;
  }

  const error = new Error('Write conflict after retries');
  error.code = 'OCC_CONFLICT';
  throw error;
};
