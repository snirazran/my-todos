import { captureRouterTransitionStart, init } from '@sentry/nextjs';
import { loadSentryExtras } from '@/lib/sentryExtras';
import { whenSettled } from '@/lib/settled';

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

init({
  dsn,
  enabled: !!dsn,
  tracesSampleRate: 0.1,
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 1.0,
});

if (dsn) void whenSettled().then(loadSentryExtras).catch(() => {});

export const onRouterTransitionStart = captureRouterTransitionStart;
