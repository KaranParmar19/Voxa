import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import logger from '../lib/logger.js';

export const protect = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Not authorized, no token' });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
        return res.status(401).json({ message: 'Not authorized, no token' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = await User.findById(decoded.id).select('-password');

        if (!req.user) {
            return res.status(401).json({ message: 'User not found' });
        }

        return next();
    } catch (error) {
        logger.warn({ err: error }, 'auth_middleware_error');
        return res.status(401).json({ message: 'Not authorized, token failed' });
    }
};
