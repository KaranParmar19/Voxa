import mongoose from 'mongoose';
import logger from '../lib/logger.js';

const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI);
        logger.info({ host: conn.connection.host }, 'mongodb_connected');
    } catch (error) {
        logger.error({ err: error }, 'mongodb_connection_error');
        process.exit(1);
    }
};

export default connectDB;
