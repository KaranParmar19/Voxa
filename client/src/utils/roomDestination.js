// Only local Voxa destinations are valid after authentication.
export function sanitizeNextPath(value, fallback = '/dashboard') {
    if (typeof value !== 'string') return fallback;
    const trimmed = value.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
        return fallback;
    }

    if (trimmed === '/dashboard' || trimmed === '/settings') {
        return trimmed;
    }

    const roomMatch = trimmed.match(/^\/room\/([a-z0-9]{6})\/?$/i);
    if (roomMatch) {
        return '/room/' + roomMatch[1].toUpperCase();
    }

    const joinMatch = trimmed.match(/^\/join\/([a-z0-9]{6})\?invite=([^&#\s]+)$/i);
    if (joinMatch) {
        return '/join/' + joinMatch[1].toUpperCase() + '?invite=' + encodeURIComponent(decodeURIComponent(joinMatch[2]));
    }

    return fallback;
}

export function roomDestination(search) {
    const params = new URLSearchParams(search || '');
    const room = params.get('room');
    if (/^[a-z0-9]{6}$/i.test(room || '')) {
        const token = params.get('invite');
        return params.has('invite')
            ? '/join/' + room.toUpperCase() + '?invite=' + encodeURIComponent(token || '')
            : '/room/' + room.toUpperCase();
    }

    const next = params.get('next');
    if (next) {
        return sanitizeNextPath(next, '/dashboard');
    }

    return '/dashboard';
}

export function extractRoomCode(search) {
    const params = new URLSearchParams(search || '');
    const room = params.get('room');
    if (/^[a-z0-9]{6}$/i.test(room || '')) {
        return room.toUpperCase();
    }
    const next = sanitizeNextPath(params.get('next'), '');
    const match = next.match(/^\/(?:room|join)\/([a-z0-9]{6})(?:\?|$)/i);
    return match ? match[1].toUpperCase() : '';
}

const OAUTH_ERROR_MESSAGES = {
    access_denied: 'Google sign-in was canceled. Try again or sign in with your email and password.',
    email_not_verified: 'Verify your Google account email first, or sign in with email and password.',
    google_not_configured: 'Google sign-in is not configured on this server. Use email and password instead.',
    oauth_failed: 'Google sign-in could not be completed. Try again or sign in with email and password.',
    code_exchange_failed: 'Your Google sign-in expired before completing. Try signing in again.',
    invalid_state: 'Your Google sign-in session expired or could not be verified. Please try signing in again.',
};

export function oauthErrorMessage(codeOrMessage) {
    if (!codeOrMessage || typeof codeOrMessage !== 'string') return '';
    const trimmed = codeOrMessage.trim();
    if (!trimmed) return '';
    return OAUTH_ERROR_MESSAGES[trimmed] || trimmed;
}
