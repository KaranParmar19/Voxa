# Realtime Scaling Strategy

## Whiteboard and Code Collaboration

For immediate stability, Voxa uses optimistic concurrency control with a `version` field in `Room`.
This prevents stale write overwrites under concurrent edits.

Long term, consider moving collaborative state to Yjs:

1. Keep Socket.IO for presence, chat, and room events.
2. Store whiteboard object state in `Y.Map` keyed by object id.
3. Store code document state in `Y.Text` and connect Monaco with `y-monaco`.
4. Persist Yjs update snapshots in MongoDB.
5. Replay snapshot + updates when users reconnect.

This migration reduces custom conflict-resolution complexity and improves offline merge behavior.

## Voice Chat Beyond Mesh

Current mesh mode scales poorly beyond 4 users due to O(n^2) peer links.

Recommended production path:

1. Integrate LiveKit as SFU for audio/video tracks.
2. Keep Socket.IO channel for non-media realtime events.
3. Add a backend endpoint that issues short-lived LiveKit tokens.
4. Gate rollout behind a feature flag (`VOICE_MODE=mesh|sfu`).

This preserves current UX while removing multi-peer bandwidth bottlenecks.
