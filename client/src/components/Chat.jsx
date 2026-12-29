import { useLayoutEffect, useState, useEffect, useRef, useCallback } from 'react';
import pilot from '../assets/studio/pilot.webp';
import { Send, Loader2, X, Code2 } from 'lucide-react';
import socket from '../services/socket';
import { getMessages } from '../services/api';

const defaultT = {
    surface: 'var(--bg-surface, #ffffff)',
    border: 'var(--border-subtle, #DFD5C7)',
    borderHover: 'var(--border-default, #C8BCAE)',
    text1: 'var(--text-primary, #0C0C0E)',
    text2: 'var(--text-secondary, #27272A)',
    text3: 'var(--text-muted, #52525B)',
    text4: 'var(--text-muted, #52525B)',
    surfaceHover: 'var(--bg-subtle, #F2EAE0)',
};

function renderMessageText(text) {
    if (typeof text !== 'string' || (!text.includes('```') && !text.includes('`'))) {
        return text;
    }

    const segments = text.split(/(```[\s\S]*?```)/g);
    return segments.map((seg, idx) => {
        if (seg.startsWith('```') && seg.endsWith('```') && seg.length >= 6) {
            const inner = seg.slice(3, -3).replace(/^[a-zA-Z0-9+#-]+\n/, '');
            return (
                <pre key={idx} className="thread-code-block">
                    <code>{inner}</code>
                </pre>
            );
        }
        const inlineParts = seg.split(/(`[^`\n]+`)/g);
        return inlineParts.map((part, pIdx) => {
            if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
                return (
                    <code key={`${idx}-${pIdx}`} className="thread-inline-code">
                        {part.slice(1, -1)}
                    </code>
                );
            }
            return <span key={`${idx}-${pIdx}`}>{part}</span>;
        });
    });
}

const Chat = ({ roomId, user, draft, onClose, t = defaultT }) => {
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState(() => draft?.current || '');
    const updateDraft = value => {
        if (draft) draft.current = value;
        setNewMessage(value);
    };
    const [loadingHistory, setLoadingHistory] = useState(true);
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const messagesEndRef = useRef(null);
    const scrollContainerRef = useRef(null);
    const inputRef = useRef(null);
    const [historyError, setHistoryError] = useState(false);
    const [reload, setReload] = useState(0);
    const anchor = useRef(null);
    const atBottom = useRef(true);
    const lastMessage = messages.at(-1)?._id;

    useEffect(() => {
        const refresh = () => setReload(n => n + 1);
        socket.on('room-ready', refresh);
        return () => socket.off('room-ready', refresh);
    }, []);

    // Load initial messages from API (paginated from Message collection)
    useEffect(() => {
        let cancelled = false;
        setHistoryError(false);
        const loadMessages = async () => {
            try {
                if (!reload) setLoadingHistory(true);
                const data = await getMessages(roomId);
                if (cancelled) return;
                const history = data.messages.map(msg => ({
                    _id: msg._id,
                    text: msg.text,
                    createdAt: msg.createdAt,
                    user: msg.user,
                    senderId: msg.senderId,
                    timestamp: new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    isSystem: msg.isSystem,
                }));
                const loaded = new Set(history.map(msg => msg._id));
                const sent = new Set(data.messages.filter(m => m.senderId === user?._id).map(m => m.clientId));
                setMessages(live => [...history, ...live.filter(msg =>
                    !loaded.has(msg._id) && !sent.has(msg._id) &&
                    (!reload || msg.pending || msg.failed || !msg.createdAt || msg.createdAt >= history.at(-1)?.createdAt)
                )]);
                setHasMore(data.hasMore);
            } catch {
                if (!cancelled) setHistoryError(true);
            } finally {
                if (!cancelled) setLoadingHistory(false);
            }
        };
        if (roomId) loadMessages();
        return () => { cancelled = true; };
    }, [roomId, reload, user?._id]);

    useLayoutEffect(() => {
        const el = scrollContainerRef.current;
        if (el && anchor.current && !loadingMore) {
            el.scrollTop = el.scrollHeight - anchor.current.height + anchor.current.top;
            anchor.current = null;
        }
    }, [loadingMore, messages]);

    useEffect(() => {
        if (atBottom.current && !loadingHistory) messagesEndRef.current?.scrollIntoView({ block: 'nearest' });
    }, [lastMessage, loadingHistory]);

    // Auto-resize composer textarea cleanly
    useEffect(() => {
        const el = inputRef.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${Math.min(el.scrollHeight, 110)}px`;
    }, [newMessage]);

    const handleScroll = useCallback(async () => {
        const container = scrollContainerRef.current;
        if (!container) return;
        atBottom.current = container.scrollHeight - container.scrollTop - container.clientHeight < 60;
        if (loadingMore || loadingHistory || !hasMore) return;

        if (container.scrollTop < 50) {
            setLoadingMore(true);
            const oldestMessage = messages[0];
            if (!oldestMessage?.createdAt) { setLoadingMore(false); return; }
            const cursor = oldestMessage.createdAt + '|' + oldestMessage._id;
            const position = { height: container.scrollHeight, top: container.scrollTop };
            try {
                const data = await getMessages(roomId, cursor);
                const olderMessages = data.messages.map(msg => ({
                    _id: msg._id,
                    text: msg.text,
                    user: msg.user,
                    senderId: msg.senderId,
                    timestamp: new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    isSystem: msg.isSystem,
                    createdAt: msg.createdAt,
                }));

                anchor.current = position;
                setMessages(prev => [...olderMessages, ...prev]);
                setHasMore(data.hasMore);
            } catch {
                setHistoryError(true);
            } finally {
                setLoadingMore(false);
            }
        }
    }, [loadingMore, loadingHistory, hasMore, messages, roomId]);

    useEffect(() => {
        if (!socket) return;
        const handleMessage = (message) => {
            if (message.roomId && message.roomId !== roomId) return;
            setMessages(prev => prev.some(m => m._id === message._id) ? prev : [...prev, {
                ...message,
                timestamp: message.timestamp || new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }]);
        };
        socket.on('chat-message', handleMessage);
        return () => { socket.off('chat-message', handleMessage); };
    }, [roomId]);

    const deliver = message => {
        const finish = (error, result) => {
            setMessages(prev => {
                if (result?.message && prev.some(m => m._id !== message._id && m._id === result.message._id)) {
                    return prev.filter(m => m._id !== message._id);
                }
                return prev.map(m => m._id !== message._id ? m : {
                    ...m,
                    ...result?.message,
                    pending: false,
                    failed: error || !result?.message ? result?.error || 'Delivery unconfirmed.' : '',
                });
            });
        };
        if (!socket.connected) return finish(null, { error: 'Offline.' });
        socket.timeout(10000).emit('chat-message', { roomId, message: { ...message, clientId: message._id } }, finish);
    };

    const submitMessage = () => {
        if (!newMessage.trim()) return;
        const messageData = {
            _id: crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
            text: newMessage.trim(),
            user: user?.name || 'Anonymous',
            senderId: user?._id,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            isSystem: false,
        };
        atBottom.current = true;
        setMessages(prev => [...prev, { ...messageData, pending: true }]);
        deliver(messageData);
        updateDraft('');
    };

    const handleSendMessage = (e) => {
        e.preventDefault();
        submitMessage();
    };

    const handleComposerKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submitMessage();
        }
    };

    const insertCodeSnippet = () => {
        const next = newMessage ? `${newMessage}\n\`\`\`\n\n\`\`\`` : '```\n\n```';
        updateDraft(next);
        inputRef.current?.focus();
    };

    return (
        <div className="studio-chat">
            <div className="thread-head">
                <h2>Room <em>chat</em></h2>
                <span>{messages.length}</span>
                {onClose && (
                    <button type="button" onClick={onClose} title="Close chat" aria-label="Close chat">
                        <X size={18} />
                    </button>
                )}
            </div>
            {historyError && (
                <button
                    type="button"
                    className="thread-retry-banner"
                    onClick={() => setReload(n => n + 1)}
                >
                    History unavailable. Retry
                </button>
            )}

            {/* Messages */}
            <div
                ref={scrollContainerRef}
                onScroll={handleScroll}
                data-lenis-prevent
                className="chat-scroll"
                style={{ flex: 1, overflowY: 'auto', padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
                {loadingMore && (
                    <div style={{ display: 'flex', justifyContent: 'center', padding: '8px' }}>
                        <Loader2 style={{ width: '16px', height: '16px', color: t.text3, animation: 'spin 1s linear infinite' }} />
                    </div>
                )}

                {loadingHistory ? (
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Loader2 style={{ width: '20px', height: '20px', color: t.text3, animation: 'spin 1s linear infinite' }} />
                    </div>
                ) : messages.length === 0 ? (
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
                        <img className="thread-pilot" alt="" src={pilot} draggable={false} />
                        <div style={{ textAlign: 'center' }}>
                            <p className="thread-welcome">No messages yet</p>
                            <p className="thread-tip">Say hello to the room! Use the code button to share a snippet.</p>
                        </div>
                    </div>
                ) : (
                    messages.map((msg) => {
                        const isMe = msg.senderId === user?._id;
                        const userName = typeof msg.user === 'object' ? (msg.user?.name || 'User') : (msg.user || 'User');
                        return (
                            <div key={msg._id} style={{ display: 'flex', gap: '8px', flexDirection: isMe ? 'row-reverse' : 'row' }}>
                                <div className="thread-avatar" data-own={isMe}>{userName.charAt(0).toUpperCase()}</div>
                                <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '78%', alignItems: isMe ? 'flex-end' : 'flex-start' }}>
                                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginBottom: '4px', padding: '0 4px' }}>
                                        <span style={{ fontSize: '11px', fontWeight: 700, color: t.text2 }}>{userName}</span>
                                        <span style={{ fontSize: '10px', fontWeight: 500, fontFamily: 'var(--font-mono)', color: t.text4 }}>{msg.timestamp}</span>
                                    </div>
                                    <div className="thread-bubble" data-own={isMe}>
                                        {renderMessageText(msg.text)}
                                    </div>
                                    {msg.pending && <small className="thread-status" role="status">Sending…</small>}
                                    {msg.failed && (
                                        <button
                                            type="button"
                                            className="thread-retry-btn"
                                            onClick={() => {
                                                setMessages(prev => prev.map(m => m === msg ? { ...m, failed: '', pending: true } : m));
                                                deliver(msg);
                                            }}
                                        >
                                            {msg.failed} Retry
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Composer with Shift+Enter newline & quick code block */}
            <form onSubmit={handleSendMessage} className="thread-compose">
                <textarea
                    ref={inputRef}
                    rows={1}
                    maxLength={5000}
                    aria-label="Message"
                    placeholder="Type a message..."
                    value={newMessage}
                    onChange={e => updateDraft(e.target.value)}
                    onKeyDown={handleComposerKeyDown}
                />
                <button
                    type="button"
                    className="thread-code-btn"
                    onClick={insertCodeSnippet}
                    title="Insert fenced snippet"
                    aria-label="Insert fenced snippet"
                >
                    <Code2 size={15} />
                </button>
                <button type="submit" title="Send message (Enter)" disabled={!newMessage.trim()}>
                    <Send size={15} />
                </button>
            </form>
            <div className="thread-hint">
                <span>Enter to send · Shift+Enter for newline · `code`</span>
            </div>
        </div>
    );
};

export default Chat;
