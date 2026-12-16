# MongoDB Data Models

Mongoose schemas live in `server/src/models/` and both collections enable automatic `createdAt` / `updatedAt` timestamps.

## `User` (`server/src/models/User.js`)

Stores registered accounts supporting email/password credentials and Google OAuth:

- `name` (`String`, required, trimmed, min length `2`)
- `email` (`String`, required, unique, lowercase, trimmed, validated against `/^\S+@\S+\.\S+$/`)
- `password` (`String`, optional for OAuth users, min length `6`, `select: false`; hashed with `bcryptjs` in a `pre('save')` hook and verified via `comparePassword`)
- `googleId` (`String`, optional Google account identifier)
- `avatar` (`String`, defaults to an initials avatar URL derived from `name`)

## `Room` (`server/src/models/Room.js`)

Stores collaborative workspace state and room membership:

- `roomId` (`String`, required, unique, trimmed, indexed)
- `name` (`String`, required, trimmed, defaults to `'Study Room'`)
- `host` (`ObjectId` ref `User`, required)
- `participants` (`Array<ObjectId>` ref `User`)
- `isActive` (`Boolean`, defaults to `true`)
- `whiteboardObjects` (`Array`, defaults to `[]`)
- `chatMessages` (`Array`, defaults to `[]`)
- `codeData` (`String`, defaults to `'// Start coding here...'`)
