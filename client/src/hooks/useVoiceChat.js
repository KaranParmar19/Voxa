import { useEffect, useRef, useState, useCallback } from 'react';
import SimplePeer from 'simple-peer';

// Polyfill for global
if (typeof window !== 'undefined' && !window.global) {
    window.global = window;
}

// Multiple public STUN servers for better NAT traversal reliability.
// A TURN server is needed for symmetric NATs (corporate networks, etc.)
// If you have a TURN server, add it here:
//   { urls: 'turn:your-turn-server:3478', username: '...', credential: '...' }
const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
    { urls: 'stun:stun.relay.metered.ca:80' },
    // Free TURN relay (works behind most NATs and firewalls)
    {
        urls: 'turn:openrelay.metered.ca:80',
        username: 'openrelayproject',
        credential: 'openrelayproject',
    },
    {
        urls: 'turn:openrelay.metered.ca:443',
        username: 'openrelayproject',
        credential: 'openrelayproject',
    },
    {
        urls: 'turn:openrelay.metered.ca:443?transport=tcp',
        username: 'openrelayproject',
        credential: 'openrelayproject',
    },
];

/**
 * sdpTransform: Modify the SDP to give Opus higher bitrate + FEC.
 * Default Chrome Opus bitrate is ~32 kbps; we raise it to 128 kbps.
 * useinbandfec=1 enables Forward Error Correction so packet loss
 * sounds like a brief muffling rather than a hard cut.
 */
function sdpTransform(sdp) {
    return sdp.replace(
        /a=fmtp:(\d+) (.*)useinbandfec=1(.*)/g,
        'a=fmtp:$1 $2useinbandfec=1$3;maxaveragebitrate=128000;usedtx=0'
    );
}

function createPeer(socket, userToSignal, stream) {
    const peer = new SimplePeer({
        initiator: true,
        trickle: true,
        stream,
        config: { iceServers: ICE_SERVERS },
        sdpTransform,          // ✅ boost Opus bitrate
    });

    peer.on('signal', signal => {
        socket.emit('sending-signal', { userToSignal, signal });
    });

    peer.on('error', err => console.error('❌ Initiator Peer Error:', err));
    return peer;
}

function addPeer(socket, incomingSignal, callerId, stream) {
    const peer = new SimplePeer({
        initiator: false,
        trickle: true,
        stream,
        config: { iceServers: ICE_SERVERS },
        sdpTransform,          // ✅ boost Opus bitrate on receiver side too
    });

    peer.on('signal', signal => {
        socket.emit('returning-signal', { signal, callerId });
    });

    peer.on('error', err => console.error('❌ Receiver Peer Error:', err));
    peer.signal(incomingSignal);
    return peer;
}

const readMuteOnJoinPref = () => {
    try {
        const raw = localStorage.getItem('voxa:studio-prefs') || localStorage.getItem('voxa-prefs');
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        return Boolean(parsed?.muteOnJoin);
    } catch {
        return false;
    }
};

const useVoiceChat = (roomId, user, socket) => {
    const [voiceError, setVoiceError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [peers, setPeers] = useState([]);
    const [isMuted, setIsMuted] = useState(false);
    const [loopbackActive, setLoopbackActive] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [audioLevel, setAudioLevel] = useState(0);

    const localStreamRef = useRef(null);
    const loopbackAudioRef = useRef(null);
    const peersRef = useRef([]);
    const socketRef = useRef(socket);
    const audioContextRef = useRef(null);
    const rafRef = useRef(null);
    const mutedRef = useRef(false);

    useEffect(() => {
        socketRef.current = socket;
    }, [socket]);

    useEffect(() => {
        mutedRef.current = isMuted;
    }, [isMuted]);

    useEffect(() => {
        if (!roomId || !user) return;

        const isMounted = { current: true };
        let cleanupListeners = null;

        const startAudioMonitor = (stream) => {
            try {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtx) return;
                const ctx = new AudioCtx();
                const source = ctx.createMediaStreamSource(stream);
                const analyser = ctx.createAnalyser();
                analyser.fftSize = 256;
                analyser.smoothingTimeConstant = 0.7;
                source.connect(analyser);
                audioContextRef.current = ctx;

                const dataArray = new Uint8Array(analyser.frequencyBinCount);
                let lastSample = 0;

                const tick = (now) => {
                    if (!isMounted.current) return;
                    if (now - lastSample >= 80) {
                        lastSample = now;
                        if (mutedRef.current) {
                            setAudioLevel(0);
                            setIsSpeaking(false);
                        } else {
                            analyser.getByteFrequencyData(dataArray);
                            let sum = 0;
                            for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
                            const avg = sum / dataArray.length;
                            const normalized = Math.min(1, avg / 55);
                            setAudioLevel(normalized);
                            setIsSpeaking(normalized > 0.14);
                        }
                    }
                    rafRef.current = window.requestAnimationFrame(tick);
                };
                rafRef.current = window.requestAnimationFrame(tick);
            } catch {
                // WebAudio API unavailable or blocked; degrade silently.
            }
        };

        const initVoice = async () => {
            try {

                const stream = await navigator.mediaDevices.getUserMedia({
                    video: false,
                    audio: {
                        // ── Hardware-level voice processing ──
                        echoCancellation: true,      // removes echo of remote speaker
                        noiseSuppression: true,      // filters background noise
                        autoGainControl: true,       // normalises volume automatically
                        // ── Quality settings ──
                        sampleRate: 48000,           // Opus works best at 48 kHz
                        sampleSize: 16,
                        channelCount: 1,             // mono is optimal for voice
                        latency: 0,                  // request lowest possible latency
                    },
                });

                if (!isMounted.current) {
                    stream.getTracks().forEach(track => track.stop());
                    return;
                }

                localStreamRef.current = stream;
                const startMuted = readMuteOnJoinPref();
                if (startMuted) {
                    const audioTrack = stream.getAudioTracks()[0];
                    if (audioTrack) audioTrack.enabled = false;
                }
                setIsMuted(startMuted);
                setVoiceError('');
                startAudioMonitor(stream);

                const trackPeer = (peerID, peer) => {
                    const entry = { peerID, peer };
                    peersRef.current.push(entry);
                    setPeers(prev => [...prev, entry]);
                    peer.on('stream', remoteStream => {
                        setPeers(prev => prev.map(item => item.peer === peer
                            ? { ...item, remoteStream } : item));
                    });
                };

                // ── When a NEW user joins, WE (the existing user) initiate a call to them ──
                const handleUserJoined = (newUser) => {
                    const targetId = newUser.socketId;
                    if (targetId === socketRef.current.id) return;

                    // With trickle=true, "signal" fires multiple times per peer.
                    // Only create the peer once; subsequent signals come via handleReturnSignal.
                    if (peersRef.current.find(p => p.peerID === targetId)) {
                        console.warn('⚠️ Voice: Peer already exists (Join), skipping:', targetId);
                        return;
                    }

                    const peer = createPeer(socket, targetId, stream);
                    trackPeer(targetId, peer);
                };

                // ── Receiving a call from someone who joined before us ──
                const handleIncomingCall = (payload) => {
                    const targetId = payload.callerId;
                    const existingEntry = peersRef.current.find(p => p.peerID === targetId);

                    if (existingEntry) {
                        // This is a trickle ICE candidate for an already-established peer, forward it.

                        existingEntry.peer.signal(payload.signal);
                        return;
                    }

                    const peer = addPeer(socket, payload.signal, targetId, stream);
                    trackPeer(targetId, peer);
                };

                // ── Answer signal coming back to the initiator after they sent an offer ──
                const handleReturnSignal = (payload) => {
                    const item = peersRef.current.find(p => p.peerID === payload.id);
                    if (item) {
                        item.peer.signal(payload.signal);
                    }
                };

                const handleUserLeft = (leftUser) => {
                    const item = peersRef.current.find(p => p.peerID === leftUser.socketId);
                    if (item) {
                        item.peer.destroy();
                        peersRef.current = peersRef.current.filter(p => p.peerID !== leftUser.socketId);
                        setPeers(prev => prev.filter(p => p.peerID !== leftUser.socketId));
                    }
                };

                const disconnect = () => {
                    peersRef.current.forEach(({ peer }) => peer.destroy());
                    peersRef.current = [];
                    setPeers([]);
                };
                const ready = () => socket.emit('voice-ready', { roomId });
                if (socketRef.current) {
                    socket.on('disconnect', disconnect);
                    socket.on('room-ready', ready);
                    socket.on('voice-ready', handleUserJoined);
                    socketRef.current.on('user-joined-signal', handleIncomingCall);
                    socketRef.current.on('receiving-returned-signal', handleReturnSignal);
                    socketRef.current.on('user-left', handleUserLeft);
                    if (socket.connected) ready();
                }

                return () => {
                    if (socketRef.current) {
                        socket.off('disconnect', disconnect);
                        socket.off('room-ready', ready);
                        socket.off('voice-ready', handleUserJoined);
                        socketRef.current.off('user-joined-signal', handleIncomingCall);
                        socketRef.current.off('receiving-returned-signal', handleReturnSignal);
                        socketRef.current.off('user-left', handleUserLeft);
                    }
                };
            } catch {
                if (isMounted.current) {
                    setIsMuted(true);
                    setVoiceError('Microphone unavailable. Check permissions and click the mic to retry.');
                }
            }
        };

        initVoice().then(cleanup => {
            if (isMounted.current) cleanupListeners = cleanup;
            else cleanup?.();
        });

        return () => {
            isMounted.current = false;
            if (rafRef.current) {
                window.cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
            if (audioContextRef.current) {
                audioContextRef.current.close?.().catch(() => {});
                audioContextRef.current = null;
            }
            if (loopbackAudioRef.current) {
                loopbackAudioRef.current.srcObject = null;
                loopbackAudioRef.current.remove();
                loopbackAudioRef.current = null;
            }
            if (localStreamRef.current) {
                localStreamRef.current.getTracks().forEach(track => track.stop());
                localStreamRef.current = null;
            }
            if (cleanupListeners) cleanupListeners();
            peersRef.current.forEach(({ peer }) => {
                if (peer) peer.destroy();
            });
            peersRef.current = [];
        };
    }, [roomId, attempt, user, socket]);

    const toggleMute = () => {
        if (voiceError) {
            setAttempt(value => value + 1);
            return;
        }
        if (localStreamRef.current) {
            const audioTrack = localStreamRef.current.getAudioTracks()[0];
            if (audioTrack) {
                audioTrack.enabled = !audioTrack.enabled;
                setIsMuted(!audioTrack.enabled);
            }
        }
    };

    const toggleLoopback = useCallback(() => {
        if (!localStreamRef.current) return;
        if (!loopbackAudioRef.current) {
            const audio = document.createElement('audio');
            audio.autoplay = true;
            document.body.appendChild(audio);
            loopbackAudioRef.current = audio;
        }

        if (!loopbackActive) {
            if (localStreamRef.current) {
                loopbackAudioRef.current.srcObject = localStreamRef.current;
                loopbackAudioRef.current.play()?.catch(() => setLoopbackActive(false));
                setLoopbackActive(true);

            }
        } else {
            loopbackAudioRef.current.pause();
            loopbackAudioRef.current.srcObject = null;
            setLoopbackActive(false);

        }
    }, [loopbackActive]);

    return {
        peers,
        voiceError,
        isMuted,
        toggleMute,
        loopbackActive,
        toggleLoopback,
        isSpeaking: isMuted ? false : isSpeaking,
        audioLevel: isMuted ? 0 : audioLevel,
    };
};

export default useVoiceChat;
