'use client';

import {
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { Capacitor } from '@capacitor/core';
import { ChevronRight, Loader2, Mail, MailCheck } from 'lucide-react';
import { sendSignInLinkToEmail, signOut, type AuthCredential } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { clearSessionCookie, establishSessionCookie } from '@/lib/authCookie';
import {
  GoogleAccountExistsError,
  getGoogleAuthErrorMessage,
  initNativeGoogleSignIn,
  signInWithExistingGoogle,
  signInWithGoogle,
  signOutNativeGoogle,
} from '@/lib/googleAuth';
import {
  AppleAccountExistsError,
  getAppleAuthErrorMessage,
  initNativeAppleSignIn,
  signInWithApple,
  signInWithExistingApple,
  signOutNativeApple,
} from '@/lib/appleAuth';
import { AccountConflictDialog } from '@/components/auth/AccountConflictDialog';
import {
  createEmailLinkSettings,
  setEmailLinkIntent,
} from '@/lib/emailLinkSettings';
import { describeSignInMethod, lookupAccountByEmail } from '@/lib/accountLookup';
import { clearOnboardingDraft, keepOnboardingDraftForReturn } from '@/lib/onboardingDraft';
import { hapticSuccess } from '@/lib/haptics';
import { playSuccess } from '@/lib/catchSounds';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { GoogleIcon } from '@/components/ui/GoogleIcon';
import { AppleIcon } from '@/components/ui/AppleIcon';
import { trackRegistration } from '@/lib/adpixels/client';
import type { OnboardingStepProps } from './types';
import {
  OnboardingHeading,
  OnboardingSpeechBubble,
  ONBOARDING_FLOW_TOP_CLASS,
  ONBOARDING_SPLIT_STEP_CLASS,
} from './OnboardingFrogHeader';
import { OnboardingButton, OnboardingFooter } from './OnboardingFooter';

type Step = 'enter' | 'email-sent';

type ReturningAccount = {
  name: string | null;
  frogName: string | null;
};

const EMAIL_LINK_STORAGE_KEY = 'emailForSignIn';

function goalPreview(raw?: string): string[] {
  try {
    const pair = JSON.parse(raw || '[]');
    return Array.isArray(pair) && pair.every((value) => typeof value === 'string') ? pair : [];
  } catch {
    return [];
  }
}

const LEGAL_LINK_CLASS =
  'font-semibold text-foreground/80 underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground/70';

export default function CreateAccountStep({
  selections, onNext, onBack, saving, onBusyChange, onAccountReady,
}: OnboardingStepProps & {
  onBusyChange: (busy: boolean) => void;
  onAccountReady: (uid: string) => void;
}) {
  const frogName = selections.frogName?.[0]?.trim() || 'Cookie';
  const humanName = selections.humanName?.[0]?.trim() || null;
  const [firstGoal, cadence] = goalPreview(selections.starterGoalPreview?.[0]);
  const goalCount = selections.starterPlan?.length ?? 0;
  const [step, setStep] = useState<Step>('enter');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<'google' | 'apple' | 'email' | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [appleFirst, setAppleFirst] = useState(false);
  const [conflict, setConflict] = useState<{
    credential: AuthCredential | null;
    provider: 'google' | 'apple';
  } | null>(null);
  const [existingEmail, setExistingEmail] = useState<{
    email: string;
    method: string | null;
  } | null>(null);
  const [returning, setReturning] = useState<ReturningAccount | null>(null);
  const [sentIntent, setSentIntent] = useState<'new-account' | 'existing-account'>(
    'new-account',
  );
  const [switching, setSwitching] = useState(false);
  const greeting = humanName && humanName.length <= 18 ? `${humanName}, we’re a team now!` : 'We’re a team now!';

  useEffect(() => {
    setAppleFirst(Capacitor.getPlatform() === 'ios');
  }, []);

  useEffect(() => {
    void initNativeGoogleSignIn().catch(() => {
      // The button action retries initialization and surfaces a friendly error.
    });
    void initNativeAppleSignIn().catch(() => {
      // Same here — the button retries and reports its own error.
    });
  }, []);

  const syncUser = async () => {
    const user = auth.currentUser;
    if (!user) throw new Error('Sign-in did not complete');
    await establishSessionCookie(user);
    const res = await fetch('/api/user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    });
    if (!res.ok) throw new Error('Could not load your account. Please try again.');
    const data = (await res.json()) as {
      isNewUser?: boolean;
      alreadyOnboarded?: boolean;
      name?: string | null;
      frogName?: string | null;
    };
    if (data.isNewUser && !user.isAnonymous) trackRegistration(user.uid);
    return { ...data, uid: user.uid };
  };

  // Signing in landed on an account that already exists and already has a frog.
  // Onboarding must stop here: continuing would overwrite that account's name
  // and frog name with the answers drafted in this session.
  const showReturning = (data: {
    name?: string | null;
    frogName?: string | null;
  }) => {
    clearOnboardingDraft();
    setReturning({ name: data.name ?? null, frogName: data.frogName ?? null });
    setConflict(null);
    setExistingEmail(null);
    setPending(null);
    setSwitching(false);
  };

  const finishSaved = (uid: string) => {
    hapticSuccess();
    playSuccess();
    onAccountReady(uid);
  };

  const handleGoogle = async () => {
    setPending('google');
    setError(null);
    try {
      const current = auth.currentUser;
      await signInWithGoogle({ linkTo: current?.isAnonymous ? current : null });
      const data = await syncUser();
      if (data.alreadyOnboarded) {
        showReturning(data);
        return;
      }
      finishSaved(data.uid);
    } catch (signInError: any) {
      if (signInError instanceof GoogleAccountExistsError) {
        setConflict({ credential: signInError.credential, provider: 'google' });
      } else {
        setError(getGoogleAuthErrorMessage(signInError));
      }
      setPending(null);
    }
  };

  const handleApple = async () => {
    setPending('apple');
    setError(null);
    try {
      const current = auth.currentUser;
      await signInWithApple({ linkTo: current?.isAnonymous ? current : null });
      const data = await syncUser();
      if (data.alreadyOnboarded) {
        showReturning(data);
        return;
      }
      finishSaved(data.uid);
    } catch (signInError: any) {
      if (signInError instanceof AppleAccountExistsError) {
        setConflict({ credential: signInError.credential, provider: 'apple' });
      } else {
        setError(getAppleAuthErrorMessage(signInError));
      }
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
      const data = await syncUser();
      if (data.alreadyOnboarded) {
        showReturning(data);
        return;
      }
      setConflict(null);
      setSwitching(false);
      finishSaved(data.uid);
    } catch (switchError: any) {
      setConflict(null);
      setError(
        conflict.provider === 'apple'
          ? getAppleAuthErrorMessage(switchError)
          : getGoogleAuthErrorMessage(switchError),
      );
      setSwitching(false);
    }
  };

  const sendEmailLink = async (address: string, intent: 'new-account' | 'existing-account') => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    await sendSignInLinkToEmail(
      auth,
      address,
      createEmailLinkSettings(`${origin}/auth/email-callback`),
    );
    window.localStorage.setItem(EMAIL_LINK_STORAGE_KEY, address);
    keepOnboardingDraftForReturn();
    setEmailLinkIntent(intent);
    setSentIntent(intent);
    setStep('email-sent');
  };

  const handleSendEmailLink = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;

    setPending('email');
    setError(null);
    try {
      // Firebase removed client-side sign-in-method lookup (email enumeration
      // protection), so ask the server before sending the link — otherwise the
      // link silently signs into the existing account with no warning at all.
      const lookup = await lookupAccountByEmail(trimmed);
      if (lookup.exists) {
        setExistingEmail({
          email: trimmed,
          method: describeSignInMethod(lookup.providers),
        });
        setPending(null);
        return;
      }
      await sendEmailLink(trimmed, 'new-account');
    } catch (sendError: unknown) {
      setError(sendError instanceof Error ? sendError.message : 'Could not send email link');
    } finally {
      setPending(null);
    }
  };

  const handleConfirmExistingEmail = async () => {
    if (!existingEmail || switching) return;
    setSwitching(true);
    try {
      await sendEmailLink(existingEmail.email, 'existing-account');
      setExistingEmail(null);
    } catch (sendError: unknown) {
      setError(
        sendError instanceof Error ? sendError.message : 'Could not send email link',
      );
      setExistingEmail(null);
    } finally {
      setSwitching(false);
    }
  };

  const handleUseAnotherAccount = async () => {
    setSwitching(true);
    await Promise.allSettled([
      auth ? signOut(auth) : Promise.resolve(),
      clearSessionCookie(),
      signOutNativeGoogle(),
      signOutNativeApple(),
    ]);
    setReturning(null);
    setSwitching(false);
    setStep('enter');
  };

  const returningFrogName = returning?.frogName?.trim() || 'your frog';

  const busy = pending !== null || saving || switching;
  useEffect(() => {
    onBusyChange(busy || !!returning || emailOpen);
    return () => onBusyChange(false);
  }, [busy, returning, emailOpen, onBusyChange]);

  const google = (primary: boolean) => (
    <ProviderButton
      key="google"
      primary={primary}
      onClick={handleGoogle}
      disabled={busy}
      loading={pending === 'google'}
    >
      <GoogleIcon className="h-[18px] w-[18px] shrink-0" /> Continue with Google
    </ProviderButton>
  );
  const apple = (primary: boolean) => (
    <ProviderButton
      key="apple"
      primary={primary}
      onClick={handleApple}
      disabled={busy}
      loading={pending === 'apple'}
    >
      <AppleIcon className="h-[18px] w-[18px] shrink-0" /> Continue with Apple
    </ProviderButton>
  );
  const providerButtons = appleFirst ? [apple(true), google(false)] : [google(false), apple(true)];

  const swap = {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -6 },
    transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] as const },
  };

  return (
    <div className={cn('relative flex w-full flex-1 flex-col', ONBOARDING_SPLIT_STEP_CLASS)}>
      {step === 'enter' ? (
        <OnboardingSpeechBubble message={greeting} />
      ) : null}
      <div className={cn('relative z-20 flex w-full flex-1 flex-col items-center lg:flex-none', ONBOARDING_FLOW_TOP_CLASS)}>
        <OnboardingHeading
          title={step === 'enter' ? `Save your progress with ${frogName}` : 'Check your inbox'}
          subtitle={
            step === 'enter'
              ? 'Create a free account to pick up where you left off on any device.'
              : sentIntent === 'existing-account'
                ? 'Tap the link to sign back into your account.'
                : 'Open the link on this device to finish signing in.'
          }
        />
        {step === 'enter' && !emailOpen && firstGoal && (
          <button
            type="button"
            onClick={onBack}
            disabled={busy}
            aria-label={`Review your goals. ${firstGoal}, ${cadence}`}
            className="mt-5 flex w-full max-w-[400px] items-center gap-3 rounded-[20px] bg-primary/[0.075] px-4 py-3 text-left transition-colors hover:bg-primary/10 disabled:pointer-events-none narrow:px-3"
          >
            <GoalArt text={firstGoal} taskRow />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-bold text-primary">
                {goalCount > 1 ? `First of ${goalCount} goals` : 'Our first goal'} · {cadence}
              </span>
              <span className="mt-0.5 line-clamp-2 break-words text-[15px] font-semibold leading-snug">{firstGoal}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-primary" />
          </button>
        )}
        {step === 'email-sent' ? (
          <motion.div
            {...swap}
            className="mt-6 flex w-full max-w-sm items-center gap-3.5 rounded-[20px] border-2 border-border/60 bg-card px-4 py-3.5 shadow-[0_3px_0_0_rgba(0,0,0,0.06)]"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <MailCheck className="h-[22px] w-[22px]" strokeWidth={2.25} />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-muted-foreground">
                Link sent to
              </span>
              <span className="block truncate text-[15px] font-bold text-foreground">
                {email.trim()}
              </span>
            </span>
          </motion.div>
        ) : null}
      </div>


      <OnboardingFooter
        className={
          step === 'enter' && !emailOpen
            ? 'pb-[calc(1.25rem+env(safe-area-inset-bottom))]'
            : undefined
        }
      >
        <AnimatePresence mode="wait" initial={false}>
          {step === 'enter' && !emailOpen ? (
            <motion.div key="providers" {...swap} className="flex w-full max-w-[400px] flex-col gap-3">
              {providerButtons}
              <ProviderButton
                onClick={() => {
                  setError(null);
                  setEmailOpen(true);
                }}
                disabled={busy}
              >
                <Mail className="h-[18px] w-[18px]" strokeWidth={2.5} /> Continue with email
              </ProviderButton>
            </motion.div>
          ) : step === 'enter' ? (
            <motion.form
              key="email"
              {...swap}
              onSubmit={handleSendEmailLink}
              className="flex w-full flex-col gap-2.5 md:w-80"
            >
              <Input
                type="email"
                inputMode="email"
                autoComplete="email"
                enterKeyHint="send"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoFocus
                placeholder="you@example.com"
                aria-label="Email address"
                name="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError(null);
                }}
                className="h-[52px] rounded-2xl border-2 border-border/60 bg-card px-4 text-base font-bold shadow-[0_3px_0_0_rgba(0,0,0,0.06)] placeholder:font-semibold placeholder:text-muted-foreground/50 focus-visible:border-primary/60 focus-visible:ring-4 focus-visible:ring-primary/10 focus-visible:ring-offset-0 md:text-base"
                required
              />
              <OnboardingButton
                type="submit"
                disabled={!email.trim() || busy}
                loading={pending === 'email'}
              >
                Send sign-in link
              </OnboardingButton>
            </motion.form>
          ) : sentIntent === 'new-account' ? (
            <motion.div key="sent" {...swap} className="flex w-full justify-center">
              <OnboardingButton onClick={onNext} loading={saving}>
                Continue as a guest for now
              </OnboardingButton>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {error ? <ErrorMsg>{error}</ErrorMsg> : null}

        {step === 'enter' ? (
          <p className="mt-1 max-w-[23rem] text-balance text-center text-xs leading-snug text-muted-foreground">
            By continuing, you agree to our{' '}
            <Link href="/terms" className={LEGAL_LINK_CLASS}>
              Terms
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className={LEGAL_LINK_CLASS}>
              Privacy Policy
            </Link>
            .
          </p>
        ) : null}

        {step === 'enter' ? (
          emailOpen ? (
            <OnboardingButton
              variant="ghost"
              onClick={() => {
                setEmailOpen(false);
                setError(null);
              }}
              disabled={busy}
            >
              Back
            </OnboardingButton>
          ) : (
            <OnboardingButton variant="ghost" disabled={busy} onClick={onNext}>
              Continue as a guest on this device
            </OnboardingButton>
          )
        ) : (
          <OnboardingButton variant="ghost" onClick={() => { setStep('enter'); setEmailOpen(true); }} disabled={saving}>
            Use a different email
          </OnboardingButton>
        )}
      </OnboardingFooter>

      <AccountConflictDialog
        open={!!existingEmail}
        busy={switching}
        title="You already have a frog!"
        message={
          <>
            <span className="font-bold text-foreground">{existingEmail?.email}</span>{' '}
            already has a Frogress account
            {existingEmail?.method ? ` you set up with ${existingEmail.method}` : ''}.
            We&apos;ll send a link to sign back into it — {frogName} from this
            session won&apos;t be saved.
          </>
        }
        confirmLabel="Sign in to my account"
        cancelLabel="Use a different email"
        onConfirm={handleConfirmExistingEmail}
        onCancel={() => setExistingEmail(null)}
      />

      <AccountConflictDialog
        open={!!conflict}
        busy={switching}
        title="You already have a frog!"
        message={`That ${conflict?.provider === 'apple' ? 'Apple' : 'Google'} account is already connected to a Frogress account. Switch to it? Your progress from this session will be left behind.`}
        confirmLabel="Switch to my account"
        onConfirm={handleSwitchToExisting}
        onCancel={() => setConflict(null)}
      />

      <AccountConflictDialog
        open={!!returning}
        busy={switching}
        title={returning?.name ? `Welcome back, ${returning.name}!` : 'Welcome back!'}
        message={`${returningFrogName} is right where you left them — nothing was renamed or reset. The frog you just set up here wasn't saved.`}
        confirmLabel={`Go to ${returningFrogName}`}
        cancelLabel="Use a different account"
        dismissOnBackdrop={false}
        onConfirm={() => window.location.replace('/')}
        onCancel={handleUseAnotherAccount}
      />
    </div>
  );
}

function ProviderButton({
  children,
  onClick,
  disabled,
  loading,
  primary = false,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex h-[50px] w-full items-center justify-center gap-2.5 rounded-2xl text-[15px] font-black transition-[transform,box-shadow,opacity] [-webkit-tap-highlight-color:transparent] active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-60',
        primary
          ? 'bg-black text-white shadow-[0_3px_0_0_#3f3f46] dark:bg-white dark:text-black dark:shadow-[0_3px_0_0_#a1a1aa]'
          : 'bg-card text-foreground shadow-[0_3px_0_0_hsl(var(--border))] ring-1 ring-border',
      )}
    >
      {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : children}
    </button>
  );
}

function ErrorMsg({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="w-full rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-center text-[13px] font-black text-destructive">
      {children}
    </p>
  );
}
