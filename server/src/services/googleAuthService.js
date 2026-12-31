import User from '../models/User.js';

const buildSafeDisplayName = (displayName, normalizedEmail) => {
    const fallbackName = normalizedEmail.split('@')[0] || 'Voxa User';
    const rawName = (typeof displayName === 'string' && displayName.trim()) ? displayName.trim() : fallbackName;
    const clipped = rawName.slice(0, 100);
    return clipped.length >= 2 ? clipped : `${clipped} User`;
};

const shouldSyncAvatar = (currentAvatar, incomingPicture) => {
    if (!incomingPicture || typeof incomingPicture !== 'string') return false;
    if (!currentAvatar) return true;
    return currentAvatar.includes('ui-avatars.com');
};

/**
 * Find an existing user by Google ID or email (linking accounts cleanly),
 * or create a new password-less OAuth user with a safe name and synced avatar.
 */
export const findOrCreateGoogleUser = async ({ googleId, email, displayName, picture }) => {
    if (!googleId || !email) {
        const err = new Error('Incomplete Google account information');
        err.code = 'INCOMPLETE_GOOGLE_PROFILE';
        throw err;
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const safePicture = typeof picture === 'string' && picture.trim() ? picture.trim() : undefined;

    // 1. Existing Google-linked account
    let user = await User.findOne({ googleId }).select('+password');
    if (user) {
        if (shouldSyncAvatar(user.avatar, safePicture)) {
            user.avatar = safePicture;
            await user.save();
        }
        return user;
    }

    // 2. Link to existing email account
    user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (user) {
        user.googleId = googleId;
        if (shouldSyncAvatar(user.avatar, safePicture)) {
            user.avatar = safePicture;
        }
        await user.save();
        return user;
    }

    // 3. Create new password-less Google user
    const safeName = buildSafeDisplayName(displayName, normalizedEmail);
    user = await User.create({
        name: safeName,
        email: normalizedEmail,
        googleId,
        ...(safePicture ? { avatar: safePicture } : {}),
    });

    return user;
};
