'use client';

import React, { useEffect, useRef, useState } from 'react';
import useSWR, { mutate as mutateGlobal } from 'swr';
import { Bell, Check, Loader2, LockKeyhole, Send, Share2 } from 'lucide-react';
import { GoalStage } from './buddy/GoalStage';
import { Goals, GoalsLoading, Partners, WelcomeGifts, type ExistingGoal, type ShareableResponse } from './buddy/BuddyChoices';
import { checkNotifGranted, requestNotif } from './BuddyUpFlow';
import QuickAddSheet from './QuickAddSheet';
import { PRIMARY_BUTTON } from './quick-add/kit';
import { PLAIN_FROG, wear, type GiftOption } from './invite/inviteTypes';
import { STAGE_PRIMARY, STAGE_SECONDARY, StageShell } from './invite/StageShell';
import type { QuickAddSubmit } from './quick-add/types';
import { useBuddyBonusFlies } from '@/hooks/useBuddyState';
import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { buddyScheduleSummary, isOneTimeParams, isShareableParams } from '@/lib/buddy/bond';
import type { BuddyCreateParams } from '@/lib/models/TaskBond';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { hapticSelect } from '@/lib/haptics';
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
  const [goalFrom, setGoalFrom] = useState<DOMRect>();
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
  const config = useSWR<{ giftOptions: GiftOption[] }>(
    open && byLink ? '/api/invite/config' : null, fetcher, options,
  );
  const gifts = config.data?.giftOptions ?? [];
  const gift = gifts.find(g => g.id === giftId) ?? gifts[0];
  const shared = link && (link.result === 'shared' || link.result === 'copied');
  const step = sent || shared ? 'sent' : link ? 'link' : !goal ? 'goal' : target === undefined ? 'friend' : 'review';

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

  const chooseGoal = (next: Goal, from?: DOMRect) => {
    hapticSelect();
    setError('');
    setGoalFrom(from);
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
      setLink(previous => previous && previous.result !== 'dismissed' && previous.result !== 'failed' ? previous : { url, result });
      if (result === 'shared' || result === 'copied') {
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
    : target ? 'Invite ' + name + '?' : 'Invite someone new';
  const subtitle = link ? shareMessages[link.result][1]
    : sent ? 'You can keep going while you wait for ' + name + ' to join.'
    : !goal ? (tasks.data && !tasks.data.habits.length ? 'Start' : 'Pick') + ' a habit to build with ' + (name || 'a friend') + '.'
    : target === undefined ? null
    : 'Finish it together and you each get ' + bonus + (bonus === 1 ? ' fly.' : ' flies.');
  const retry = (message: string, reload: () => void) => (
    <div className="py-3 text-center text-sm" role="alert">
      {message} <button type="button" className="min-h-11 font-bold text-primary underline" onClick={reload}>Try again</button>
    </div>
  );
  const spinner = <Loader2 className="mx-auto my-10 size-7 animate-spin text-muted-foreground" aria-label="Loading" />;
  const privacy = (className: string) => (
    <p className={className}>
      <LockKeyhole size={13} aria-hidden className="mr-1 inline -translate-y-px" />
      Notes, tags and reminders stay private.{target ? ' Your invite expires in 24 hours.' : ' Only share this link with your buddy.'}
    </p>
  );
  const problem = error && <p role="alert" className="rounded-2xl bg-white px-3 py-2 text-center text-[14px] font-bold text-[#b3261e]">{error}</p>;
  const sendLabel = (
    <>
      {busy ? <Loader2 className="size-5 shrink-0 animate-spin" /> : target ? <Send className="size-5 shrink-0" strokeWidth={2.8} /> : <Share2 className="size-5 shrink-0" strokeWidth={2.8} />}
      <span className="truncate">{target ? 'Invite ' + name : link ? 'Share again' : 'Share invite link'}</span>
    </>
  );

  const panel = step === 'goal' ? (
    <>
      {error && <p role="alert" className="mb-3 text-center text-[14px] font-bold text-destructive">{error}</p>}
      {tasks.data ? <Goals data={tasks.data} onSelect={chooseGoal} onNew={() => setCreating(true)} /> :
        tasks.error ? retry('Couldn’t load your goals.', () => void tasks.mutate()) : <GoalsLoading />}
    </>
  ) : step === 'friend' ? (
    friends ? <Partners friends={friends} onSelect={chooseFriend} /> :
      contacts.error ? retry('Couldn’t load friends.', () => void contacts.mutate()) : spinner
  ) : step === 'review' && byLink ? (
    gift ? (
      <div className="flex flex-col gap-3">
        <WelcomeGifts gifts={gifts} selected={gift} onChange={id => { hapticSelect(); setGiftId(id); }} />
        {error && <p role="alert" className="text-center text-[14px] font-bold text-destructive">{error}</p>}
        <button type="button" disabled={busy} onClick={send} className={PRIMARY_BUTTON + ' h-14 text-[17px] short:h-12'}>{sendLabel}</button>
        {privacy('text-balance text-center text-[12.5px] font-semibold leading-snug text-foreground/65')}
      </div>
    ) : config.data || config.error ? retry('Couldn’t load gifts.', () => void config.mutate()) : spinner
  ) : null;

  const actions = step === 'sent' ? (
    <>
      <button type="button" className={STAGE_PRIMARY} disabled={busy} onClick={onClose}><Check className="size-5" strokeWidth={3} /> Done</button>
      {sent && askNotif && (
        <button type="button" className={STAGE_SECONDARY + ' gap-2'} onClick={async () => { await requestNotif(); onClose(); }}>
          <Bell size={17} strokeWidth={2.6} /> Tell me when they accept
        </button>
      )}
      {shared && <button type="button" disabled={busy} onClick={send} className={STAGE_SECONDARY}>Share again</button>}
    </>
  ) : (
    <>
      {problem}
      {link && <p className="select-all break-all rounded-2xl bg-white px-3 py-2 text-center text-[14px] font-semibold text-[#1d3a17]">{link.url}</p>}
      {!link && privacy('text-balance pb-1 text-center text-[13px] font-bold leading-snug text-white/90 [text-shadow:0_1px_6px_rgba(3,28,26,.6)]')}
      <button type="button" disabled={busy} onClick={send} className={STAGE_PRIMARY}>{sendLabel}</button>
    </>
  );

  return (
    <>
      <StageShell open={open} label={heading} onClose={onClose} busy={busy} covered={creating} zIndex={presetGoal ? 1500 : 1350}>
        <GoalStage
          step={step} title={heading} subtitle={subtitle} goal={goal} goalFrom={goalFrom} indices={indices}
          partner={target ? { key: target.userId, indices: target.indices } : byLink && goal ? { key: 'link', indices: wear(PLAIN_FROG, gift?.item) } : undefined}
          mail={!!goal && target !== undefined} sent={step === 'sent'} panel={panel} actions={actions}
          busy={busy} covered={creating} onBack={canGoBack ? back : undefined} onClose={onClose}
        />
      </StageShell>
      {open && !presetGoal && (
        <QuickAddSheet open={creating} onOpenChange={setCreating} defaultRepeat="weekly" defaultRepeatDaily submitLabel="Choose goal" deferredSubmit onSubmit={draft} />
      )}
    </>
  );
}
