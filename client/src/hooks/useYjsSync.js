import { useEffect, useRef, useCallback, useState } from 'react';
import * as Y from 'yjs';
import { MonacoBinding } from 'y-monaco';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';

/**
 * Custom hook for CRDT-based collaborative code editing using Yjs + Monaco.
 * Replaces the old full-document-sync with efficient delta-based sync.
 *
 * @param {Object} options
 * @param {Object} options.socket - Socket.IO instance
 * @param {string} options.roomId - Current room ID
 * @param {Object} options.user - Current user object { _id, name }
 * @param {string} options.initialCode - Initial code to seed the document with
 * @returns {Object} { ydoc, provider, awareness, bindEditor, isReady }
 */
const useYjsSync = ({ socket, roomId, user, initialCode = '' }) => {
    const ydocRef = useRef(null);
    const awarenessRef = useRef(null);
    const bindingRef = useRef(null);
    const [isReady, setIsReady] = useState(false);
    const initializedRef = useRef(false);

    // User color for cursor (deterministic from user ID)
    const getUserColor = useCallback((userId) => {
        const colors = [
            '#f87171', '#fb923c', '#facc15', '#4ade80', '#22d3ee',
            '#818cf8', '#c084fc', '#f472b6', '#38bdf8', '#a3e635',
        ];
        let hash = 0;
        for (let i = 0; i < (userId || '').length; i++) {
            hash = ((hash << 5) - hash) + userId.charCodeAt(i);
            hash |= 0;
        }
        return colors[Math.abs(hash) % colors.length];
    }, []);

    // Initialize Yjs document and awareness
    useEffect(() => {
        if (!socket || !roomId || initializedRef.current) return;
        initializedRef.current = true;

        const ydoc = new Y.Doc();
        ydocRef.current = ydoc;

        const awareness = new awarenessProtocol.Awareness(ydoc);
        awarenessRef.current = awareness;

        // Set local awareness state (cursor color + user name)
        awareness.setLocalStateField('user', {
            name: user?.name || 'Anonymous',
            color: getUserColor(user?._id),
            colorLight: getUserColor(user?._id) + '33', // 20% opacity
        });

        // ── Socket.IO → Yjs sync transport ──

        // When we receive a Yjs update from the server, apply it to our doc
        const handleYjsUpdate = (data) => {
            try {
                const update = new Uint8Array(data);
                Y.applyUpdate(ydoc, update);
            } catch (err) {
                console.error('Failed to apply Yjs update:', err);
            }
        };

        // When we receive awareness updates from the server
        const handleAwarenessUpdate = (data) => {
            try {
                const update = new Uint8Array(data);
                awarenessProtocol.applyAwarenessUpdate(awareness, update, null);
            } catch (err) {
                console.error('Failed to apply awareness update:', err);
            }
        };

        // When the server sends the initial document state
        const handleYjsSync = (data) => {
            try {
                const stateVector = new Uint8Array(data);
                Y.applyUpdate(ydoc, stateVector);

                // If the doc is empty and we have initial code, seed it
                const ytext = ydoc.getText('monaco');
                if (ytext.length === 0 && initialCode) {
                    ytext.insert(0, initialCode);
                }

                setIsReady(true);
            } catch (err) {
                console.error('Failed to sync Yjs state:', err);
            }
        };

        // Listen for server events
        socket.on('yjs-update', handleYjsUpdate);
        socket.on('yjs-awareness', handleAwarenessUpdate);
        socket.on('yjs-sync', handleYjsSync);

        // When our local doc changes, send the update to the server
        const onDocUpdate = (update, origin) => {
            if (origin === 'remote') return; // Don't echo back remote updates
            socket.emit('yjs-update', {
                roomId,
                update: Array.from(update), // Convert Uint8Array to regular array for Socket.IO
            });
        };
        ydoc.on('update', onDocUpdate);

        // When awareness changes, broadcast
        const onAwarenessChange = ({ added, updated, removed }) => {
            const changedClients = added.concat(updated).concat(removed);
            const update = awarenessProtocol.encodeAwarenessUpdate(awareness, changedClients);
            socket.emit('yjs-awareness', {
                roomId,
                update: Array.from(update),
            });
        };
        awareness.on('change', onAwarenessChange);

        // Request initial sync from server
        socket.emit('yjs-join', { roomId });

        // Cleanup
        return () => {
            socket.off('yjs-update', handleYjsUpdate);
            socket.off('yjs-awareness', handleAwarenessUpdate);
            socket.off('yjs-sync', handleYjsSync);
            ydoc.off('update', onDocUpdate);
            awareness.off('change', onAwarenessChange);
            awareness.destroy();
            ydoc.destroy();
            bindingRef.current?.destroy();
            ydocRef.current = null;
            awarenessRef.current = null;
            bindingRef.current = null;
            initializedRef.current = false;
            setIsReady(false);
        };
    }, [socket, roomId, user, initialCode, getUserColor]);

    /**
     * Bind the Yjs document to a Monaco editor instance.
     * Call this from the editor's onMount callback.
     */
    const bindEditor = useCallback((editor, monacoInstance) => {
        if (!ydocRef.current || !awarenessRef.current) return;

        // Destroy previous binding if any
        bindingRef.current?.destroy();

        const ytext = ydocRef.current.getText('monaco');

        const binding = new MonacoBinding(
            ytext,
            editor.getModel(),
            new Set([editor]),
            awarenessRef.current
        );

        bindingRef.current = binding;
    }, []);

    return {
        ydoc: ydocRef.current,
        awareness: awarenessRef.current,
        bindEditor,
        isReady,
    };
};

export default useYjsSync;
