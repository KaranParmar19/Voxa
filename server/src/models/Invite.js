import mongoose from 'mongoose';

const inviteSchema = new mongoose.Schema(
    {
        roomId: {
            type: String,
            required: true,
            index: true,
        },
        token: {
            type: String,
            required: true,
            unique: true,
            index: true,
        },
        role: {
            type: String,
            enum: ['editor', 'viewer'],
            default: 'editor',
        },
        expiresAt: {
            type: Date,
            required: true,
            index: { expires: 0 }, // MongoDB TTL index: auto-deletes expired docs
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        usedBy: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
        }],
        maxUses: {
            type: Number,
            default: 0, // 0 = unlimited
        },
    },
    {
        timestamps: true,
    }
);

const Invite = mongoose.model('Invite', inviteSchema);

export default Invite;
