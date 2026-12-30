import { useEffect, useRef, useCallback, useState } from 'react';
import * as Y from 'yjs';
import { MonacoBinding } from 'y-monaco';
import * as awarenessProtocol from 'y-protocols/awareness';
const useYjsSync = ({ socket, roomId, user, readOnly }) => {
    const ydocRef = useRef(null);
    const awarenessRef = useRef(null);
    const bindingRef = useRef(null);
    const [isReady, setIsReady] = useState(false);
    const [saveState, setSaveState] = useState('');
    const [peerCount, setPeerCount] = useState(1);
    const userId = user?._id;
    const name = user?.name;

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
        if (!socket || !roomId) return;


        const ydoc = new Y.Doc();
        ydocRef.current = ydoc;

        const awareness = new awarenessProtocol.Awareness(ydoc);
        awarenessRef.current = awareness;

        // Set local awareness state (cursor color + user name)
        awareness.setLocalStateField('user', {
            name: name || 'Anonymous',
            color: getUserColor(userId),
            colorLight: getUserColor(userId) + '33', // 20% opacity
        });

        // ── Socket.IO → Yjs sync transport ──

        // When we receive a Yjs update from the server, apply it to our doc
        const handleYjsUpdate = (data, source) => {
            if (source && source !== roomId) return;
            try {
                const update = new Uint8Array(data);
                Y.applyUpdate(ydoc, update, 'remote');
            } catch (err) {
                console.error('Failed to apply Yjs update:', err);
            }
        };

        // When we receive awareness updates from the server
        const handleAwarenessUpdate = (data) => {
            try {
                const update = new Uint8Array(data);
                awarenessProtocol.applyAwarenessUpdate(awareness, update, 'remote');
            } catch (err) {
                console.error('Failed to apply awareness update:', err);
            }
        };

        // Retain unacknowledged updates until MongoDB confirms the write.
        // Retrying the same Yjs structs after a dropped ack is idempotent.
        let pending = [];
        let timer;
        let sending = false;
        let disposed = false;
        let synced = false;
        function flush() {
            if (disposed || !synced || sending || !pending.length) return;
            const count = pending.length;
            const update = Y.mergeUpdates(pending);
            sending = true;
            socket.timeout(10000).emit('yjs-update', { roomId, update }, (error, result) => {
                if (disposed) return;
                sending = false;
                if (!error && result?.saved) pending.splice(0, count);
                if (!pending.length) return setSaveState('');
                setSaveState(error || !result?.saved ? 'Unsaved · retrying' : 'Saving…');
                timer = setTimeout(flush, error || !result?.saved ? 3000 : 120);
            });
        }

        const handleYjsSync = (data, source) => {
            if (source && source !== roomId) return;
            try {
                Y.applyUpdate(ydoc, new Uint8Array(data), 'remote');
                synced = true;
                setIsReady(true);
                flush();
            } catch {
                setSaveState('Sync failed');
            }
        };
        const requestSync = () => socket.emit('yjs-join', { roomId });
        const offline = () => {
            synced = false;
            setIsReady(false);
        };
        const beforeUnload = event => {
            if (!pending.length) return;
            flush();
            event.preventDefault();
            event.returnValue = true;
        };
        window.addEventListener('beforeunload', beforeUnload);
        function flushOnExit() {
            if (pending.length && socket.connected) {
                socket.emit('yjs-update', { roomId, update: Y.mergeUpdates(pending) });
            }
        }
        window.addEventListener('voxa-flush', flushOnExit);
        socket.on('room-ready', requestSync);
        socket.on('disconnect', offline);

        // Listen for server events
        socket.on('yjs-update', handleYjsUpdate);
        socket.on('yjs-awareness', handleAwarenessUpdate);
        socket.on('yjs-sync', handleYjsSync);

        // When our local doc changes, send the update to the server
        const onDocUpdate = (update, origin) => {
            if (origin === 'remote' || readOnly) return;
            pending.push(update);
            setSaveState('Saving…');
            if (pending.length === 1) timer = setTimeout(flush, 120);
        };
        ydoc.on('update', onDocUpdate);

        // When awareness changes, broadcast
        const onAwarenessChange = ({ added, updated, removed }, origin) => {
            setPeerCount(Math.max(1, awareness.getStates().size));
            if (origin === 'remote' || !socket.connected) return;
            const changedClients = added.concat(updated).concat(removed);
            const update = awarenessProtocol.encodeAwarenessUpdate(awareness, changedClients);
            socket.emit('yjs-awareness', {
                roomId,
                update: Array.from(update),
            });
        };
        awareness.on('update', onAwarenessChange);

        if (socket.connected) requestSync();

        // Cleanup
        return () => {
            flushOnExit();
            disposed = true;
            clearTimeout(timer);
            window.removeEventListener('beforeunload', beforeUnload);
            window.removeEventListener('voxa-flush', flushOnExit);
            socket.off('room-ready', requestSync);
            socket.off('disconnect', offline);
            socket.off('yjs-update', handleYjsUpdate);
            socket.off('yjs-awareness', handleAwarenessUpdate);
            socket.off('yjs-sync', handleYjsSync);
            ydoc.off('update', onDocUpdate);
            awareness.off('update', onAwarenessChange);
            awareness.destroy();
            ydoc.destroy();
            bindingRef.current?.destroy();
            ydocRef.current = null;
            awarenessRef.current = null;
            bindingRef.current = null;
            setSaveState('');
            setIsReady(false);
        };
    }, [socket, roomId, name, userId, readOnly, getUserColor]);

    /**
     * Bind the Yjs document to a Monaco editor instance.
     * Call this from the editor's onMount callback.
     */
    const bindEditor = useCallback((editor) => {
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
        bindEditor,
        getSharedText: () => ydocRef.current?.getText('monaco'),
        isReady,
        saveState,
        peerCount,
    };
};

export default useYjsSync;
