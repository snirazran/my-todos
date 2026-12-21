'use client';

import { sendSignInLinkToEmail, type AuthCredential } from 'firebase/auth';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { auth } from '@/lib/firebase';
import {
  GoogleAccountExistsError,
  getGoogleAuthErrorMessage,
  initNativeGoogleSignIn,
  signInWithExistingGoogle,
  signInWithGoogle,
} from '@/lib/googleAuth';
import {
  AppleAccountExistsError,
  getAppleAuthErrorMessage,
  initNativeAppleSignIn,
  signInWithApple,
  signInWithExistingApple,
} from '@/lib/appleAuth';
import {
  getPasswordAuthErrorMessage,
  signInWithPassword,
} from '@/lib/passwordAuth';
import { AccountConflictDialog } from '@/components/auth/AccountConflictDialog';
import { GoogleIcon } from '@/components/ui/GoogleIcon';
import { AppleIcon } from '@/components/ui/AppleIcon';
import { establishSessionCookie } from '@/lib/authCookie';
import {
  createEmailLinkSettings,
  setEmailLinkIntent,
} from '@/lib/emailLinkSettings';
import { describeSignInMethod, lookupAccountByEmail } from '@/lib/accountLookup';
import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Loader2, ArrowRight, Mail } from 'lucide-react';
import pond from '@/components/auth/FirstPond.module.css';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { useAuthPond } from '@/components/auth/AuthSplitScene';
import { useNotification } from '@/components/providers/NotificationProvider';
import { useAuth } from '@/components/auth/AuthContext';
import { trackRegistration } from '@/lib/adpixels/client';

const CATCH_SWALLOW_HOLD_MS = 320;
const CATCH_BAILOUT_MS = 3200;

type Step = 'enter' | 'email-sent';

const PASSWORD_LOGIN_ENABLED = true;
const EMAIL_LINK_STORAGE_KEY = 'emailForSignIn';
const POST_LOGIN_ROUTE_KEY = 'frogress.post-login-route';

function LoginPageInner() {
  const searchParams = useSearchParams();
  const { user: authUser } = useAuth();
  const { showNotification } = useNotification();
  const navigatedRef = useRef(false);
  const googleFlowRef = useRef(false);
  const isUpgrade = searchParams?.get('upgrade') === '1';
  const requestedNext = searchParams?.get('next');
  const postLoginRoute =
    requestedNext && requestedNext.startsWith('/') && !requestedNext.startsWith('//')
      ? requestedNext
      : '/';
  const [step, setStep] = useState<Step>('enter');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [usePassword, setUsePassword] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [appleFirst, setAppleFirst] = useState(false);
  const showEmailForm = emailOpen || usePassword || email.length > 0;

  useEffect(() => {
    setAppleFirst(Capacitor.getPlatform() === 'ios');
  }, []);

  const [pending, setPending] = useState<'google' | 'apple' | 'email' | null>(null);
  const loading = pending !== null;
  const [resendIn, setResendIn] = useState(0);
  const [conflict, setConflict] = useState<{
    credential: AuthCredential | null;
    provider: 'google' | 'apple';
  } | null>(null);
  const [existingEmail, setExistingEmail] = useState<{
    email: string;
    method: string | null;
  } | null>(null);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const { catchFly } = useAuthPond();

  useEffect(() => {
    void initNativeGoogleSignIn().catch(() => {
      // The button action retries initialization and surfaces a friendly error.
    });
    void initNativeAppleSignIn().catch(() => {
      // Same here — the button retries and reports its own error.
    });
  }, []);

  const prepareSignedInRoute = async (route = '/') => {
    const user = auth.currentUser;
    if (!user) throw new Error('Authentication did not complete');
    await establishSessionCookie(user);
    const res = await fetch('/api/user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    });
    if (!res.ok) throw new Error('Could not load your account. Please try again.');
    const data = await res.json();
    if (data?.isNewUser && !user.isAnonymous) trackRegistration(user.uid);
    return data?.isNewUser || data?.user?.onboardingCompleted === false ? '/onboarding' : route;
  };

  const navigateOnce = (route: string) => {
    if (navigatedRef.current) return;
    navigatedRef.current = true;
    // Authentication changes both Firebase client state and the server cookie.
    // A document navigation guarantees the next render sees both, avoiding a
    // stale App Router tree after logout/login inside the Capacitor webview.
    window.location.replace(route);
  };

  const catchFlyThenNavigate = async (route: string) => {
    let settled = false;
    const go = () => {
      if (settled) return;
      settled = true;
      clearTimeout(bailout);
      navigateOnce(route);
    };
    const bailout = setTimeout(go, CATCH_BAILOUT_MS);
    await catchFly(() => new Promise<void>((resolve) => {
      setTimeout(() => {
        go();
        resolve();
      }, CATCH_SWALLOW_HOLD_MS);
    }), true);
  };

  // Safety net: signInWithPopup's promise can hang in the opener even though
  // the sign-in succeeded (AuthContext still gets the user and the session
  // cookie). If a signed-in, non-anonymous user is somehow still parked on
  // this page, route them out instead of waiting for a manual refresh.
  useEffect(() => {
    if (!authUser || authUser.isAnonymous || navigatedRef.current) return;
    const timer = setTimeout(async () => {
      if (navigatedRef.current || googleFlowRef.current) return;
      try {
        navigateOnce(await prepareSignedInRoute(postLoginRoute));
      } catch {
        navigateOnce('/');
      }
    }, 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser]);

  const handleGoogle = async () => {
    setPending('google');
    googleFlowRef.current = true;
    try {
      const current = auth.currentUser;
      const shouldLink = isUpgrade && current?.isAnonymous;
      await signInWithGoogle({ linkTo: shouldLink ? current : null });
      const route = await prepareSignedInRoute(postLoginRoute);
      await catchFlyThenNavigate(route);
    } catch (err: any) {
      googleFlowRef.current = false;
      if (err instanceof GoogleAccountExistsError) {
        setConflict({ credential: err.credential, provider: 'google' });
      } else {
        showNotification(getGoogleAuthErrorMessage(err), undefined, {
          durationMs: 5000,
        });
      }
      setPending(null);
    }
  };

  const handleApple = async () => {
    setPending('apple');
    googleFlowRef.current = true;
    try {
      const current = auth.currentUser;
      const shouldLink = isUpgrade && current?.isAnonymous;
      await signInWithApple({ linkTo: shouldLink ? current : null });
      const route = await prepareSignedInRoute(postLoginRoute);
      await catchFlyThenNavigate(route);
    } catch (err: any) {
      googleFlowRef.current = false;
      if (err instanceof AppleAccountExistsError) {
        setConflict({ credential: err.credential, provider: 'apple' });
      } else {
        showNotification(getAppleAuthErrorMessage(err), undefined, {
          durationMs: 5000,
        });
      }
      setPending(null);
    }
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !password || loading) return;
    setPending('email');
    googleFlowRef.current = true;
    try {
      await signInWithPassword(trimmed, password);
      const route = await prepareSignedInRoute(postLoginRoute);
      await catchFlyThenNavigate(route);
    } catch (err) {
      googleFlowRef.current = false;
      showNotification(getPasswordAuthErrorMessage(err), undefined, {
        durationMs: 5000,
      });
      setPending(null);
    }
  };

  const handleSwitchToExisting = async () => {
    if (!conflict || switching) return;
    const isApple = conflict.provider === 'apple';
    setSwitching(true);
    try {
      if (isApple) {
        await signInWithExistingApple(conflict.credential);
      } else {
        await signInWithExistingGoogle(conflict.credential);
      }
      const route = await prepareSignedInRoute(postLoginRoute);
      navigateOnce(route);
    } catch (err: any) {
      setConflict(null);
      setSwitching(false);
      showNotification(
        isApple
          ? getAppleAuthErrorMessage(err)
          : getGoogleAuthErrorMessage(err),
        undefined,
        { durationMs: 5000 },
      );
    }
  };

  const sendEmailLink = async (
    address: string,
    intent: 'new-account' | 'existing-account' | null,
  ) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    await sendSignInLinkToEmail(
      auth,
      address,
      createEmailLinkSettings(`${origin}/auth/email-callback`),
    );
    window.localStorage.setItem(EMAIL_LINK_STORAGE_KEY, address);
    window.localStorage.setItem(POST_LOGIN_ROUTE_KEY, postLoginRoute);
    setEmailLinkIntent(intent);
    setStep('email-sent');
    setResendIn(30);
  };

  const handleConfirmExistingEmail = async () => {
    if (!existingEmail || switching) return;
    setSwitching(true);
    try {
      await sendEmailLink(existingEmail.email, 'existing-account');
      setExistingEmail(null);
    } catch (err: any) {
      setExistingEmail(null);
      showNotification(err?.message || 'Could not send email link');
    } finally {
      setSwitching(false);
    }
  };

  const handleSendEmailLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setPending('email');

    await catchFly(async () => {
      try {
        // A guest upgrading loses this device's progress if the email turns out
        // to belong to an existing account, so warn before sending the link.
        if (isUpgrade) {
          const lookup = await lookupAccountByEmail(trimmed);
          if (lookup.exists) {
            setExistingEmail({
              email: trimmed,
              method: describeSignInMethod(lookup.providers),
            });

            return;
          }
        }
        await sendEmailLink(trimmed, isUpgrade ? 'new-account' : null);
      } catch (err: any) {
        showNotification(err?.message || 'Could not send email link');

      } finally {
        setPending(null);
      }
    });
  };

  const back = () => {
    setStep('enter');
  };

  const handleResend = async () => {
    if (resendIn > 0) return;
    try {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : '';
      await sendSignInLinkToEmail(
        auth,
        email.trim(),
        createEmailLinkSettings(`${origin}/auth/email-callback`),
      );
      setResendIn(30);
    } catch (err: any) {
      showNotification(err?.message || 'Could not resend the link');
    }
  };

  const existingEmailMessage = (
    <>
      <span className="font-bold text-foreground">{existingEmail?.email}</span>{' '}
      already has a Frogress account
      {existingEmail?.method ? ` you set up with ${existingEmail.method}` : ''}.
      We&apos;ll send a link to sign back into it — your guest progress on this
      device will be left behind.
    </>
  );

  return (
    <>
      <div className={cn(pond.enter, 'flex w-full max-w-[448px] flex-1 flex-col items-center justify-center px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[var(--shore)] short:pb-[calc(0.5rem+env(safe-area-inset-bottom))] lg:py-12')}>
        {step === 'enter' && (
          <div className={cn(pond.loginIntro, 'mb-6 mt-3 text-center')}>
            <h1 className="text-balance text-[30px] font-bold leading-tight tracking-tight short:text-[26px] lg:text-[36px]">
              {isUpgrade ? 'Save your frog' : <>Welcome <span className="text-primary">back!</span></>}
            </h1>
            <p className={cn(!isUpgrade && pond.loginHint, 'mx-auto mt-2 max-w-[22rem] text-balance text-[15px] font-medium leading-snug text-muted-foreground short:text-sm')}>
              {isUpgrade
                ? 'Keep your frog and goals when you change devices.'
                : 'Sign in to see your frog and today’s goals.'}
            </p>
          </div>
        )}
        <div className="relative w-full">
          {step === 'enter' && (
            <>
              {!showEmailForm && <div className={cn('flex gap-3', appleFirst ? 'flex-col-reverse' : 'flex-col')}>
                <button
                  onClick={handleGoogle}
                  disabled={loading}
                  className="flex h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl bg-card text-[15px] font-black text-foreground ring-1 ring-border shadow-[0_3px_0_0_hsl(var(--border))] transition-[transform,box-shadow] active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {pending === 'google' ? (
                    <Loader2 aria-label="Signing in" className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <GoogleIcon /> Continue with Google
                    </>
                  )}
                </button>

                <button
                  onClick={handleApple}
                  disabled={loading}
                  className="flex h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl bg-black text-[15px] font-black text-white shadow-[0_3px_0_0_#3f3f46] transition-[transform,box-shadow] active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-black dark:shadow-[0_3px_0_0_#a1a1aa]"
                >
                  {pending === 'apple' ? (
                    <Loader2 aria-label="Signing in" className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <AppleIcon /> Continue with Apple
                    </>
                  )}
                </button>
              </div>}

              {showEmailForm ? (
                <form
                  onSubmit={usePassword ? handlePasswordSignIn : handleSendEmailLink}
                  className="space-y-3"
                >
                  <Input
                    id="email"
                    type="email"
                    aria-label="Email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    autoFocus={emailOpen}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-12 rounded-2xl border-border bg-card px-4 text-base focus-visible:ring-primary/30"
                    required
                  />
                  {usePassword && (
                    <Input
                      id="password"
                      type="password"
                      aria-label="Password"
                      placeholder="Password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-12 rounded-2xl border-border bg-card px-4 text-base focus-visible:ring-primary/30"
                      required
                    />
                  )}
                  <button
                    type="submit"
                    disabled={
                      !email.trim() || (usePassword && !password) || loading
                    }
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-[15px] font-black text-primary-foreground shadow-[0_4px_0_0_#2c511a] transition-[transform,box-shadow,opacity] active:translate-y-1 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
                  >
                    {loading ? (
                      <Loader2 aria-label="Signing in" className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        {usePassword ? 'Sign in' : 'Send sign-in link'}{' '}
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                  {PASSWORD_LOGIN_ENABLED && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => setUsePassword((value) => !value)}
                      className="mx-auto block min-h-11 text-sm font-bold text-primary hover:underline"
                    >
                      {usePassword
                        ? 'Email me a sign-in link instead'
                        : 'Use a password instead'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setEmailOpen(false);
                      setUsePassword(false);
                      setPassword('');
                      setEmail('');
                    }}
                    className="mx-auto block min-h-11 text-sm font-semibold text-muted-foreground hover:underline"
                  >
                    Other sign-in options
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setEmailOpen(true)}
                  disabled={loading}
                  className="mt-3 flex h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl bg-card text-[15px] font-black text-foreground ring-1 ring-border shadow-[0_3px_0_0_hsl(var(--border))] transition-[transform,box-shadow] active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Mail className="h-[18px] w-[18px]" strokeWidth={2.5} /> Continue with email
                </button>
              )}

              <p className="mt-4 text-balance text-center text-xs leading-snug text-muted-foreground">
                By continuing, you agree to our{' '}
                <Link
                  href="/terms"
                  className="font-semibold text-foreground/80 underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground/70"
                >
                  Terms
                </Link>{' '}
                and{' '}
                <Link
                  href="/privacy"
                  className="font-semibold text-foreground/80 underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground/70"
                >
                  Privacy Policy
                </Link>
                .
              </p>
            </>
          )}
          {step === 'email-sent' && (
            <div className="flex flex-col items-center pt-8 text-center">
              <h1 className="text-[28px] font-bold tracking-tight text-foreground">
                Check your email
              </h1>
              <p className="mt-2 max-w-full break-words text-[15px] text-muted-foreground">
                We sent a sign-in link to
                <br />
                <span className="font-bold text-foreground">{email}</span>
              </p>
              <button
                onClick={handleResend}
                disabled={resendIn > 0}
                className="mt-5 min-h-11 text-sm font-bold text-primary hover:underline disabled:cursor-default disabled:text-muted-foreground disabled:no-underline"
              >
                {resendIn > 0 ? `Resend link in ${resendIn}s` : 'Resend link'}
              </button>
              <button
                onClick={back}
                className="min-h-11 text-sm font-bold text-primary hover:underline"
              >
                Use a different email
              </button>
            </div>
          )}
        </div>

        {!isUpgrade && step === 'enter' && !showEmailForm && (
          <Link
            href="/welcome"
            aria-disabled={loading}
            onClick={(event) => { if (loading) event.preventDefault(); }}
            className={cn(pond.newAccount, 'mt-5 flex min-h-12 items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground')}
          >
            No frog yet? <span className="font-bold text-primary hover:underline">Meet your frog</span>
          </Link>
        )}
      </div>

      <AccountConflictDialog
        open={!!conflict}
        busy={switching}
        title="You already have a frog!"
        message={`That ${conflict?.provider === 'apple' ? 'Apple' : 'Google'} account is already connected to a Frogress account. Switch to it? Your guest progress on this device will be left behind.`}
        confirmLabel="Switch to my account"
        onConfirm={handleSwitchToExisting}
        onCancel={() => setConflict(null)}
      />

      <AccountConflictDialog
        open={!!existingEmail}
        busy={switching}
        title="You already have a frog!"
        message={existingEmailMessage}
        confirmLabel="Sign in to my account"
        cancelLabel="Use a different email"
        onConfirm={handleConfirmExistingEmail}
        onCancel={() => setExistingEmail(null)}
      />
    </>
  );
}

export default function LoginPage() {
  // useSearchParams() requires a Suspense boundary during prerender (Next 16).
  return (
    <Suspense fallback={null}>
      <LoginPageInner />
    </Suspense>
  );
}
