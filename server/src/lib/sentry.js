import * as Sentry from '@sentry/node';

export const initSentry = () => {
  if (!process.env.SENTRY_DSN) {
    return;
  }

  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || 'development',
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE || 0.2),
    sendDefaultPii: false,
  });
};

export const setupSentryErrorHandler = (app) => {
  if (!process.env.SENTRY_DSN) {
    return;
  }
  if (typeof Sentry.setupExpressErrorHandler === 'function') {
    Sentry.setupExpressErrorHandler(app);
  }
};

export { Sentry };
