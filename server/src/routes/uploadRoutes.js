import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import { protect } from '../middleware/authMiddleware.js';
import { rateLimitUpload } from '../middleware/rateLimitHttpMiddleware.js';
import { getServerUrl } from '../config/env.js';
import logger from '../lib/logger.js';

const router = express.Router();
const uploadsDir = path.join(process.cwd(), 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

// Strict MIME-to-extension allowlist (SVG excluded to prevent stored XSS on static origin)
const MIME_TO_EXT = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'application/pdf': '.pdf',
    'text/plain': '.txt',
    'text/markdown': '.md',
    'application/json': '.json',
};

// Configure multer storage with server-controlled safe extensions
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        fs.mkdirSync(uploadsDir, { recursive: true });
        cb(null, uploadsDir);
    },
    filename: (_req, file, cb) => {
        const uniqueSuffix = crypto.randomBytes(12).toString('hex');
        const safeExt = MIME_TO_EXT[file.mimetype] || '.bin';
        cb(null, `${uniqueSuffix}${safeExt}`);
    },
});

const fileFilter = (_req, file, cb) => {
    if (Object.prototype.hasOwnProperty.call(MIME_TO_EXT, file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error(`File type ${file.mimetype} is not allowed`), false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB max
        files: 1,
    },
});

// @desc    Upload a file (raster image, PDF, plain text/markdown/JSON)
// @route   POST /api/upload
// @access  Private
router.post('/', protect, rateLimitUpload, upload.single('file'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }

        const relativePath = `/uploads/${req.file.filename}`;
        const fileUrl = `${getServerUrl()}${relativePath}`;

        logger.info({
            userId: req.user._id.toString(),
            filename: req.file.filename,
            originalName: req.file.originalname,
            size: req.file.size,
            mimetype: req.file.mimetype,
        }, 'file_uploaded');

        res.status(201).json({
            url: fileUrl,
            path: relativePath,
            filename: req.file.filename,
            originalName: req.file.originalname,
            size: req.file.size,
            mimetype: req.file.mimetype,
        });
    } catch (error) {
        logger.error({ err: error }, 'file_upload_error');
        res.status(500).json({ message: 'Server error uploading file' });
    }
});

// Error handler for multer errors
router.use((err, _req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({ message: 'File is too large. Maximum size is 10MB.' });
        }
        return res.status(400).json({ message: err.message });
    }
    if (err) {
        return res.status(400).json({ message: err.message });
    }
    next();
});

export default router;
