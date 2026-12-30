import { useCallback, useRef } from 'react';
import { resolveAssetUrl, uploadFile } from '../services/api';

/**
 * Hook that handles drag-and-drop / paste image upload on the whiteboard canvas.
 * Returns event handlers to attach to the canvas container.
 *
 * @param {Object} options
 * @param {Object} options.fabricCanvas - Fabric.js canvas instance ref
 * @param {Object} options.socket - Socket.IO instance
 * @param {string} options.roomId - Current room ID
 * @param {Function} options.onError - Error callback
 * @param {Function} options.onSuccess - Success callback (optional toast)
 */
const useImageUpload = ({ fabricCanvas, socket, roomId, onError, onSuccess }) => {
    const uploadingRef = useRef(false);

    const addImageToCanvas = useCallback(async (file) => {
        if (uploadingRef.current) return;
        uploadingRef.current = true;

        try {
            // Upload to server
            const result = await uploadFile(file);
            const imageUrl = resolveAssetUrl(result.path || result.url);

            // Add to Fabric.js canvas
            const canvas = fabricCanvas.current;
            if (!canvas) return;

            const fabric = await import('fabric');
            const FabricImage = fabric.FabricImage || fabric.Image;

            const img = await FabricImage.fromURL(imageUrl, { crossOrigin: 'anonymous' });
            if (canvas.disposed || canvas.destroyed) return;
            const center = canvas.getVpCenter();
            const zoom = canvas.getZoom();
            // Scale down large images to fit canvas
            const maxWidth = canvas.getWidth() * 0.5 / zoom;
            const maxHeight = canvas.getHeight() * 0.5 / zoom;
            const scale = Math.min(
                maxWidth / img.width,
                maxHeight / img.height,
                1 // Don't upscale
            );

            img.set({
                left: center.x - (img.width * scale) / 2,
                top: center.y - (img.height * scale) / 2,
                scaleX: scale,
                scaleY: scale,
                id: `img_${Date.now()}`,
                selectable: true,
                hasControls: true,
            });

            canvas.add(img);
            canvas.setActiveObject(img);
            canvas.renderAll();

            // Broadcast to other users via socket
            const objData = img.toObject(['id']);
            objData._imageUrl = imageUrl;
            socket.emit('draw-data', {
                roomId,
                data: objData,
            });

            if (onSuccess) onSuccess(objData);
        } catch (err) {
            console.error('Image upload failed:', err);
            if (onError) onError(err.response?.data?.message || 'Failed to upload image');
        } finally {
            uploadingRef.current = false;
        }
    }, [fabricCanvas, socket, roomId, onError, onSuccess]);

    // Drag-and-drop handlers
    const handleDragOver = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'copy';
    }, []);

    const handleDrop = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();

        const files = Array.from(e.dataTransfer.files);
        const imageFile = files.find(f => f.type.startsWith('image/'));
        if (imageFile) {
            addImageToCanvas(imageFile);
        }
    }, [addImageToCanvas]);

    // Paste handler (Ctrl+V with image)
    const handlePaste = useCallback((e) => {
        if (e.target?.closest?.('input, textarea, [contenteditable], .monaco-editor')) return;
        const items = Array.from(e.clipboardData?.items || []);
        const imageItem = items.find(item => item.type.startsWith('image/'));
        if (imageItem) {
            e.preventDefault();
            const file = imageItem.getAsFile();
            if (file) addImageToCanvas(file);
        }
    }, [addImageToCanvas]);

    return {
        handleDragOver,
        handleDrop,
        handlePaste,
        addImageToCanvas,
    };
};

export default useImageUpload;
