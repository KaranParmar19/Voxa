import { useEffect, useRef, useState } from 'react';
import { Copy, Check, X, Link2, Shield, Hash, Trash2, Users } from 'lucide-react';
import api from '../services/api';

export default function RoomSharing({ room, onClose }) {
    const dialog = useRef(null);
    const [role, setRole] = useState('viewer');
    const [hours, setHours] = useState(24);
    const [links, setLinks] = useState([]);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const [manual, setManual] = useState('');
    const [copiedKey, setCopiedKey] = useState('');
    const [members, setMembers] = useState(room.participants || []);
    const { roomId } = room;

    useEffect(() => {
        const element = dialog.current;
        if (element && !element.open) element.showModal();
        const controller = new AbortController();
        const options = { signal: controller.signal };
        Promise.all([api.get('/invites/' + roomId, options), api.get('/rooms/' + roomId, options)])
            .then(([invites, details]) => {
                setLinks(invites.data || []);
                setMembers(details.data?.participants || room.participants || []);
            }).catch(() => {
                if (!controller.signal.aborted) setNotice('Could not load sharing settings. Reopen to retry.');
            });
        return () => {
            controller.abort();
            if (element?.open) element.close();
        };
    }, [roomId, room.participants]);

    async function run(action) {
        if (busy) return;
        setBusy(true);
        setNotice('');
        setManual('');
        try {
            await action();
        } catch (err) {
            setNotice(err.response?.data?.message || 'Could not update sharing. Please try again.');
        } finally {
            setBusy(false);
        }
    }

    async function copyText(text, key, successMsg) {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedKey(key);
            setNotice(successMsg);
            setTimeout(() => setCopiedKey(prev => (prev === key ? '' : prev)), 2000);
        } catch {
            setManual(text);
            setNotice('Select the value below to copy it.');
        }
    }

    async function copy(path, key = 'room-link') {
        const url = window.location.origin + path;
        await copyText(url, key, 'Link copied.');
    }

    const invitePath = token => '/join/' + roomId + '?invite=' + token;
    const collaborators = members.filter(member => member._id !== room.host?._id);

    return (
        <dialog
            ref={dialog}
            className="studio-sharing"
            aria-labelledby="sharing-title"
            onCancel={onClose}
            onClick={e => { if (e.target === dialog.current) onClose(); }}
        >
            <div>
                <header>
                    <div>
                        <span className="sharing-kicker">STUDIO ACCESS</span>
                        <h2 id="sharing-title">Share <em>room.</em></h2>
                    </div>
                    <button type="button" className="sharing-close" aria-label="Close sharing" onClick={onClose}>
                        <X size={18} />
                    </button>
                </header>
                <fieldset disabled={busy}>
                    <div className="sharing-code-strip">
                        <div>
                            <span className="sharing-code-label">ROOM CODE</span>
                            <strong className="sharing-code-val">{roomId}</strong>
                        </div>
                        <div className="sharing-code-btns">
                            <button
                                type="button"
                                onClick={() => run(() => copyText(roomId, 'code', 'Room code copied.'))}
                            >
                                {copiedKey === 'code' ? <Check size={14} /> : <Hash size={14} />}
                                {copiedKey === 'code' ? 'Copied' : 'Copy code'}
                            </button>
                            {!room.inviteOnly && (
                                <button
                                    type="button"
                                    className="sharing-primary-copy"
                                    onClick={() => run(() => copy('/room/' + roomId, 'room-link'))}
                                >
                                    {copiedKey === 'room-link' ? <Check size={14} /> : <Copy size={14} />}
                                    Copy room link · {roomId}
                                </button>
                            )}
                        </div>
                    </div>

                    <label className="sharing-access-label">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <Shield size={14} /> Who can join?
                        </span>
                        <select
                            value={room.inviteOnly ? 'private' : 'code'}
                            onChange={e => {
                                const inviteOnly = e.target.value === 'private';
                                run(async () => {
                                    await api.put('/invites/access', { roomId, inviteOnly });
                                    setNotice('Room access updated.');
                                });
                            }}
                        >
                            <option value="code">Anyone with the code can edit</option>
                            <option value="private">Members and invitees only</option>
                        </select>
                    </label>

                    <h3><Link2 size={12} /> New invitation</h3>
                    <div className="sharing-row">
                        <select aria-label="Invite permission" value={role} onChange={e => setRole(e.target.value)}>
                            <option value="viewer">Can view</option>
                            <option value="editor">Can edit</option>
                        </select>
                        <select aria-label="Invite lifetime" value={hours} onChange={e => setHours(Number(e.target.value))}>
                            <option value={1}>1 hour</option>
                            <option value={24}>1 day</option>
                            <option value={168}>7 days</option>
                        </select>
                        <button
                            type="button"
                            className="sharing-create"
                            onClick={() => run(async () => {
                                const { data } = await api.post('/invites/create', { roomId, role, expiresInHours: hours });
                                setLinks(prev => [data, ...prev]);
                                await copy(invitePath(data.token), data.token);
                            })}
                        >
                            Create link
                        </button>
                    </div>
                    <p>Invites set access for new members. Revoking a link keeps existing members in the room.</p>

                    <div role="status">{notice}</div>
                    {manual && <input readOnly value={manual} onFocus={e => e.target.select()} aria-label="Invite URL" />}

                    {links.length > 0 && <h3>Active links ({links.length})</h3>}
                    {links.map(link => (
                        <div className="sharing-row sharing-item-row" key={link.token}>
                            <span>
                                <strong>{link.role === 'viewer' ? 'View' : 'Edit'}</strong> · expires {new Date(link.expiresAt).toLocaleString()}
                            </span>
                            <button type="button" onClick={() => run(() => copy(invitePath(link.token), link.token))}>
                                {copiedKey === link.token ? <Check size={13} /> : <Copy size={13} />}
                                Copy
                            </button>
                            <button
                                type="button"
                                className="sharing-revoke"
                                onClick={() => run(async () => {
                                    await api.delete('/invites/' + link.token);
                                    setLinks(prev => prev.filter(l => l.token !== link.token));
                                    setNotice('Invite revoked.');
                                })}
                            >
                                <Trash2 size={13} /> Revoke
                            </button>
                        </div>
                    ))}

                    {collaborators.length > 0 && <h3><Users size={12} /> Members ({collaborators.length})</h3>}
                    {collaborators.map(member => (
                        <div className="sharing-row sharing-item-row" key={member._id}>
                            <span><strong>{member.name}</strong></span>
                            <select
                                aria-label={'Access for ' + member.name}
                                value={room.participantRoles?.[member._id] || 'editor'}
                                onChange={e => {
                                    const nextRole = e.target.value;
                                    run(async () => {
                                        await api.put('/invites/role', { roomId, userId: member._id, role: nextRole });
                                        setNotice('Member access updated.');
                                    });
                                }}
                            >
                                <option value="viewer">Can view</option>
                                <option value="editor">Can edit</option>
                            </select>
                            <button
                                type="button"
                                className="sharing-revoke"
                                title={`Remove ${member.name} from room`}
                                onClick={() => run(async () => {
                                    await api.delete('/invites/kick', { data: { roomId, userId: member._id } });
                                    setMembers(prev => prev.filter(m => m._id !== member._id));
                                    setNotice(`${member.name} removed from room.`);
                                })}
                            >
                                <Trash2 size={13} /> Remove
                            </button>
                        </div>
                    ))}
                </fieldset>
            </div>
        </dialog>
    );
}
