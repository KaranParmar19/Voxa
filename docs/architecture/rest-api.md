# REST API Reference

Express routes are mounted in `server/src/index.js`. Protected endpoints require authentication via the `protect` middleware (`server/src/middleware/authMiddleware.js`).

## Health Check

- `GET /api/health` (public): Returns server health status.

## Authentication (`/api/auth`)

Defined in `server/src/routes/authRoutes.js`:

- `POST /api/auth/signup` (public): Registers a new user (`signup`).
- `POST /api/auth/login` (public): Authenticates an existing user (`login`).
- `GET /api/auth/user-count` (public): Returns the total registered user count (`getUserCount`).
- `GET /api/auth/google` (public): Initiates Google OAuth login (`profile`, `email` scopes).
- `GET /api/auth/google/callback` (public): Handles Google OAuth callback and redirects on failure to `/login` (`googleCallback`).
- `GET /api/auth/me` (protected): Returns the authenticated user's profile (`getMe`).

## Rooms (`/api/rooms`)

Defined in `server/src/routes/roomRoutes.js` (all routes protected):

- `POST /api/rooms/create`: Creates a new collaboration room (`createRoom`).
- `POST /api/rooms/join`: Joins an existing room (`joinRoom`).
- `GET /api/rooms/my-rooms`: Lists rooms associated with the authenticated user (`getMyRooms`).
- `GET /api/rooms/:roomId`: Fetches room details and state by `roomId` (`getRoom`).
- `DELETE /api/rooms/:roomId`: Deletes a specific room by `roomId` (`deleteRoom`).
- `DELETE /api/rooms/all`: Deletes all rooms owned by the authenticated user (`deleteAllRooms`).
