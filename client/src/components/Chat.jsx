import { useState, useEffect, useRef, useCallback } from 'react';
import { Send, MessageSquare, Loader2 } from 'lucide-react';
import socket from '../services/socket';
import { getMessages } from '../services/api';

const defaultT = {
    surface: 'var(--bg-surface, #ffffff)',
    border: 'var(--border-subtle, #e2e8f0)',
    borderHover: 'var(--border-default, #cbd5e1)',
    text1: 'var(--text-primary, #0f172a)',
    text2: 'var(--text-secondary, #334155)',
    text3: 'var(--text-muted, #64748b)',
    text4: 'var(--text-muted, #94a3b8)',
    surfaceHover: 'var(--bg-subtle, #f1f5f9)',
};

const Chat = ({ roomId, user, isDarkMode, t = defaultT }) => {
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [loadingHistory, setLoadingHistory] = useState(true);
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const messagesEndRef = useRef(null);
    const scrollContainerRef = useRef(null);
    const isInitialLoad = useRef(true);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    // Load initial messages from API (paginated from Message collection)
    useEffect(() => {
        const loadMessages = async () => {
            try {
                setLoadingHistory(true);
                const data = await getMessages(roomId);
                setMessages(data.messages.map(msg => ({
                    _id: msg._id,
                    text: msg.text,
                    user: msg.user,
                    senderId: msg.senderId,
                    timestamp: new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    isSystem: msg.isSystem,
                })));
                setHasMore(data.hasMore);
                isInitialLoad.current = true;
            } catch (err) {
                console.error('Failed to load messages:', err);
            } finally {
                setLoadingHistory(false);
            }
        };
        if (roomId) loadMessages();
    }, [roomId]);

    // Scroll to bottom on initial load and new messages
    useEffect(() => {
        if (isInitialLoad.current && messages.length > 0) {
            // Use timeout to ensure DOM has rendered
            setTimeout(() => scrollToBottom(), 100);
            isInitialLoad.current = false;
        } else if (!loadingMore) {
            scrollToBottom();
        }
    }, [messages, loadingMore]);

    // Load older messages on scroll-to-top
    const handleScroll = useCallback(async () => {
        const container = scrollContainerRef.current;
        if (!container || loadingMore || !hasMore) return;

        if (container.scrollTop < 50) {
            setLoadingMore(true);
            const oldestMessage = messages[0];
            const beforeDate = oldestMessage?._id
                ? new Date(parseInt(oldestMessage._id.toString().substring(0, 8), 16) * 1000).toISOString()
                : null;

            // Fallback: use the createdAt from the message if available
            const cursor = oldestMessage?.createdAt || beforeDate;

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

                // Preserve scroll position
                const prevHeight = container.scrollHeight;
                setMessages(prev => [...olderMessages, ...prev]);
                setHasMore(data.hasMore);
                requestAnimationFrame(() => {
                    container.scrollTop = container.scrollHeight - prevHeight;
                });
            } catch (err) {
                console.error('Failed to load older messages:', err);
            } finally {
                setLoadingMore(false);
            }
        }
    }, [loadingMore, hasMore, messages, roomId]);

    // Listen for real-time messages via socket
    useEffect(() => {
        if (!socket) return;
        const handleMessage = (message) => {
            setMessages((prev) => [...prev, message]);
        };
        socket.on('chat-message', handleMessage);
        return () => { socket.off('chat-message', handleMessage); };
    }, []);

    const handleSendMessage = (e) => {
        e.preventDefault();
        if (!newMessage.trim()) return;
        const messageData = {
            _id: Date.now().toString(),
            text: newMessage.trim(),
            user: user?.name || 'Anonymous',
            senderId: user?._id,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            isSystem: false,
        };
        setMessages((prev) => [...prev, messageData]);
        socket.emit('chat-message', { roomId, message: messageData });
        setNewMessage('');
    };

    return (
        <div style={{
            display: 'flex', flexDirection: 'column', height: '100%',
            backgroundColor: t.surface, border: `1px solid ${t.border}`,
            borderRadius: '12px', overflow: 'hidden',
        }}>
            {/* Header */}
            <div style={{
                padding: '14px 16px', borderBottom: `1px solid ${t.border}`,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                flexShrink: 0,
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <MessageSquare style={{ width: '14px', height: '14px', color: 'var(--color-accent)' }} />
                    <span style={{ fontSize: '12px', fontWeight: 600, color: t.text2, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Chat
                    </span>
                </div>
                <span style={{ fontSize: '10px', color: t.text4, fontWeight: 500, backgroundColor: t.surfaceHover, padding: '2px 6px', borderRadius: '10px' }}>
                    {messages.length}
                </span>
            </div>

            {/* Messages */}
            <div
                ref={scrollContainerRef}
                onScroll={handleScroll}
                data-lenis-prevent
                className="chat-scroll"
                style={{ flex: 1, overflowY: 'auto', padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: '16px' }}
            >
                {/* Loading more indicator */}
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
                        <div style={{
                            width: '48px', height: '48px', borderRadius: '50%',
                            backgroundColor: t.surface, border: `1px solid ${t.border}`,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            boxShadow: isDarkMode ? 'inset 0 2px 10px rgba(0,0,0,0.2)' : 'inset 0 2px 10px rgba(0,0,0,0.05)'
                        }}>
                            <MessageSquare style={{ width: '20px', height: '20px', color: t.text3 }} strokeWidth={1.5} />
                        </div>
                        <div style={{ textAlign: 'center' }}>
                            <p style={{ margin: '0 0 4px 0', fontSize: '13px', color: t.text3, fontWeight: 500 }}>No messages yet</p>
                            <p style={{ margin: 0, fontSize: '11px', color: t.text4 }}>Say hello to the room!</p>
                        </div>
                    </div>
                ) : (
                    messages.map((msg) => {
                        const isMe = msg.senderId === user?._id;
                        const userName = typeof msg.user === 'object' ? (msg.user?.name || 'User') : (msg.user || 'User');
                        return (
                            <div key={msg._id} style={{ display: 'flex', gap: '8px', flexDirection: isMe ? 'row-reverse' : 'row' }}>
                                {/* Avatar */}
                                <div style={{
                                    width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: '11px', fontWeight: 600, color: 'white',
                                    background: isMe ? 'linear-gradient(135deg, #2563eb, #3b82f6)' : (isDarkMode ? 'rgba(255,255,255,0.1)' : 'var(--bg-subtle, #f1f5f9)'),
                                    color: isMe ? '#ffffff' : 'var(--text-secondary, #334155)',
                                    border: isMe ? 'none' : `1px solid ${t.border}`,
                                    marginTop: '2px', boxShadow: isMe ? '0 2px 6px rgba(37,99,235,0.25)' : 'none',
                                }}>
                                    {userName.charAt(0).toUpperCase()}
                                </div>

                                {/* Message Content Container */}
                                <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '75%', alignItems: isMe ? 'flex-end' : 'flex-start' }}>
                                    {/* Name + time */}
                                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginBottom: '4px', padding: '0 4px' }}>
                                        <span style={{ fontSize: '11px', fontWeight: 600, color: t.text2 }}>{userName}</span>
                                        <span style={{ fontSize: '9px', fontWeight: 500, color: t.text4 }}>{msg.timestamp}</span>
                                    </div>
                                    {/* Bubble */}
                                    <div style={{
                                        padding: '10px 14px', fontSize: '13px', lineHeight: 1.5,
                                        borderRadius: isMe ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                                        background: isMe ? (isDarkMode ? 'rgba(37,99,235,0.2)' : '#eff6ff') : (isDarkMode ? t.surfaceHover : 'var(--bg-canvas, #f8fafc)'),
                                        border: isMe ? (isDarkMode ? '1px solid rgba(37,99,235,0.4)' : '1px solid #bfdbfe') : `1px solid ${t.borderHover}`,
                                        color: isMe ? (isDarkMode ? '#ffffff' : 'var(--text-primary, #0f172a)') : t.text1,
                                        wordBreak: 'break-word',
                                        boxShadow: '0 1px 2px rgba(15,23,42,0.04)'
                                    }}>
                                        {msg.text}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <form onSubmit={handleSendMessage} style={{ padding: '10px', borderTop: `1px solid ${t.border}`, flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                        type="text"
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        placeholder="Type a message..."
                        style={{
                            flex: 1, padding: '10px 14px', fontSize: '13px',
                            color: t.text1, backgroundColor: t.surface,
                            border: `1px solid ${t.border}`, borderRadius: '10px',
                            outline: 'none', transition: 'border-color 0.2s',
                        }}
                        onFocus={e => { e.target.style.borderColor = 'var(--accent-primary, #2563eb)'; e.target.style.boxShadow = '0 0 0 2px rgba(37,99,235,0.1)'; }}
                        onBlur={e => { e.target.style.borderColor = t.border; e.target.style.boxShadow = 'none'; }}
                        />
                    <button
                        type="submit"
                        disabled={!newMessage.trim()}
                        style={{
                            width: '36px', height: '36px', borderRadius: '10px', border: 'none',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            cursor: newMessage.trim() ? 'pointer' : 'default',
                            background: newMessage.trim() ? 'var(--accent-primary, #2563eb)' : 'var(--bg-subtle, #f1f5f9)',
                            color: newMessage.trim() ? '#ffffff' : 'var(--text-muted, #94a3b8)',
                            opacity: newMessage.trim() ? 1 : 0.4,
                            boxShadow: 'none',
                            transition: 'opacity 0.15s ease, background-color 0.15s ease',
                            flexShrink: 0,
                        }}
                    >
                        <Send style={{ width: '14px', height: '14px' }} strokeWidth={2.5} />
                    </button>
                </div>
            </form>

            <style>{`
                input::placeholder { color: var(--text-muted, #94a3b8); }
                .chat-scroll::-webkit-scrollbar { width: 6px; }
                .chat-scroll::-webkit-scrollbar-track { background: transparent; }
                .chat-scroll::-webkit-scrollbar-thumb { background: var(--border-default, #cbd5e1); border-radius: 10px; }
                .chat-scroll::-webkit-scrollbar-thumb:hover { background: var(--text-muted, #94a3b8); }
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            `}
            </style>
        </div>
    );
};

export default Chat;
