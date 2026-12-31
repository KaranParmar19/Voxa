import * as Y from 'yjs';
import Room from '../models/Room.js';

// Use the same snapshot for every client, even if the room predates Yjs.
// An empty document is valid user content and must stay empty.
export async function syncCode(roomId, update, replacement) {
    for (let attempt = 0; attempt < 5; attempt++) {
        const room = await Room.findOne({ roomId, isActive: true }).select('codeData +codeState +codeRevision');
        if (!room) throw new Error('Room unavailable');
        const doc = new Y.Doc();
        try {
            const text = doc.getText('monaco');
            if (room.codeState) Y.applyUpdate(doc, room.codeState);
            else if (room.codeData) text.insert(0, room.codeData);

            if (typeof replacement === 'string') {
                text.delete(0, text.length);
                text.insert(0, replacement);
            } else if (update) Y.applyUpdate(doc, update);
            const state = Y.encodeStateAsUpdate(doc);
            if (!update && replacement === undefined && room.codeState) return state;

            const result = await Room.updateOne(
                { _id: room._id, codeRevision: room.codeRevision ?? { $exists: false }, isActive: true },
                { $set: { codeState: Buffer.from(state), codeData: text.toString() }, $inc: { codeRevision: 1 } },
                { timestamps: !!update || replacement !== undefined }
            );
            if (result.matchedCount) return state;
        } finally {
            doc.destroy();
        }
    }
    throw new Error('Concurrent edit conflict');
}
