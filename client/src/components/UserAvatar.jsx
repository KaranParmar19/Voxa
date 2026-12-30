import { useState } from 'react';
import { resolveAssetUrl } from '../services/api';

/**
 * Renders a user avatar image (including Google profile photos with no-referrer)
 * and falls back cleanly to the user's initial if no avatar is set or loading fails.
 */
export default function UserAvatar({ avatar, name, email, loading, alt = '' }) {
    const src = resolveAssetUrl(avatar);
    const [failedSrc, setFailedSrc] = useState('');
    const label = (name || email || 'U').trim();
    const initial = (label[0] || 'U').toUpperCase();

    if (!src || failedSrc === src) {
        return initial;
    }

    return (
        <img
            src={src}
            alt={alt}
            loading={loading}
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(src)}
        />
    );
}
