'use client';

import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import useSWR, { mutate, preload } from 'swr';
import { format } from 'date-fns';
import type { OnboardingStepProps } from './steps/types';
import AdoptFrogStep, { KEYBOARD_EASE } from './steps/AdoptFrogStep';
import HumanNameStep from './steps/HumanNameStep';
import NotificationStep, { canOfferNotifications } from './steps/NotificationStep';
import TrackingStep from './steps/TrackingStep';
import AboutIntroStep from './steps/AboutIntroStep';
import TraitStep from './steps/TraitStep';
import ProfileQuestionsStep, { preloadFocusAreas, useProfileQuestions } from './steps/ProfileQuestionsStep';
import CreateAccountStep from './steps/CreateAccountStep';
import StarterPlanStep, {
  preloadStarterPlan,
  readStarterEdits,
  starterPlanParams,
  starterPlanUrl,
} from './steps/StarterPlanStep';
import CelebrationStep from './steps/CelebrationStep';
import PlusStep from './steps/PlusStep';
import SavingStep, { type SavePhase } from './steps/SavingStep';
import { StreakSheet } from '@/components/ui/streak/StreakSheet';
import { WidgetPromptSheet } from '@/components/ui/WidgetPromptSheet';
import { useWidgetPinStore } from '@/lib/widget/pinStore';
import { recordPledgeAsk, shouldAskAfterPledge } from '@/lib/widget/prompt';
import type { CheckInResult } from '@/lib/streak/types';
import { OnboardingTopBar } from './steps/OnboardingTopBar';
import {
  OnboardingFrogStage,
  OnboardingProgressDock,
  ONBOARDING_FROG_WIDE_POSITION_CLASS,
  ONBOARDING_SPLIT_BAR_CLASS,
  ONBOARDING_SPLIT_CONTAINER_CLASS,
  SCENE_GLIDE_TRANSITION,
  type FrogPose,
} from './steps/OnboardingFrogHeader';
import { cn } from '@/lib/utils';
import type { FrogEmote, FrogHandle } from '@/components/ui/frog';
import { pickEmote } from '@/lib/frogEmotes';
import { signInAnonymously } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { establishSessionCookie } from '@/lib/authCookie';
import { FirstPond } from '@/components/auth/FirstPond';
import pond from '@/components/auth/FirstPond.module.css';
import { resetBootstrapCache } from '@/lib/bootstrapFetcher';
import { useAuth } from '@/components/auth/AuthContext';
import { primeWardrobeIndicesCache, useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { findStarterSkin } from '@/lib/skins/starterSkins';
import { prepareFirstStreak, streakKey } from '@/hooks/useLoginStreak';
import { todayTasksKey } from '@/hooks/useTaskData';
import { preloadBackgrounds } from '@/hooks/useBackgrounds';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { BARRIER_QUESTION_PREFIX } from '@/lib/quests/starterPlan';
import { useAutoPopupHold } from '@/lib/popupGate';
import { appTrackingStatus } from '@/lib/adpixels/appTracking';
// Answers are drafted before sign-in, so they're persisted locally to survive the
// email magic-link round trip (which reloads onto a fresh /onboarding). They are
// dropped the moment the flow lands on an account that already finished onboarding.
import {
  clearOnboardingDraft,
  keepOnboardingDraftForReturn,
  saveOnboardingDraft,
  takeOnboardingDraft,
  takeNewEmailUser,
} from '@/lib/onboardingDraft';

const STEP_IDS = [
  'name', 'trait', 'humanName', 'aboutIntro', 'focusAreas', 'plan', 'createAccount', 'notifications', 'tracking',
] as const;

type StepId = (typeof STEP_IDS)[number];

const STEP_ANALYTICS_INDEX: Record<StepId, number> = {
  name: 0, trait: 0.5, humanName: 1, aboutIntro: 2, focusAreas: 3,
  plan: 4, createAccount: 5, notifications: 6, tracking: 7,
};

const STEP_LABELS: Record<StepId, string> = {
  name: 'Your frog',
  trait: 'Personality',
  humanName: 'Meet each other',
  aboutIntro: 'First catch',
  focusAreas: 'Your goals',
  plan: 'Your plan',
  createAccount: 'Save progress',
  notifications: 'Reminders',
  tracking: 'Privacy',
};

const STEP_ENTRY_EMOTES: Partial<Record<StepId, FrogEmote>> = {
  trait: 'question',
  notifications: 'question',
  createAccount: 'loveHeartbeat',
  tracking: 'question',
  plan: 'hop',
};
const FREE_TEXT_ANSWERS = new Set(['humanName', 'frogName', 'frogSkin', 'starterPlan', 'starterPlanChoice', 'starterGoalPreview', 'starterGoalEdits', 'firstCatch']);

type PlanResult = {
  created: number;
  firstGoal?: string;
  alreadyApplied?: boolean;
  categoryTagMap?: Array<{ categoryId: string; tagIds: string[] }>;
};

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(url);
  return res.json();
}

const loadJson = (url: string) =>
  fetch(url, { cache: 'no-store' }).then((res) => res.json());

const currentTasksKey = () =>
  todayTasksKey(format(new Date(), 'yyyy-MM-dd'), Intl.DateTimeFormat().resolvedOptions().timeZone);

export default function OnboardingPage() {
  const router = useRouter();
  const { user: authUser, loading: authLoading } = useAuth();
  const hasAccount = !!authUser && !authUser.isAnonymous;
  const { indices: wardrobeIndices } = useWardrobeIndices(hasAccount);
  const [currentId, setStep] = useState<StepId>('name');
  const [catching, setCatching] = useState(false);
  const frogRef = useRef<FrogHandle>(null);
  const frogBoxRef = useRef<HTMLDivElement>(null);
  const [saveError, setSaveError] = useState(false);
  const [planResult, setPlanResult] = useState<PlanResult | null>(null);
  const saveLock = useRef(false);
  const [askNotifications, setAskNotifications] = useState(false);
  const [accountBusy, setAccountBusy] = useState(false);
  const [selections, setSelections] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);
  const [savePhase, setSavePhase] = useState<SavePhase>('account');
  const [dayOne, setDayOne] = useState<CheckInResult | null>(null);
  const firstStreak = useRef<Promise<CheckInResult | null> | null>(null);
  const [openingStreak, setOpeningStreak] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [widgetOpen, setWidgetOpen] = useState(false);
  const [direction, setDirection] = useState(1);
  const [subStep, setSubStep] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [frogPose, setFrogPose] = useState<FrogPose | null>(null);
  const [giftOpened, setGiftOpened] = useState(false);
  const starterSkin = findStarterSkin(selections.frogSkin?.[0]);
  const starterSkinIndex = starterSkin.riveIndex;
  const stageIndices = useMemo(() => {
    if (hasAccount) {
      return starterSkinIndex ? { ...wardrobeIndices, skin: starterSkinIndex } : wardrobeIndices;
    }
    return starterSkinIndex
      ? { skin: starterSkinIndex, hat: 0, body: 0, hand_item: 0 }
      : undefined;
  }, [hasAccount, wardrobeIndices, starterSkinIndex]);
  const mainRef = useRef<HTMLElement | null>(null);
  const { data: streakCache } = useSWR<{ view?: { goal?: { days: number } | null } | null }>(
    widgetOpen ? streakKey() : null,
    null,
    { revalidateOnMount: false, revalidateOnFocus: false },
  );
  const { data: todayTasks } = useSWR<{ tasks?: { id: string; text: string; completed: boolean }[] }>(
    celebrating ? currentTasksKey() : null,
    loadJson,
  );
  useAutoPopupHold('onboarding', saving || !!planResult);
  const arrivalCheckedRef = useRef(false);
  const draftRead = useRef(false);
  const [resumeUid, setResumeUid] = useState<string | null>(null);
  const [arrivedWithAccount, setArrivedWithAccount] = useState(
    () => !!auth?.currentUser && !auth.currentUser.isAnonymous,
  );
  const [askTracking, setAskTracking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void canOfferNotifications().then((canAsk) => {
      if (!cancelled) setAskNotifications(canAsk);
    });
    void appTrackingStatus().then((status) => {
      if (!cancelled && status === 'notDetermined') setAskTracking(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useLayoutEffect(() => {
    if (draftRead.current) return;
    draftRead.current = true;
    const emailUid = takeNewEmailUser();
    const draft = takeOnboardingDraft();
    if (Object.keys(draft).length) {
      setSelections(draft);
      if (draft.frogName?.[0] && draft.starterPlanChoice?.length) {
        setGiftOpened(true);
        setStep('plan');
        if (emailUid && emailUid === auth.currentUser?.uid && draft.humanName?.[0] && draft.firstCatch?.[0] === 'done') {
          arrivalCheckedRef.current = true;
          setArrivedWithAccount(true);
          setSaving(true);
          setResumeUid(emailUid);
        }
      }
    }
  }, []);

  useEffect(() => {
    if (!planResult && Object.keys(selections).length) saveOnboardingDraft(selections);
  }, [selections, planResult]);

  // Arriving on /onboarding with an account that already finished the flow must
  // bounce home — replaying the draft would overwrite its real name and frog
  // name. Only the arrival state is checked: a sign-in that happens later in the
  // flow is owned by CreateAccountStep, which shows its own "welcome back" step.
  useEffect(() => {
    if (authLoading || arrivalCheckedRef.current) return;
    arrivalCheckedRef.current = true;
    if (!authUser) return;
    if (!authUser.isAnonymous) setArrivedWithAccount(true);
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/user');
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (data?.onboardingCompleted !== true) {
          const savedFrogName =
            typeof data?.frogName === 'string' ? data.frogName.trim() : '';
          if (savedFrogName && savedFrogName !== 'Cookie') {
            setSelections((prev) =>
              prev.frogName?.[0] ? prev : { ...prev, frogName: [savedFrogName] },
            );
          }
          return;
        }
        clearOnboardingDraft();
        resetBootstrapCache();
        await mutate('/api/user', data, { revalidate: false });
        router.replace('/');
      } catch {
        // offline or transient — the save-time guard still protects the account
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authLoading, authUser, router]);

  const stepIds = useMemo(
    () =>
      STEP_IDS.filter((id) => {
        // Hide the "create account" step only once a real (non-anonymous)
        // account exists — e.g. a magic-link returnee. With no account yet
        // (deferred creation) or an anonymous one, keep offering it.
        if (id === 'createAccount' && arrivedWithAccount) return false;
        if (id === 'notifications' && !askNotifications) return false;
        if (id === 'tracking' && !askTracking) return false;
        return true;
      }),
    [arrivedWithAccount, askTracking, askNotifications],
  );

  const profile = useProfileQuestions(selections, currentId !== 'name');
  const step = stepIds.indexOf(currentId);
  const totalUnits = stepIds.length + 1;
  // Follow-ups share the focus-area segment so choosing more never moves progress backwards.
  const doneUnits = step + (currentId === 'focusAreas' ? subStep / profile.questions.length : 0);

  useEffect(() => {
    const emote = celebrating ? 'tada' : STEP_ENTRY_EMOTES[currentId];
    if (!emote || paywallOpen) return;
    const t = window.setTimeout(() => frogRef.current?.fireEmote(emote), 320);
    return () => window.clearTimeout(t);
  }, [currentId, celebrating, paywallOpen]);

  useLayoutEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    mainRef.current?.querySelector<HTMLElement>('h1[tabindex]')?.focus({ preventScroll: true });
  }, [currentId, subStep, celebrating, paywallOpen, saving, saveError]);

  const tailoring = currentId === 'focusAreas' && profile.questions[subStep]?.id === 'preferences';
  useEffect(() => {
    if (currentId === 'name') preloadFocusAreas();
    const barrier = currentId === 'focusAreas' && subStep > 0;
    const screen = celebrating ? 'ready' : paywallOpen ? 'plus' : tailoring ? 'preferences' : barrier ? `focusAreas/barrier-${subStep}` : currentId;
    trackAnalyticsEvent('onboarding_step_viewed', {
      step: screen,
      step_index: celebrating ? 9 : paywallOpen ? 8 : STEP_ANALYTICS_INDEX[currentId] + subStep / 100,
    });
  }, [currentId, subStep, celebrating, paywallOpen, tailoring]);

  const starterPlanKey = starterPlanUrl(selections);
  useEffect(() => {
    if (currentId !== 'focusAreas' || subStep !== profile.questions.length - 1) return;
    const timer = window.setTimeout(() => preloadStarterPlan(starterPlanKey), 350);
    return () => window.clearTimeout(timer);
  }, [currentId, starterPlanKey, subStep, profile.questions.length]);

  const goToStep = (next: StepId, dir: number) => {
    setDirection(dir);
    setSubStep(next === 'focusAreas' && dir < 0 ? profile.questions.length - 1 : 0);
    setStep(next);
  };

  const handleSubStepChange = (index: number) => {
    setDirection(index >= subStep ? 1 : -1);
    setSubStep(index);
  };

  const onSelect = (stepId: string, optionId: string, multiSelect = false) => {
    const answering =
      optionId !== '__clear__' &&
      !FREE_TEXT_ANSWERS.has(stepId) &&
      !(selections[stepId] ?? []).includes(optionId);
    if (answering) frogRef.current?.fireEmote(pickEmote('pick'), { soft: multiSelect });
    setSelections((prev) => {
      const existing = prev[stepId] ?? [];
      if (currentId === 'focusAreas') {
        // Changing a preference invalidates the old plan and any removed area's answers.
        prev = { ...prev };
        delete prev.starterPlan;
        delete prev.starterPlanChoice;
        delete prev.starterGoalPreview;
        delete prev.starterGoalEdits;
        if (stepId === 'focusAreas' && existing.includes(optionId)) {
          delete prev[BARRIER_QUESTION_PREFIX + optionId];
        }
      }
      if (optionId === '__clear__') {
        if (!(stepId in prev)) return prev;
        const rest = { ...prev };
        delete rest[stepId];
        return rest;
      }
      if (multiSelect) {
        return {
          ...prev,
          [stepId]: existing.includes(optionId)
            ? existing.filter((x) => x !== optionId)
            : [...existing, optionId],
        };
      }
      return { ...prev, [stepId]: [optionId] };
    });
  };

  const moveForward = () => {
    const next = stepIds[step + 1];
    if (next) goToStep(next, 1);
    else setPaywallOpen(true);
  };

  const saveOnboarding = async (syncedUid?: string) => {
    if (saveLock.current || authLoading) return;
    saveLock.current = true;
    setSavePhase('account');
    setSaving(true);
    setSaveError(false);
    keepOnboardingDraftForReturn();
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const { areas, barriers, profile: answers } = starterPlanParams(selections);
    try {
      // Guest accounts are only created once the user confirms their plan.
      if (syncedUid && syncedUid !== auth.currentUser?.uid) throw new Error('Account changed');
      const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
      // Google, Apple and the email callback have just synced this same account.
      if (!syncedUid) {
        await establishSessionCookie(user);
        const account = await post<{ alreadyOnboarded?: boolean }>('/api/user', { timezone });
        if (account.alreadyOnboarded) {
          clearOnboardingDraft();
          resetBootstrapCache();
          window.location.replace('/');
          return;
        }
      }

      setSavePhase('plan');
      // A failed profile save must not reapply a successful plan on retry.
      const result = planResult ?? await post<PlanResult>('/api/onboarding/starter-plan', {
        itemIds: selections.starterPlan ?? [],
        edits: readStarterEdits(selections),
        selectedCategoryIds: areas,
        barriers,
        profile: answers,
        timezone,
      });
      setPlanResult(result);
      setSavePhase('pond');
      if (areas.length) {
        await post('/api/quests/onboarding', {
          selectedCategoryIds: areas,
          categoryTagMap: result.categoryTagMap ?? [],
          createSuggestions: false,
          timezone,
        });
      }

      // The preview and any user-written task text belong to the plan only.
      const responses = { ...selections };
      delete responses.starterGoalPreview;
      delete responses.starterGoalEdits;
      const saved = await post<{ ok: boolean; alreadyOnboarded?: boolean }>('/api/onboarding', {
        frogName: selections.frogName?.[0]?.trim() || 'Cookie',
        humanName: selections.humanName?.[0]?.trim() || null,
        ageRange: selections.age?.[0] ?? null,
        aboutGender: selections.aboutGender?.[0] ?? null,
        usedBefore: selections.usedBefore?.[0] ?? null,
        onboardingResponses: responses,
        starterSkin: starterSkin.key,
        frogTrait: selections.frogTrait?.[0] ?? null,
        skippedFocusAreas: !areas.length,
      });
      if (!saved.ok) throw new Error('Could not save frog');
      clearOnboardingDraft();
      resetBootstrapCache();
      if (saved.alreadyOnboarded) {
        window.location.replace('/');
        return;
      }
      if (starterSkinIndex) {
        primeWardrobeIndicesCache({ skin: starterSkinIndex, hat: 0, body: 0, hand_item: 0 });
      }
      await mutate('/api/user', undefined, { revalidate: false });
      await mutate(
        (key) => typeof key === 'string' && key.startsWith('/api/quests'),
        undefined,
        { revalidate: false },
      );
      moveForward();
    } catch {
      setSaveError(true);
      saveLock.current = false;
    } finally {
      setSaving(false);
    }
  };

  const finishEmailSignup = useEffectEvent((uid: string) => {
    setResumeUid(null);
    void saveOnboarding(uid);
  });

  useEffect(() => {
    if (!resumeUid || authLoading) return;
    // Wait for Firebase to settle the email-link session before using the
    // restored answers. A callback after leaving this screen must do nothing.
    let cancelled = false;
    void auth.authStateReady().then(() => {
      if (!cancelled) finishEmailSignup(resumeUid);
    });
    return () => { cancelled = true; };
  }, [resumeUid, authLoading]);

  const handleNext = () => {
    if (currentId === 'createAccount' || (currentId === 'plan' && arrivedWithAccount)) {
      void saveOnboarding();
    } else {
      moveForward();
    }
  };

  const prewarmHome = () => {
    preload(currentTasksKey(), loadJson).catch(() => {});
    preload('/api/tasks?view=board&day=-1', loadJson).catch(() => {});
    preloadBackgrounds();
  };

  const finishOnboarding = () => {
    setPaywallOpen(false);
    setCelebrating(true);
    prewarmHome();
    const uid = auth.currentUser?.uid;
    if (uid) firstStreak.current ??= prepareFirstStreak(uid);
  };

  const goHome = () => {
    setLeaving(true);
    router.replace('/');
  };

  const showFirstStreak = async () => {
    if (openingStreak) return;
    setOpeningStreak(true);
    const stamp = await firstStreak.current;
    if (stamp) setDayOne(stamp);
    else goHome();
  };

  const finishFirstStreak = () => {
    setDayOne(null);
    setLeaving(true);
    const uid = auth.currentUser?.uid ?? '';
    const { pinState } = useWidgetPinStore.getState();
    if (!shouldAskAfterPledge({ pinState, uid })) {
      router.replace('/');
      return;
    }
    recordPledgeAsk(uid);
    setWidgetOpen(true);
  };

  const handleBack = async () => {
    if (currentId === 'focusAreas' && subStep > 0) {
      setDirection(-1);
      setSubStep((s) => s - 1);
      return;
    }
    if (step === 0) {
      const current = auth?.currentUser;
      if (current && !current.isAnonymous) return;
      clearOnboardingDraft();
      router.replace('/welcome');
      return;
    }
    goToStep(stepIds[step - 1], -1);
  };

  const stepProps: OnboardingStepProps = {
    selections,
    onSelect,
    onNext: handleNext,
    onBack: handleBack,
    saving: saving || authLoading,
    direction,
  };

  const split = paywallOpen || celebrating || currentId !== 'name' || giftOpened;
  const canGoBack = !catching && !saving && !saveError && !planResult && !accountBusy;
  const nameLift = currentId === 'name' && !celebrating ? (frogPose?.lift ?? 0) : 0;
  const backdropLift: CSSProperties = {
    right: split ? undefined : 0,
    transform: nameLift ? `translate3d(0, ${-nameLift}px, 0)` : undefined,
    transition: `${KEYBOARD_EASE}, ${SCENE_GLIDE_TRANSITION}`,
  };

  return (
    <main
      ref={mainRef}
      inert={!!dayOne || leaving}
      className={cn(pond.pond, 'no-scrollbar fixed inset-0 isolate flex flex-col items-center overflow-y-auto overflow-x-hidden overscroll-none px-5 lg:px-0')}
    >
      {!paywallOpen && !dayOne && (
        <>
          <FirstPond scene="onboarding" style={backdropLift} progress={celebrating ? 1 : doneUnits / totalUnits} />
          {currentId !== 'name' && !leaving && <OnboardingProgressDock
            label={celebrating ? 'All set' : STEP_LABELS[currentId]}
            done={celebrating ? totalUnits : doneUnits}
            total={totalUnits}
            className="z-[5]"
          />}
        </>
      )}
      <div
        className={cn(
          'relative z-10 flex w-full max-w-none flex-col md:max-w-lg lg:max-w-xl',
          split && ONBOARDING_SPLIT_CONTAINER_CLASS,
          (dayOne || leaving) && 'invisible',
        )}
        style={{ minHeight: '100%' }}
      >
        <OnboardingFrogStage
          indices={stageIndices}
          frogRef={frogRef}
          boxRef={frogBoxRef}
          catching={catching}
          steady={currentId === 'humanName' || currentId === 'aboutIntro'}
          hidden={paywallOpen || (!celebrating && currentId === 'name' && !frogPose)}
          pose={currentId === 'name' && !celebrating ? frogPose : null}
          emote={currentId === 'focusAreas' && !celebrating && !paywallOpen ? 'question' : null}
          positionClassName={split ? undefined : ONBOARDING_FROG_WIDE_POSITION_CLASS}
        />
        {!celebrating && !paywallOpen && canGoBack && currentId !== 'name' && (
          <OnboardingTopBar
            onBack={handleBack}
            className={split ? ONBOARDING_SPLIT_BAR_CLASS : undefined}
          />
        )}
        {saving || saveError ? (
          <SavingStep
            phase={savePhase}
            error={saveError}
            humanName={selections.humanName?.[0]?.trim()}
            frogName={selections.frogName?.[0]?.trim() || 'Cookie'}
            goalCount={selections.starterPlan?.length ?? 0}
            onRetry={() => void saveOnboarding()}
          />
        ) : celebrating ? (
          <CelebrationStep
            humanName={selections.humanName?.[0]?.trim() || null}
            frogName={selections.frogName?.[0]?.trim() || 'Cookie'}
            habitCount={planResult?.created ?? 0}
            firstGoal={planResult?.firstGoal}
            incomplete={!planResult?.alreadyApplied && (planResult?.created ?? 0) < (selections.starterPlan?.length ?? 0)}
            loading={openingStreak}
            onDone={() => void showFirstStreak()}
          />
        ) : paywallOpen ? (
          <PlusStep
            frogName={selections.frogName?.[0]?.trim() || 'Cookie'}
            indices={stageIndices}
            onDone={finishOnboarding}
          />
        ) : (
          <>
            {currentId === 'name' && (
              <AdoptFrogStep
                {...stepProps}
                canGoBack={!hasAccount}
                giftOpened={giftOpened}
                onGiftOpened={() => setGiftOpened(true)}
                onFrogPose={setFrogPose}
                progressTotal={totalUnits}
              />
            )}
            {currentId === 'trait' && (
              <TraitStep {...stepProps} />
            )}
            {currentId === 'humanName' && <HumanNameStep {...stepProps} />}
            {currentId === 'createAccount' && (
              <CreateAccountStep {...stepProps} onBusyChange={setAccountBusy} onAccountReady={saveOnboarding} />
            )}
            {currentId === 'plan' && <StarterPlanStep {...stepProps} />}
            {currentId === 'notifications' && <NotificationStep {...stepProps} />}
            {currentId === 'tracking' && <TrackingStep {...stepProps} />}
            {currentId === 'aboutIntro' && (
              <AboutIntroStep {...stepProps} frogRef={frogRef} frogBoxRef={frogBoxRef} onCatching={setCatching} />
            )}
            {currentId === 'focusAreas' && (
              <ProfileQuestionsStep
                {...profile}
                {...stepProps}
                subStep={subStep}
                onSubStepChange={handleSubStepChange}
              />
            )}
          </>
        )}
      </div>
      {dayOne && (
        <StreakSheet
          open
          celebration={dayOne}
          frogIndices={stageIndices ?? { skin: starterSkinIndex }}
          onOpenChange={(open) => {
            if (!open) finishFirstStreak();
          }}
        />
      )}
      <WidgetPromptSheet
        open={widgetOpen}
        onOpenChange={(open) => {
          if (open) return;
          setWidgetOpen(false);
          router.replace('/');
        }}
        moment="promise"
        promiseDays={streakCache?.view?.goal?.days ?? null}
        frogIndices={stageIndices ?? { skin: starterSkinIndex }}
        tasks={todayTasks?.tasks ?? []}
      />
    </main>
  );
}
