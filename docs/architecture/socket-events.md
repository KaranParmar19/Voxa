# Socket.IO Event Reference

All realtime collaboration events are handled in `server/src/socket/socketHandler.js` and scoped to a room via `roomId`.

## Room & Presence

- `join-room` (`{ roomId, user }`): Joins a Socket.IO room and registers the participant.
- `leave-room` (`{ roomId, user }`): Leaves the room and notifies peers.
- `disconnecting` / `disconnect`: Cleans up room membership when a socket disconnects.
- `view-change` (`{ roomId, view }`): Syncs active view state across participants.
- `toggle-theme` (`{ roomId, darkMode }`): Broadcasts theme preference changes in the room.

## Whiteboard

- `draw-data` (`{ roomId, data }`): Persists and broadcasts canvas drawing objects.
- `delete-object` (`{ roomId, objectId }`): Deletes a canvas object by ID.
- `clear-canvas` (`{ roomId }`): Clears all objects on the room canvas.
- `viewport-change` (`{ roomId, viewport }`): Broadcasts pan/zoom viewport updates.
- `interaction-start` (`{ roomId, data }`): Signals the start of an active object interaction.
- `interaction-update` (`{ roomId, data }`): Streams in-progress transform or drag updates.
- `interaction-end` (`{ roomId }`): Signals completion of an object interaction.
- `selection-change` (`{ roomId, objectIds, color, name }`): Broadcasts selected object IDs with user highlight metadata.
- `cursor-move` (`{ roomId, data }`): Broadcasts live whiteboard cursor coordinates.

## Code Editor & Chat

- `code-change` (`{ roomId, code, userName }`): Persists and broadcasts collaborative code updates.
- `cursor-change` (`{ roomId, userName, line, col }`): Broadcasts editor cursor position.
- `code-output` (`{ roomId, output, running }`): Broadcasts code execution output and running state.
- `chat-message` (`{ roomId, message }`): Persists and broadcasts room chat messages.

## WebRTC Voice Signaling

- `sending-signal` (`payload` with `userToSignal`): Forwards an initial WebRTC offer via `user-joined-signal`.
- `returning-signal` (`payload` with `callerId`): Forwards a WebRTC answer via `receiving-returned-signal`.
