import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema(
    {
        roomId: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            index: true,
        },
        name: {
            type: String,
            required: [true, 'Room name is required'],
            trim: true,
            default: 'Study Room',
        },
        host: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        participants: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User',
            },
        ],
        // Stores the role for each participant: { odId_string: 'editor' | 'viewer' }
        participantRoles: {
            type: Map,
            of: {
                type: String,
                enum: ['editor', 'viewer'],
                default: 'editor',
            },
            default: {},
        },
        inviteOnly: { type: Boolean, default: false },
        isActive: {
            type: Boolean,
            default: true,
        },
        templateId: { type: String, enum: ['architecture', 'wireframe', 'pair-coding', 'blank'] },
        whiteboardObjects: {
            type: Array,
            default: [],
        },
        // chatMessages moved to separate Message collection
        // to avoid hitting MongoDB's 16MB document limit
        // Preserve CRDT identities across reconnects. Never include the binary snapshot in REST responses.
        codeRevision: { type: Number, select: false },
        codeState: { type: Buffer, select: false },
        codeData: {
            type: String,
            default: '#include <iostream>\n\nint main() {\n    std::cout << "Hello, VOXA!" << std::endl;\n    return 0;\n}\n',
        },
        version: {
            type: Number,
            default: 0,
            index: true,
        },
    },
    {
        timestamps: true,
    }
);

// Compound indexes for fast dashboard lookups and host authorization queries
roomSchema.index({ participants: 1, updatedAt: -1 });
roomSchema.index({ host: 1, isActive: 1 });

const Room = mongoose.model('Room', roomSchema);

export default Room;
