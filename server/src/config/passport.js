import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import User from '../models/User.js';
import logger from '../lib/logger.js';
import { getGoogleCallbackUrl, isGoogleOAuthConfigured } from './env.js';
import { findOrCreateGoogleUser } from '../services/googleAuthService.js';

export const handleGoogleVerifyProfile = async (profile, done) => {
    try {
        const emails = Array.isArray(profile?.emails) ? profile.emails : [];
        const verifiedEntry = emails.find((entry) => entry?.value && entry?.verified !== false);
        const primaryEntry = verifiedEntry || emails.find((entry) => entry?.value);

        if (!profile?.id || !primaryEntry?.value) {
            return done(null, false, { message: 'Incomplete Google account information', code: 'incomplete_profile' });
        }

        if (primaryEntry.verified === false) {
            return done(null, false, {
                message: 'Please verify your Google account email before signing in',
                code: 'email_not_verified',
            });
        }

        const photos = Array.isArray(profile?.photos) ? profile.photos : [];
        const picture = photos.find((p) => p?.value)?.value;

        const user = await findOrCreateGoogleUser({
            googleId: profile.id,
            email: primaryEntry.value,
            displayName: profile.displayName,
            picture,
        });

        return done(null, user);
    } catch (error) {
        return done(error, null);
    }
};

export const configurePassport = () => {
    if (isGoogleOAuthConfigured()) {
        const callbackURL = getGoogleCallbackUrl();
        logger.info({ callbackURL }, 'google_oauth_configured');

        passport.use(
            new GoogleStrategy(
                {
                    clientID: process.env.GOOGLE_CLIENT_ID.trim(),
                    clientSecret: process.env.GOOGLE_CLIENT_SECRET.trim(),
                    callbackURL,
                    scope: ['profile', 'email'],
                },
                async (_accessToken, _refreshToken, profile, done) => {
                    await handleGoogleVerifyProfile(profile, done);
                }
            )
        );
    } else {
        logger.warn('google_oauth_not_configured — using email/password only');
    }

    passport.serializeUser((user, done) => {
        done(null, user.id || user._id?.toString?.());
    });

    passport.deserializeUser(async (id, done) => {
        try {
            const user = await User.findById(id).select('-password');
            done(null, user);
        } catch (error) {
            done(error, null);
        }
    });

    return passport;
};

configurePassport();

export default passport;
