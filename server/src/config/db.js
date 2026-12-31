import mongoose from 'mongoose';
import logger from '../lib/logger.js';

let listenersRegistered = false;

const connectDB = async () => {
    if (!listenersRegistered) {
        listenersRegistered = true;
        mongoose.connection.on('disconnected', () => {
            logger.warn('mongodb_disconnected');
        });
        mongoose.connection.on('reconnected', () => {
            logger.info('mongodb_reconnected');
        });
        mongoose.connection.on('error', (err) => {
            logger.error({ err }, 'mongodb_runtime_error');
        });
    }

    try {
        const conn = await mongoose.connect(process.env.MONGO_URI, {
            maxPoolSize: Number.parseInt(process.env.MONGO_MAX_POOL_SIZE || '20', 10),
            minPoolSize: Number.parseInt(process.env.MONGO_MIN_POOL_SIZE || '2', 10),
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
            autoIndex: process.env.NODE_ENV !== 'production' || process.env.MONGO_AUTO_INDEX === 'true',
        });
        logger.info(
            { host: conn.connection.host, db: conn.connection.name },
            'mongodb_connected'
        );
        return conn;
    } catch (error) {
        logger.error({ err: error }, 'mongodb_connection_error');
        process.exit(1);
    }
};

export default connectDB;
