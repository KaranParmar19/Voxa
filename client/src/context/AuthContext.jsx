import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AUTH_EXPIRED_EVENT, authAPI } from '../services/api';
import { disconnectSocket } from '../services/socket';
import { sanitizeNextPath } from '../utils/roomDestination';

const AuthContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within AuthProvider');
    }
    return context;
};

function stripSensitiveOAuthParams() {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    let mutated = false;
    for (const key of ['code', 'token', 'next']) {
        if (url.searchParams.has(key)) {
            url.searchParams.delete(key);
            mutated = true;
        }
    }
    if (url.hash && /(?:^#|&)token=/.test(url.hash)) {
        url.hash = '';
        mutated = true;
    }
    if (mutated) {
        const cleanPath = url.pathname === '/auth/callback' ? '/' : url.pathname;
        const cleanSearch = url.searchParams.toString();
        const nextUrl = `${cleanPath}${cleanSearch ? `?${cleanSearch}` : ''}${url.hash}`;
        window.history.replaceState({}, document.title, nextUrl);
    }
}

function readOAuthParams(routerSearch) {
    const windowSearch = typeof window !== 'undefined' ? window.location.search : '';
    const windowHash = typeof window !== 'undefined' ? window.location.hash : '';
    const searchParams = new URLSearchParams(windowSearch || routerSearch || '');
    const hashParams = new URLSearchParams(windowHash.startsWith('#') ? windowHash.slice(1) : '');

    return {
        authCode: searchParams.get('code') || '',
        urlToken: searchParams.get('token') || hashParams.get('token') || '',
        nextParam: searchParams.get('next') || hashParams.get('next') || '',
    };
}

export const AuthProvider = ({ children }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const initialSearchRef = useRef(location.search);

    // Clear session when an authenticated API request returns 401
    useEffect(() => {
        const handleAuthExpired = () => {
            disconnectSocket();
            setUser(null);
        };
        window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
        return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    }, []);

    // Check if user is logged in or completing an OAuth callback on mount
    useEffect(() => {
        let active = true;

        const checkAuth = async () => {
            const { authCode, urlToken, nextParam } = readOAuthParams(initialSearchRef.current);
            const fallbackNext = sanitizeNextPath(nextParam, '/dashboard');

            // Secure OAuth callback: exchange one-time code for JWT
            if (authCode) {
                stripSensitiveOAuthParams();
                try {
                    const { data } = await authAPI.exchangeCode({ code: authCode });
                    if (!data?.token) {
                        throw new Error('Missing token from OAuth code exchange');
                    }
                    localStorage.setItem('voxaToken', data.token);

                    let profile = data;
                    try {
                        const meRes = await authAPI.getMe();
                        if (meRes?.data) {
                            profile = { ...data, ...meRes.data };
                        }
                    } catch {
                        // Fall back to the exchange response payload if /me fails transiently
                    }

                    if (!active) return;
                    setUser(profile);
                    setError(null);
                    setLoading(false);
                    navigate(sanitizeNextPath(data.next || nextParam, '/dashboard'), { replace: true });
                    return;
                } catch (err) {
                    console.error('OAuth code exchange failed:', err);
                    localStorage.removeItem('voxaToken');
                    if (!active) return;
                    setUser(null);
                    setLoading(false);
                    const errorQuery = new URLSearchParams({ oauth_error: 'code_exchange_failed' });
                    if (fallbackNext !== '/dashboard') {
                        errorQuery.set('next', fallbackNext);
                    }
                    navigate(`/login?${errorQuery.toString()}`, { replace: true });
                    return;
                }
            }

            // Legacy token-in-URL/hash fallback for backward compatibility
            if (urlToken) {
                localStorage.setItem('voxaToken', urlToken);
                stripSensitiveOAuthParams();
                try {
                    const { data } = await authAPI.getMe();
                    if (!active) return;
                    setUser(data);
                    setError(null);
                    setLoading(false);
                    navigate(fallbackNext, { replace: true });
                    return;
                } catch {
                    localStorage.removeItem('voxaToken');
                    if (!active) return;
                    setUser(null);
                    setLoading(false);
                    navigate('/login?oauth_error=oauth_failed', { replace: true });
                    return;
                }
            }

            // Normal flow: verify stored JWT
            const token = localStorage.getItem('voxaToken');
            if (token) {
                try {
                    const { data } = await authAPI.getMe();
                    if (active) setUser(data);
                } catch {
                    localStorage.removeItem('voxaToken');
                    if (active) setUser(null);
                }
            }
            if (active) setLoading(false);
        };

        checkAuth();
        return () => {
            active = false;
        };
    }, [navigate]);

    const signup = async (name, email, password, turnstileToken) => {
        try {
            setError(null);
            const payload = { name, email, password };
            if (turnstileToken) {
                payload['cf-turnstile-response'] = turnstileToken;
            }
            const { data } = await authAPI.signup(payload);
            localStorage.setItem('voxaToken', data.token);
            setUser(data);
            return { success: true };
        } catch (err) {
            const message = err.response?.data?.message || err.message || 'Signup failed';
            setError(message);
            return { success: false, error: message };
        }
    };

    const login = async (email, password, turnstileToken) => {
        try {
            setError(null);
            const payload = { email, password };
            if (turnstileToken) {
                payload['cf-turnstile-response'] = turnstileToken;
            }
            const { data } = await authAPI.login(payload);
            localStorage.setItem('voxaToken', data.token);
            setUser(data);
            return { success: true };
        } catch (err) {
            const message = err.response?.data?.message || err.message || 'Login failed';
            setError(message);
            return { success: false, error: message };
        }
    };

    const googleAuth = async ({ accessToken, idToken }) => {
        try {
            setError(null);
            const { data } = await authAPI.googleToken({ accessToken, idToken });
            localStorage.setItem('voxaToken', data.token);
            setUser(data);
            return { success: true };
        } catch (err) {
            const message = err.response?.data?.message || err.message || 'Google sign-in failed';
            setError(message);
            return { success: false, error: message };
        }
    };

    const logout = useCallback(() => {
        localStorage.removeItem('voxaToken');
        disconnectSocket();
        setUser(null);
    }, []);

    const updateUser = useCallback((updates) => {
        setUser((prev) => {
            if (typeof updates === 'function') {
                return updates(prev);
            }
            if (!updates) return prev;
            return prev ? { ...prev, ...updates } : updates;
        });
    }, []);

    const updateProfile = useCallback(async ({ name }) => {
        try {
            setError(null);
            const { data } = await authAPI.updateProfile({ name });
            if (data?.user) {
                setUser((prev) => (prev ? { ...prev, ...data.user } : data.user));
                return { success: true, user: data.user };
            }
            return { success: false, error: 'Profile update failed' };
        } catch (err) {
            const message = err.response?.data?.message || err.message || 'Profile update failed';
            setError(message);
            return { success: false, error: message };
        }
    }, []);

    const refreshUser = useCallback(async () => {
        const token = localStorage.getItem('voxaToken');
        if (!token) return null;
        try {
            const { data } = await authAPI.getMe();
            setUser(data);
            return data;
        } catch {
            return null;
        }
    }, []);

    const value = {
        user,
        loading,
        error,
        signup,
        login,
        googleAuth,
        logout,
        updateUser,
        updateProfile,
        refreshUser,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
