import axios from 'axios';
import { roomDestination } from '../utils/roomDestination';

const rawServerUrl = (import.meta.env.VITE_SERVER_URL || '').trim().replace(/\/+$/, '');
const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

const isBrowserLocalhost =
    typeof window !== 'undefined' &&
    /^(?:localhost|127\.0\.0\.1|\[::1\])$/i.test(window.location.hostname);
const isLocalTarget = (url) => /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(url);

const safeServerUrl =
    !import.meta.env.DEV && !isBrowserLocalhost && isLocalTarget(rawServerUrl)
        ? ''
        : rawServerUrl;
const safeApiUrl =
    !import.meta.env.DEV && !isBrowserLocalhost && isLocalTarget(rawApiUrl)
        ? ''
        : rawApiUrl;

export const SERVER_URL =
    safeServerUrl ||
    (safeApiUrl
        ? safeApiUrl.replace(/\/api$/, '')
        : import.meta.env.DEV
          ? 'http://localhost:5001'
          : '');

export const API_URL = safeApiUrl || (SERVER_URL ? `${SERVER_URL}/api` : '/api');
export const GOOGLE_AUTH_URL = `${API_URL}/auth/google`;

export const buildGoogleAuthUrl = ({ from = 'login', search = '' } = {}) => {
    const query = new URLSearchParams();
    query.set('from', from === 'signup' ? 'signup' : 'login');

    const next = roomDestination(search);
    if (next && next !== '/dashboard') {
        query.set('next', next);
    }

    const incoming = new URLSearchParams(search || '');
    const room = incoming.get('room');
    if (/^[a-z0-9]{6}$/i.test(room || '')) {
        query.set('room', room.toUpperCase());
        if (incoming.has('invite')) {
            query.set('invite', incoming.get('invite') || '');
        }
    }

    return `${GOOGLE_AUTH_URL}?${query.toString()}`;
};

export const AUTH_EXPIRED_EVENT = 'voxa:auth-expired';

const PUBLIC_AUTH_PATHS = [
    '/auth/login',
    '/auth/signup',
    '/auth/google/token',
    '/auth/exchange-code',
    '/auth/providers',
];

export const resolveAssetUrl = (url) => {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (/^(?:https?:|data:|blob:)/i.test(trimmed)) return trimmed;
    if (trimmed.startsWith('/')) {
        return SERVER_URL ? `${SERVER_URL}${trimmed}` : trimmed;
    }
    return SERVER_URL ? `${SERVER_URL}/${trimmed}` : `/${trimmed}`;
};

// Create axios instance
const api = axios.create({
    baseURL: API_URL,
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add token to requests if available
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('voxaToken');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Clear expired/invalid tokens on 401 responses for authenticated calls,
// and detect accidental SPA HTML responses when VITE_SERVER_URL is not configured in production.
api.interceptors.response.use(
    (response) => {
        const contentType = String(response?.headers?.['content-type'] || '').toLowerCase();
        if (contentType.includes('text/html')) {
            const err = new Error(
                'Cannot reach the Voxa API server. Check that VITE_SERVER_URL is configured for this deployment.'
            );
            err.code = 'ERR_API_HTML_FALLBACK';
            return Promise.reject(err);
        }
        return response;
    },
    (error) => {
        const status = error?.response?.status;
        const requestUrl = String(error?.config?.url || '');
        const isPublicAuthRequest = PUBLIC_AUTH_PATHS.some((path) => requestUrl.includes(path));

        if (status === 401 && !isPublicAuthRequest && localStorage.getItem('voxaToken')) {
            localStorage.removeItem('voxaToken');
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
            }
        }
        return Promise.reject(error);
    }
);

// Auth endpoints
export const authAPI = {
    signup: (data) => api.post('/auth/signup', data),
    login: (data) => api.post('/auth/login', data),
    getMe: () => api.get('/auth/me'),
    updateProfile: (data) => api.put('/auth/me', data),
    exchangeCode: (data) => api.post('/auth/exchange-code', data),
    googleToken: (data) => api.post('/auth/google/token', data),
    getProviders: () => api.get('/auth/providers'),
};

// Room services
export const createRoom = async (name, templateId) => {
    const response = await api.post('/rooms/create', { name, templateId });
    return response.data;
};

export const joinRoom = async (roomId) => {
    const response = await api.post('/rooms/join', { roomId });
    return response.data;
};

export const getRoom = async (roomId) => {
    const response = await api.get(`/rooms/${encodeURIComponent(roomId)}`);
    return response.data;
};

export const getMyRooms = async () => {
    const response = await api.get('/rooms/my-rooms');
    return response.data;
};

export const renameRoom = async (roomId, name) => {
    const response = await api.patch(`/rooms/${encodeURIComponent(roomId)}`, { name });
    return response.data;
};

export const deleteRoomApi = async (roomId) => {
    const response = await api.delete(`/rooms/${encodeURIComponent(roomId)}`);
    return response.data;
};

export const deleteAllRoomsApi = async () => {
    const response = await api.delete('/rooms/all');
    return response.data;
};

export const getMessages = async (roomId, before, objectId, pinsOnly = false) => {
    const params = before ? { before } : {};
    if (objectId) params.objectId = objectId;
    if (pinsOnly) params.pins = 1;
    const response = await api.get(`/rooms/${encodeURIComponent(roomId)}/messages`, { params });
    return response.data;
};

export const roomAPI = {
    create: createRoom,
    join: joinRoom,
    get: getRoom,
    getMyRooms,
    rename: renameRoom,
    delete: deleteRoomApi,
    deleteAll: deleteAllRoomsApi,
    getMessages,
};

export const uploadFile = async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/upload', formData, {
        headers: {
            'Content-Type': 'multipart/form-data',
        },
    });
    return response.data;
};

export default api;
