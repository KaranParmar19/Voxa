import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const socketAuthMiddleware = async (socket, next) => {
  try {
    const authHeader = socket.handshake.headers?.authorization;
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const token = socket.handshake.auth?.token || bearer;

    if (!token) {
      return next(new Error('Unauthorized: Missing token'));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return next(new Error('Unauthorized: User not found'));
    }

    socket.data.user = user;
    return next();
  } catch (error) {
    return next(new Error('Unauthorized: Invalid token'));
  }
};
