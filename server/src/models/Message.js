import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
    {
        roomId: {
            type: String,
            required: true,
            index: true,
        },
        clientId: { type: String, maxlength: 64 },
        anchor: {
            type: new mongoose.Schema({
                objectId: { type: String, required: true, maxlength: 128 },
                label: { type: String, required: true, maxlength: 80 },
                code: {
                    type: new mongoose.Schema({
                        title: { type: String, required: true, maxlength: 80 },
                        start: { client: Number, clock: Number },
                        end: { client: Number, clock: Number },
                    }, { _id: false }),
                },
            }, { _id: false }),
        },
        senderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
        },
        user: {
            type: String,
            required: true,
        },
        text: {
            type: String,
            required: true,
            maxlength: 5000,
        },
        isSystem: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
    }
);

// Compound index for efficient paginated queries
messageSchema.index({ roomId: 1, createdAt: -1, _id: -1 });
messageSchema.index({ roomId: 1, 'anchor.objectId': 1, createdAt: -1, _id: -1 });

messageSchema.index({ roomId: 1, senderId: 1, clientId: 1 }, {
    unique: true, partialFilterExpression: { clientId: { $type: 'string' } },
});

const Message = mongoose.model('Message', messageSchema);

export default Message;
