import io from 'socket.io-client';
import { SERVER_URL } from './api';

const SOCKET_URL = SERVER_URL || undefined;

const socket = io(SOCKET_URL, {
    withCredentials: true,
    autoConnect: false, // Wait for manual connection
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
});

const refreshSocketAuth = () => {
    socket.auth = {
        token: localStorage.getItem('voxaToken') || '',
    };
};

socket.io?.on?.('reconnect_attempt', refreshSocketAuth);

export const connectSocket = () => {
    refreshSocketAuth();
    socket.connect();
};

export const disconnectSocket = () => {
    if (socket.connected || socket.active) {
        socket.disconnect();
    }
};

export default socket;
