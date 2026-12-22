'use client';

import React, { useEffect, useRef, useState } from 'react';
import useSWR, { mutate as mutateGlobal } from 'swr';
import { Bell, Check, Loader2, LockKeyhole, Send, Share2 } from 'lucide-react';
import { BuddySheet, GoalSummary } from './buddy/BuddySheet';
import { Goals, GoalsLoading, Partners, WelcomeGift, type ExistingGoal, type ShareableResponse } from './buddy/BuddyChoices';
import { checkNotifGranted, requestNotif } from './BuddyUpFlow';
import type { BuddyGiftOption } from './buddy/BuddyGoalSheet';
import QuickAddSheet from './QuickAddSheet';
import { PRIMARY_BUTTON } from './quick-add/kit';
import type { QuickAddSubmit } from './quick-add/types';
import { useBuddyBonusFlies } from '@/hooks/useBuddyState';
import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { buddyScheduleSummary, isOneTimeParams, isShareableParams } from '@/lib/buddy/bond';
import type { BuddyCreateParams } from '@/lib/models/TaskBond';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { hapticSelect, hapticSuccess } from '@/lib/haptics';
import { playSuccess } from '@/lib/catchSounds';
import type { FriendSummary, FrogIndices } from '@/lib/friends/indices';
import { shareLink, type ShareResult } from '@/lib/share';

type Goal = ExistingGoal | {
  kind: 'quick';
  text: string;
  task: QuickAddSubmit;
  params: BuddyCreateParams;
  schedule: string;
};
type Props = {
  open: boolean;
  onClose: () => void;
  friends?: FriendSummary[];
  indices?: Partial<FrogIndices>;
  source: string;
  presetFriend?: FriendSummary | null;
  presetGoal?: ExistingGoal;
  linkOnly?: boolean;
};

const fetcher = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load data');
  return response.json();
};
const options = { revalidateOnFocus: false };
const firstName = (friend: FriendSummary) => (friend.name || friend.frogName || 'your friend').trim().split(/\s+/)[0];

const shareMessages: Record<ShareResult, [string, string]> = {
  shared: ['Link shared!', 'You’ll see your buddy here when they join.'],
  copied: ['Link copied', 'Paste the link into a message to invite your friend.'],
  dismissed: ['Your link is ready', 'Sharing was canceled. You can still send this link.'],
  failed: ['Couldn’t share the link', 'Copy the link below or try sharing again.'],
};

export function BuddyStartFlow({ open, onClose: dismiss, friends: supplied, source, indices, presetGoal, presetFriend, linkOnly }: Props) {
  const [selection, setGoal] = useState<Goal>();
  const goal = presetGoal ?? selection;
  // undefined awaits a choice, null is an explicit invitation by link.
  const [choice, setChoice] = useState<FriendSummary | null | undefined>(undefined);
  const [giftId, setGiftId] = useState<string>();
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [link, setLink] = useState<{ url: string; result: ShareResult }>();
  const [askNotif, setAskNotif] = useState(false);
  const opened = useRef(false);
  const bonus = useBuddyBonusFlies(open);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const tasks = useSWR<ShareableResponse>(
    open && !presetGoal ? '/api/buddy/shareable?timezone=' + encodeURIComponent(timezone) : null, fetcher, options,
  );
  const contacts = useSWR<{ friends: FriendSummary[] }>(
    open && !supplied && !presetFriend && !linkOnly ? '/api/friends' : null, fetcher, options,
  );
  const friends = supplied ?? contacts.data?.friends;
  const target = presetFriend ?? (choice !== undefined ? choice : linkOnly || friends?.length === 0 ? null : undefined);
  const byLink = target === null;
  const config = useSWR<{ giftOptions: BuddyGiftOption[] }>(
    open && byLink ? '/api/invite/config' : null, fetcher, options,
  );
  const gifts = config.data?.giftOptions ?? [];
  const gift = gifts.find(g => g.id === giftId) ?? gifts[0];
  const step = sent ? 'sent' : link ? 'link' : !goal ? 'goal' : target === undefined ? 'friend' : 'review';

  const onClose = () => {
    if (busy) return;
    dismiss();
    setGoal(undefined);
    setChoice(undefined);
    setGiftId(undefined);
    setError('');
    setSent(false);
    setLink(undefined);
    setCreating(false);
    setAskNotif(false);
  };

  useEffect(() => {
    if (!open) {
      opened.current = false;
      return;
    }
    if (opened.current || (!friends && !linkOnly && !presetFriend && !contacts.error)) return;
    opened.current = true;
    trackAnalyticsEvent('buddy_flow_opened', { source, friend_count: friends?.length });
  }, [open, source, friends, linkOnly, presetFriend, contacts.error]);

  const chooseFriend = (friend: FriendSummary | null) => {
    hapticSelect();
    setChoice(friend);
    trackAnalyticsEvent('buddy_friend_picked', { source, method: friend ? 'existing_friend' : 'invite_link' });
  };

  const chooseGoal = (next: Goal) => {
    hapticSelect();
    setError('');
    setGoal(next);
    trackAnalyticsEvent('buddy_goal_composed', { source, kind: next.kind });
  };

  const draft = (task: QuickAddSubmit) => {
    const params: BuddyCreateParams = {
      text: task.text, repeat: task.repeat === 'custom' ? 'this-week' : task.repeat,
      days: task.days.filter(day => day !== -1), dates: task.dates,
      repeatRule: task.repeatRule ?? undefined, repeatEndDate: task.repeatEndDate ?? undefined,
    };
    if (!isShareableParams(params) || (isOneTimeParams(params) && task.dates?.length !== 1)) {
      setError('Choose one day or a repeating schedule to share.');
      return;
    }
    chooseGoal({ kind: 'quick', task, text: task.text, params, schedule: buddyScheduleSummary(params) });
  };

  const back = () => {
    setError('');
    if (choice !== undefined) setChoice(undefined);
    else setGoal(undefined);
  };

  const send = async () => {
    if (!goal || target === undefined || busy || sent || (byLink && !gift && !link)) return;
    const method = target ? 'existing_friend' : 'invite_link';
    setBusy(true);
    setError('');
    try {
      let url = link?.url;
      if (!url) {
        const body = target
          ? {
              ...(goal.kind === 'quick' ? { ...goal.task, ...goal.params } : { fromTaskId: goal.id }),
              friendId: target.userId,
              timezone,
            }
          : {
              giftOptionId: gift.id,
              ...(goal.kind === 'quick'
                ? { buddyTask: goal.params, sectionId: goal.task.sectionId }
                : { buddyTaskFromId: goal.id }),
            };
        trackAnalyticsEvent('buddy_invite_attempted', { source, method, kind: goal.kind });
        const res = await fetch(target ? '/api/buddy/invite' : '/api/invite/create', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok || !data.ok || (!target && !data.code)) {
          trackAnalyticsEvent('buddy_invite_failed', { source, method, kind: goal.kind, status: res.status });
          setError(res.status === 409 ? 'This goal is already shared. Choose another goal.' :
            res.status === 404 ? 'This goal is no longer available. Choose another goal.' :
            'Couldn’t create your invite. Please try again.');
          return;
        }
        if (target) {
          setSent(true);
          hapticSuccess();
          playSuccess();
          mutateFriendsCaches();
          void mutateGlobal(key => typeof key === 'string' && key.startsWith('/api/tasks'));
          void checkNotifGranted().then(granted => setAskNotif(!granted));
          return;
        }
        url = window.location.origin + '/?ref=' + encodeURIComponent(data.code);
      }
      const result = await shareLink({
        title: 'Join me on Frogress', text: 'Want to do “' + goal.text + '” together? We can check in with each other on Frogress.',
        url, dialogTitle: 'Invite a goal buddy',
      });
      setLink({ url, result });
      if (result === 'shared' || result === 'copied') {
        hapticSuccess();
        trackAnalyticsEvent('referral_invite_shared', { source, method: result === 'shared' ? 'native_share' : 'copy_link', share_surface: 'buddy_invite' });
      } else {
        trackAnalyticsEvent('buddy_share_interrupted', { source, status: result });
      }
    } catch {
      trackAnalyticsEvent('buddy_invite_failed', { source, method, kind: goal.kind, status: 'network' });
      setError('Couldn’t connect. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const name = target && firstName(target);
  const canGoBack = !sent && !link && (choice !== undefined || (!!goal && !presetGoal));
  const heading = link ? shareMessages[link.result][0]
    : sent ? 'Invite sent to ' + name + '!'
    : !goal ? presetFriend ? 'Team up with ' + name : 'Better together'
    : target === undefined ? 'Who’s joining you?'
    : target ? 'Invite ' + name + '?' : 'Invite a goal buddy';
  const subtitle = link ? shareMessages[link.result][1]
    : sent ? 'You can keep going while you wait for ' + name + ' to join.'
    : !goal ? 'Pick a habit to build with ' + (name || 'a friend') + '.'
    : target === undefined ? null
    : 'You’ll each check in on your own and see when the other finishes.';
  const retry = (message: string, reload: () => void) => (
    <div className="py-3 text-center text-sm" role="alert">
      {message} <button type="button" className="min-h-11 font-bold text-primary underline" onClick={reload}>Try again</button>
    </div>
  );
  const spinner = <Loader2 className="mx-auto my-4 animate-spin text-primary" aria-label="Loading" />;
  const review = step === 'review';
  const shared = link && (link.result === 'shared' || link.result === 'copied');
  const footer = (review || sent || link || error) && (
    <>
      {error && <p role="alert" className="mb-2 text-center text-sm font-semibold text-rose-700 dark:text-rose-300">{error}</p>}
      {sent || shared ? (
        <>
          <button type="button" className={PRIMARY_BUTTON} disabled={busy} onClick={onClose}><Check size={19} /> Done</button>
          {sent && askNotif && (
            <button type="button" className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 text-sm font-semibold text-primary"
              onClick={async () => { await requestNotif(); onClose(); }}><Bell size={16} /> Tell me when they accept</button>
          )}
          {shared && <button type="button" disabled={busy} onClick={send} className="mt-3 min-h-11 w-full text-sm font-semibold text-primary">Share again</button>}
        </>
      ) : (review || link) && (
        <button type="button" disabled={busy || (byLink && !gift && !link)} onClick={send} className={PRIMARY_BUTTON}>
          {busy ? <Loader2 className="shrink-0 animate-spin" size={19} /> : target ? <Send size={18} className="shrink-0" /> : <Share2 size={19} />}
          <span className="truncate">{target ? 'Invite ' + name : link ? 'Share again' : 'Share invite link'}</span>
        </button>
      )}
    </>
  );

  return (
    <>
      <BuddySheet
        open={open} step={step} title={heading} subtitle={subtitle} onClose={onClose} busy={busy} covered={creating}
        indices={indices} partner={target?.indices} onBack={canGoBack ? back : undefined}
        zIndex={presetGoal ? 1500 : 1350} footer={footer}
      >
        {!goal ? (
          tasks.data ? <Goals data={tasks.data} onSelect={chooseGoal} onNew={() => setCreating(true)} /> :
            tasks.error ? retry('Couldn’t load your goals.', () => void tasks.mutate()) : <GoalsLoading />
        ) : (
          <>
            <GoalSummary text={goal.text} schedule={goal.schedule} />
            {step === 'friend' && (friends ? <Partners friends={friends} onSelect={chooseFriend} /> :
              contacts.error ? retry('Couldn’t load friends.', () => void contacts.mutate()) : spinner)}
            {review && byLink && (gift ?
              <WelcomeGift gifts={gifts} selected={gift} onChange={setGiftId} /> :
              config.data || config.error ? retry('Couldn’t load gifts.', () => void config.mutate()) : spinner)}
            {review && (
              <div className="mt-3 space-y-2 text-center">
                <p className="text-[13px] font-semibold text-[#406836] dark:text-emerald-200">
                  Finish together for +{bonus} bonus {bonus === 1 ? 'fly' : 'flies'} each.
                </p>
                <p className="mx-auto max-w-[20rem] text-balance text-[12px] font-medium leading-relaxed text-foreground/65">
                  <LockKeyhole size={12} aria-hidden className="mr-1 inline -translate-y-px" />
                  Notes, tags and reminders stay private.{target ? ' Your invite expires in 24 hours.' : ' Only share this link with your buddy.'}
                </p>
              </div>
            )}
            {link && !shared && <p className="mt-3 select-all break-all rounded-xl bg-muted px-3 py-2 text-center text-sm">{link.url}</p>}
          </>
        )}
      </BuddySheet>
      {open && !presetGoal && (
        <QuickAddSheet open={creating} onOpenChange={setCreating} defaultRepeat="weekly" defaultRepeatDaily submitLabel="Choose goal" deferredSubmit onSubmit={draft} />
      )}
    </>
  );
}
