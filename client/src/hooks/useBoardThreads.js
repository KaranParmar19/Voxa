import { useCallback, useEffect, useRef, useState } from 'react';
import { getMessages } from '../services/api';
import socket from '../services/socket';

export default function useBoardThreads(roomId, connected, openChat, switchView, mobile, toast) {
    const [thread, setThread] = useState(null);
    const [pins, setPins] = useState(new Set());
    const [picking, setPicking] = useState(false);
    const [codeJump, setCodeJump] = useState(null);
    const [boardJump, setBoardJump] = useState(null);
    const drafts = useRef(new Map());

    const remember = useCallback(message => {
        const id = message?.anchor?.objectId;
        if (!id || (message.roomId && message.roomId !== roomId)) return;
        setPins(prev => prev.has(id) ? prev : new Set(prev).add(id));
    }, [roomId]);

    useEffect(() => {
        socket.on('chat-message', remember);
        return () => socket.off('chat-message', remember);
    }, [remember]);

    useEffect(() => {
        if (!connected) return;
        let ignore = false;
        getMessages(roomId, null, null, true).then(data => {
            if (!ignore && data.pins) setPins(prev => new Set([...prev, ...data.pins]));
        }).catch(() => {
            if (!ignore) toast('Couldn’t load board pins. You can still open a thread from its object.', 'warning');
        });
        return () => { ignore = true; };
    }, [roomId, connected, toast]);

    function open(anchor) {
        setPicking(false);
        setCodeJump(null);
        if (anchor) {
            const { objectId, label } = anchor;
            if (!drafts.current.has(objectId)) drafts.current.set(objectId, { current: '' });
            setThread({ objectId, label, draft: drafts.current.get(objectId) });
        } else setThread(null);
        openChat(true);
    }

    function pick() {
        setPicking(true);
        setCodeJump(null);
        switchView(mobile ? 'code' : 'split');
        if (mobile) openChat(false);
    }

    function attach(code) {
        if (code !== undefined) {
            const draft = { current: thread.draft.current, code };
            drafts.current.set(thread.objectId, draft);
            setThread({ ...thread, draft });
        }
        setPicking(false);
        openChat(true);
    }

    function jumpToCode(anchor) {
        if (thread?.objectId !== anchor.objectId) open(anchor);
        setPicking(false);
        switchView('code');
        setCodeJump(anchor.code);
        if (mobile) openChat(false);
    }

    function jumpToBoard() {
        setPicking(false);
        setCodeJump(null);
        switchView('whiteboard');
        setBoardJump({ id: thread.objectId });
        if (mobile) openChat(false);
    }

    return {
        thread, pins, open, pick, picking, attach, remember, jumpToCode, codeJump,
        jumpToBoard, boardJump, setBoardJump, setCodeJump, setPicking, toast,
    };
}
