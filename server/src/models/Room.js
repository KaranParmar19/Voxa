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
        isActive: {
            type: Boolean,
            default: true,
        },
        whiteboardObjects: {
            type: Array,
            default: [],
        },
        // chatMessages moved to separate Message collection
        // to avoid hitting MongoDB's 16MB document limit
        codeData: {
            type: String,
            default: '// Start coding here...',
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

const Room = mongoose.model('Room', roomSchema);

export default Room;
