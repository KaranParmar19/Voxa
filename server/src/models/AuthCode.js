import mongoose from 'mongoose';

const authCodeSchema = new mongoose.Schema(
    {
        codeHash: {
            type: String,
            required: true,
            unique: true,
            index: true,
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        next: {
            type: String,
            default: '/dashboard',
        },
        expiresAt: {
            type: Date,
            required: true,
            index: { expires: 0 }, // MongoDB TTL index automatically purges expired codes
        },
    },
    {
        timestamps: false,
    }
);

const AuthCode = mongoose.model('AuthCode', authCodeSchema);

export default AuthCode;
