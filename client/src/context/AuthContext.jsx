import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within AuthProvider');
    }
    return context;
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Check if user is logged in on mount
    useEffect(() => {
        const checkAuth = async () => {
            const params = new URLSearchParams(window.location.search);

            // ── Secure OAuth flow: exchange one-time code for JWT ──
            // The server now sends a short-lived code instead of the JWT directly in the URL
            const authCode = params.get('code');
            if (authCode) {
                try {
                    const { data } = await authAPI.exchangeCode({ code: authCode });
                    if (data.token) {
                        localStorage.setItem('voxaToken', data.token);
                        setUser(data);
                    }
                } catch (err) {
                    console.error('OAuth code exchange failed:', err);
                }
                // Clean URL regardless of success/failure
                window.history.replaceState({}, document.title, '/');
                setLoading(false);
                return;
            }

            // ── Legacy: handle old token-in-URL flow for backward compatibility ──
            const urlToken = params.get('token');
            if (urlToken) {
                localStorage.setItem('voxaToken', urlToken);
                window.history.replaceState({}, document.title, '/');
            }

            // ── Normal flow: verify stored token ──
            const token = localStorage.getItem('voxaToken');
            if (token) {
                try {
                    const { data } = await authAPI.getMe();
                    setUser(data);
                } catch {
                    localStorage.removeItem('voxaToken');
                }
            }
            setLoading(false);
        };

        checkAuth();
    }, []);

    const signup = async (name, email, password) => {
        try {
            setError(null);
            const { data } = await authAPI.signup({ name, email, password });
            localStorage.setItem('voxaToken', data.token);
            setUser(data);
            return { success: true };
        } catch (err) {
            const message = err.response?.data?.message || err.message || 'Signup failed';
            setError(message);
            return { success: false, error: message };
        }
    };

    const login = async (email, password) => {
        try {
            setError(null);
            const { data } = await authAPI.login({ email, password });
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
