import { addIntegration } from '@sentry/nextjs';

let extras: Promise<typeof import('@/lib/sentryFeedbackAndReplay')> | null = null;

export function loadSentryExtras() {
  extras ??= import('@/lib/sentryFeedbackAndReplay')
    .then((sentry) => {
      addIntegration(sentry.replayIntegration());
      addIntegration(
        sentry.feedbackIntegration({
          autoInject: false,
          showBranding: false,
          colorScheme: 'system',
        }),
      );
      return sentry;
    })
    .catch((error) => {
      extras = null;
      throw error;
    });
  return extras;
}
