'use client';

import React from 'react';
import { SWRConfig } from 'swr';
import { PondSheet, type PondView } from '@/components/ui/friends/PondSheet';
import { POND_OVERLAY_BOTTOM } from '@/components/ui/friends/PondStage';
import { PondScene, PondHeader, PondBanner, PondFriendActions } from '@/components/ui/friends/PondHero';
import { MemoryAlbum } from '@/components/ui/memories/MemoryAlbum';
import { MemoryMoment } from '@/components/ui/memories/MemoryMoment';
import { BadgePicker, type BadgeRow } from '@/components/ui/badges/BadgePicker';
import { TogetherSection } from '@/components/ui/friends/PondSocial';
import { FriendsPageSkeleton } from '@/components/ui/Skeleton';
import { BuddyPickerSheet, FocusRoomSheet } from '@/components/ui/friends/PondSheets';
import { FriendDetailModal } from '@/components/ui/FriendDetailModal';
import { WelcomeInvite, type JoinIssue, type WelcomeGift } from '@/components/ui/invite/WelcomeInvite';
import { InviteFriendsModal } from '@/components/ui/InviteFriendsModal';
import { BuddyStartFlow } from '@/components/ui/BuddyStartFlow';
import { CATALOG } from '@/lib/skins/catalog';
import { STICKERS, dailyStickers } from '@/lib/friends/gifts';
import { PondSticker } from '@/components/ui/friends/PondSticker';
import { OpenGift } from '@/components/ui/friends/GiftInbox';
import { shownBadge } from '@/lib/friends/badge';
import type { FriendSummary } from '@/lib/friends/indices';
import { friendStoryKey } from '@/components/ui/friends/FriendStory';
import type { FriendStory } from '@/lib/friends/story';
import { KEEPSAKES, partyKeepsake, type Keepsake, type PondData } from '@/lib/friends/social';

const indices = { skin: 0, hat: 6, body: 1, hand_item: 0 };
const FRIENDS: FriendSummary[] = [
  { userId: 'maya', name: 'Maya', frogName: 'Pebble', indices: { skin: 1, hat: 3, body: 3, hand_item: 0 }, fliesToday: 12, tasksToday: 3, focusing: true, focusEndsAt: new Date(Date.now() + 17.5 * 60_000).toISOString(), badge: { trackId: 'deep-focus', name: 'Deep Focus', metric: 'focus_minutes', level: 21 }, pinnedKeepsakeId: 'quiet-company', streak: 12, premium: true },
  { userId: 'noam', name: 'Noam', frogName: 'Beans', indices: { skin: 2, hat: 4, body: 0, hand_item: 3 }, fliesToday: 8, tasksToday: 2, badge: { trackId: 'collector', name: 'Collector', metric: 'outfits_owned', level: 6 }, pinnedKeepsakeId: 'seven-together', streak: 4 },
  { userId: 'alex', name: 'Alex with a very long display name', frogName: 'Sprout', indices: { skin: 0, hat: 1, body: 0, hand_item: 1 }, fliesToday: 0, tasksToday: 0, badge: { trackId: 'trader', name: 'Trader', metric: 'trades_made', level: 3 } },
  { userId: 'leo', name: 'Leo', frogName: 'Puddle', indices: { skin: 1, hat: 0, body: 1, hand_item: 0 }, fliesToday: 4, tasksToday: 1, badge: { trackId: 'task-master', name: 'Task Master', metric: 'tasks_done', level: 9 }, streak: 1, premium: true },
];
const BADGES: BadgeRow[] = [
  { trackId: 'deep-focus', name: 'Deep Focus', metric: 'focus_minutes', claimedLevel: 4, readyLevels: 0, progress: 102, target: 120, targets: [15, 30, 60, 90, 120], repeatEvery: 300 },
  { trackId: 'task-master', name: 'Task Master', metric: 'tasks_done', claimedLevel: 28, readyLevels: 0, progress: 540, target: 550, targets: [3, 5, 10, 15, 20, 25, 35, 45, 60, 75, 100], repeatEvery: 25 },
  { trackId: 'collector', name: 'Collector', metric: 'outfits_owned', claimedLevel: 7, readyLevels: 0, progress: 22, target: 25, targets: [1, 3, 5, 8, 12, 16, 20, 25], repeatEvery: 10 },
  { trackId: 'trader', name: 'Trader', metric: 'trades_made', claimedLevel: 0, readyLevels: 0, progress: 0, target: 1, targets: [1, 2, 3, 5], repeatEvery: 5 },
];
const GIFTS = ['skin_blue', 'body_sailor_scarf', 'hat_pirate', 'skin_rainbow'].map(id => { const item = CATALOG.find(item => item.id === id)!; return { id, name: item.name, itemId: id, item }; });
const INVITES = {
  'no invites': { claimedCount: 0, pendingCount: 0, received: [] as number[] },
  'one joined': { claimedCount: 1, pendingCount: 0, received: [1] },
  'joined before prizes': { claimedCount: 3, pendingCount: 0, received: [] },
  'all prizes won': { claimedCount: 3, pendingCount: 0, received: [1, 2, 3] },
};
const PREVIEW_CONFIG = { headline: 'Share Frogress, get rewards!', subheading: 'Invite a friend to gift them an outfit and earn rewards for yourself!', shareTitle: 'Join my pond', shareMessage: 'A welcome gift for you', giftOptions: GIFTS, rewards: ['hat_sailor', 'hat_pirate', 'skin_rainbow'].map((id, index) => { const item = CATALOG.find(item => item.id === id)!; return { tier: index + 1, label: (index + 1) + ['st', 'nd', 'rd'][index] + ' friend', item, itemId: id, rewards: [{ type: 'ITEM', itemId: id }] }; }) };
const previewCache = () => new Map();
const STORY: FriendStory = {
  days: 47, since: '2026-11-05', milestone: { from: 30, target: 50, left: 3 }, goals: 18,
  focus: { minutes: 95, sessions: 3 }, flies: { received: 74, sent: 51 }, gifts: { received: 1, sent: 2 },
  stickers: { received: 4, sent: 3, recent: [{ sticker: 'hug', mine: false, at: 0 }] }, pieces: 12,
  habits: [{ bondId: 'read', text: 'Read 10 pages', schedule: 'Every day', together: 12, streak: 6, mineDone: false, theirsDone: true }],
  moments: [
    { id: 'goal-10', kind: 'goals', date: '2026-12-13', title: '10 goals done together', detail: 'Read 10 pages' },
    { id: 'focus-first', kind: 'focus', date: '2026-12-10', title: 'First focus together', detail: '25 min' },
    { id: 'days-30', kind: 'days', date: '2026-12-05', title: '30 days as friends' },
    { id: 'friends', kind: 'friends', date: '2026-11-05', title: 'You became friends' },
  ],
};
const TODAY = new Intl.DateTimeFormat('en-CA').format(new Date());
const EARNED: Record<string, [string, string, string]> = {
  'first-duo': ['2026-11-08', 'maya', 'Maya'], 'seven-together': ['2026-12-01', 'maya', 'Maya'], 'quiet-company': ['2026-12-10', 'noam', 'Noam'],
  'one-moon': ['2026-12-05', 'leo', 'Leo'], 'full-pond': ['2026-11-20', '', ''],
};
const PROGRESS: Record<string, number> = { 'thirty-together': 18, 'hundred-together': 18, 'in-step': 6, 'study-buddies': 2, 'around-the-sun': 47, 'pen-pals': 7 };
const KEEPSAKE_ITEMS: Keepsake[] = [
  ...KEEPSAKES.map((item) => {
    const [at, partnerId, partnerName] = EARNED[item.id] ?? [];
    return { ...item, progress: at ? item.required : PROGRESS[item.id] ?? 0, earnedAt: at ? at + 'T10:00:00Z' : null, partnerId: partnerId || undefined, partnerName: partnerName || undefined };
  }),
  { ...partyKeepsake(TODAY.slice(0, 7)), earnedAt: null, progress: 2 },
  { ...partyKeepsake('2026-10'), earnedAt: '2026-10-21T10:00:00Z', progress: 3 },
];

export function FriendsPreview() {
  const [detail, setDetail] = React.useState<FriendSummary | null>(null);
  const [unwrap, setUnwrap] = React.useState<'sticker' | 'gift'>();
  const [welcome, setWelcome] = React.useState<{ goal: boolean; joined?: WelcomeGift; issue?: JoinIssue }>();
  const [gallery, setGallery] = React.useState(false);
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [goalOpen, setGoalOpen] = React.useState(false);
  const [state, setState] = React.useState('active');
  const [done, setDone] = React.useState(false);
  const [buddyPicker, setBuddyPicker] = React.useState(false);
  const [buddy, setBuddy] = React.useState<FriendSummary | null>(null);
  const [badgesOpen, setBadgesOpen] = React.useState(false);
  const [shown, setShown] = React.useState<string | null>('deep-focus');
  const [album, setAlbum] = React.useState(false);
  const [memory, setMemory] = React.useState<{ item: Keepsake; fresh?: boolean } | null>(null);
  const [pinned, setPinned] = React.useState<string | null>('first-duo');
  const [roomOpen, setRoomOpen] = React.useState(false);
  const [selectedRoom, setSelectedRoom] = React.useState<string | null>(null);
  const [plusMe, setPlusMe] = React.useState(false);
  const [joined, setJoined] = React.useState(false);
  const [claimed, setClaimed] = React.useState(false);
  const [view, setView] = React.useState<PondView | null>(null);
  const [now] = React.useState(Date.now);
  const sticker = { id: 'preview', sticker: STICKERS[3].id, from: 'Maya', expiresAt: now + 3600000 };
  const busy = state === 'busy';
  const inbox = {
    stickers: busy ? [sticker] : [],
    incoming: busy ? [{ id: 'preview-gift', from: 'Maya', createdAt: now }] : [],
    links: [],
  };
  const requests = busy ? [{ id: 'request', name: 'Robin from the reading club', frogName: 'Pip' }] : [];
  const alerts = inbox.incoming.length + requests.length;
  const sample = state === 'quiet' ? [...FRIENDS, { ...FRIENDS[0], userId: 'maya2', frogName: 'Clover' }]
    : busy ? [...FRIENDS, ...FRIENDS.map(f => ({ ...f, userId: f.userId + '2', name: f.frogName }))] : FRIENDS;
  const friends = state === 'empty' ? [] : sample.map(friend => ({
    ...friend,
    stickerPin: busy ? sticker : undefined,
    ...(state === 'quiet' && { focusing: false, tasksToday: 0, streak: 0, premium: false, pinnedKeepsakeId: null }),
  }));
  const endsAt = React.useMemo(() => new Date(Date.now() + 25 * 60_000).toISOString(), []);
  const keepsakes = state === 'empty' ? KEEPSAKE_ITEMS.slice(0, 13).map((item) => ({ ...item, earnedAt: null, partnerId: undefined, partnerName: undefined, progress: 0 })) : KEEPSAKE_ITEMS;
  const data: PondData = {
    today: TODAY, serverNow: Date.now(), pinnedKeepsakeId: pinned as PondData['pinnedKeepsakeId'], keepsakes,
    habits: state === 'empty' || state === 'quiet' ? [] : [{ bondId: 'read', taskId: 'read', text: 'Read 10 pages', partnerId: 'maya', partnerName: 'Maya', partnerIndices: FRIENDS[0].indices, schedule: 'Every day', dueToday: true, mineDone: done, partnerDone: true, togetherCount: 6, streak: 3, weekProgress: done ? 4 : 3 }, { bondId: 'walk', taskId: 'walk', text: 'Evening walk', partnerId: 'noam', partnerName: 'Noam', partnerIndices: FRIENDS[1].indices, schedule: 'Mon, Wed, Fri', dueToday: true, mineDone: false, partnerDone: false, togetherCount: 2, streak: 0, weekProgress: 1 }],
    rooms: state !== 'active' ? [] : [{ id: 'room', hostId: 'maya', hostName: 'Maya', duration: 25, endsAt, joined, members: [{ userId: 'maya', name: 'Maya', indices: FRIENDS[0].indices, focusing: true, isYou: false }, ...(joined ? [{ userId: 'you', name: 'You', indices, focusing: true, isYou: true }] : [])] }],
    weekReward: { required: 5, giftId: 'gift_box_2', giftName: 'Moonglow Pack', giftRiveIndex: 1, enabled: true, earned: false },
  };
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const [invites, setInvites] = React.useState<keyof typeof INVITES>('no invites');
  const fallback = {
    ...Object.fromEntries(FRIENDS.map(friend => [friendStoryKey(friend.userId), STORY])),
    ['/api/buddy/shareable?timezone=' + encodeURIComponent(timezone)]: {
      habits: [
        { id: 'walk', text: 'Evening walk', schedule: 'Every day' },
        { id: 'read', text: 'Read 10 pages', schedule: 'Weekdays' },
        { id: 'gym', text: 'Go to the gym', schedule: 'Mon · Wed · Fri' },
        { id: 'meal', text: 'Walk for 10 minutes after a meal', schedule: 'Every day' },
        { id: 'clothes', text: 'Lay out tomorrow’s workout clothes', schedule: 'Every day' },
      ],
      today: [{ id: 'milk', text: 'Buy milk', schedule: 'Today' }],
    },
    '/api/friends/request': { incoming: requests },
    '/api/friends/reactions': dailyStickers(),
    '/api/skins/inventory?view=summary': { isPremium: false, wardrobe: { flies: 100 } },
    '/api/buddy/state': { byTaskId: {}, bonusFlies: 5 },
    '/api/invite/config': PREVIEW_CONFIG,
    '/api/buddy/invite': { incoming: [], outgoing: [] },
    '/api/skins/inventory': { wardrobe: { equipped: {}, inventory: {}, flies: 0 }, catalog: CATALOG },
    '/api/backgrounds': { catalog: [], equipped: null, inventory: {}, flies: 0 },
    '/api/invite/status': INVITES[invites],
    '/api/friends/suggestions': { suggestions: state === 'empty' ? [{ userId: 'dana', name: 'Dana', frogName: 'Lily', indices: { skin: 2, hat: 1, body: 0, hand_item: 0 }, reason: 'mutual', mutualCount: 2, mutualNames: ['Maya', 'Noam'] }] : [] },
  };
  React.useEffect(() => {
    const original = window.fetch;
    window.fetch = async (input, init) => {
      const path = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url;
      if (path === '/api/friends/gifts' && init?.method === 'POST') {
        const body = typeof init.body === 'string' ? JSON.parse(init.body) : {};
        if (body.action === 'thanks') return Response.json({ sent: true });
        if (body.action === 'pin') return Response.json({ pinned: true });
        if (body.id === 'preview-gift') {
          return Response.json({ from: 'Maya', note: 'So proud of you', attachedSticker: dailyStickers().stickers[3],
            contents: { ...GIFTS[2].item, kind: 'item' } });
        }
        return Response.json({ from: 'Maya', contents: { ...STICKERS[3], kind: 'sticker', price: 0 } });
      }
      if (path === '/api/friends/pond' && init?.method === 'PUT') return Response.json({ ok: true });
      if (path === '/api/buddy/invite' && init?.method === 'POST') return Response.json({ ok: true });
      if (path === '/api/invite/create') return Response.json({ ok: true, code: 'PREVIEW' });
      if (path.startsWith('/api/') && init?.method && init.method !== 'GET') return Response.json({ error: 'This is a design preview.' }, { status: 400 });
      return original(input, init);
    };
    return () => { window.fetch = original; };
  }, []);
  if (state === 'skeleton') return <><nav aria-label="Preview states" className="relative z-50 flex justify-center py-2"><button type="button" onClick={() => setState('active')} className="min-h-9 rounded-full border border-border bg-card px-3 text-[11px] font-bold">active</button></nav><FriendsPageSkeleton /></>;
  return <SWRConfig value={{ provider: previewCache, fallback, isPaused: () => true }}>
    <main className="relative min-h-screen overflow-x-hidden pb-24">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[480px] bg-gradient-to-b from-emerald-100/70 via-primary/5 to-transparent dark:from-emerald-950/60 dark:via-primary/5" />
      <details className="relative z-40 mx-auto mt-16 w-fit max-w-full rounded-xl bg-card">
        <summary className="cursor-pointer px-3 py-1 text-center text-xs">Preview</summary>
        <nav aria-label="Preview states" className="relative z-40 mx-auto flex max-w-xl flex-wrap items-center justify-center gap-2 px-3 py-3 text-[11px] text-muted-foreground"><span>Design preview</span><button type="button" onClick={() => setGoalOpen(true)} className="min-h-9 rounded-full border border-border bg-card px-3 font-bold">Buddy invite</button>{(Object.keys(INVITES) as (keyof typeof INVITES)[]).map((name) => <button key={name} type="button" onClick={() => setInvites(name)} aria-pressed={invites === name} className="min-h-9 rounded-full border border-border bg-card px-3 font-bold">{name}</button>)}{['active', 'gated', 'quiet', 'busy', 'empty', 'error', 'skeleton'].map((variant) => <button key={variant} type="button" onClick={() => { setClaimed(false); setState(variant); }} aria-pressed={state === variant} className="min-h-9 rounded-full border border-border bg-card px-3 font-bold">{variant}</button>)}<button type="button" onClick={() => document.documentElement.classList.toggle('dark')} className="min-h-9 rounded-full border border-border bg-card px-3 font-bold">Theme</button></nav>
        <div className="relative mx-auto flex w-full max-w-4xl flex-col items-center px-3 pb-4 pt-3 md:px-6">
          <div className="relative z-40 flex flex-wrap justify-center gap-3 rounded-xl bg-card p-2 text-xs font-bold">
            <button type="button" onClick={() => setDetail(FRIENDS[0])}>Visit Maya</button>
            <button type="button" onClick={() => setWelcome({ goal: true })}>Goal link</button>
            <button type="button" onClick={() => setWelcome({ goal: true, issue: 'expired' })}>Ended link</button>
            <button type="button" onClick={() => setWelcome({ goal: true, issue: 'retry' })}>Offline link</button>
            <button type="button" onClick={() => setWelcome({ goal: false, joined: { gift: GIFTS[2].item, buddies: false } })}>Friend link</button>
            <button type="button" onClick={() => setUnwrap('gift')}>Open gift</button>
            <button type="button" onClick={() => setUnwrap('sticker')}>Open sticker</button>
            <button type="button" onClick={() => setMemory({ item: KEEPSAKE_ITEMS[1], fresh: true })}>New memory</button>
            <button type="button" onClick={() => setPinned(pinned ? null : 'first-duo')}>Toggle worn</button>
            <button type="button" onClick={() => setPlusMe(!plusMe)}>Toggle my Plus</button>
            <button type="button" onClick={() => setGallery(!gallery)}>Sticker gallery</button>
          </div>
          {gallery && <div className="relative z-40 grid grid-cols-4 gap-2 rounded-xl bg-card p-3 md:grid-cols-6">
            {STICKERS.map(s => <PondSticker key={s.id} id={s.id} size={82} />)}
          </div>}
        </div>
      </details>
      {welcome && <WelcomeInvite inviterName="Maya Cohen" inviterIndices={FRIENDS[0].indices} giftRarity={GIFTS[2].item.rarity} joined={welcome.joined}
        goal={welcome.goal ? { text: 'Walk for 10 minutes after a meal', schedule: 'Every day' } : undefined}
        onJoin={async () => { await new Promise(resolve => setTimeout(resolve, 500)); if (welcome.issue) return welcome.issue; setWelcome({ goal: true, joined: { gift: GIFTS[2].item, buddies: true } }); }}
        onClose={() => setWelcome(undefined)} />}
      {unwrap && <OpenGift gift={{ id: 'preview-' + unwrap, createdAt: Date.now(), from: 'Maya',
        sticker: unwrap === 'sticker' ? STICKERS[3] : undefined }} onClose={() => setUnwrap(undefined)} />}
      <div className="fixed inset-0 z-0 overflow-y-auto">
        <PondScene indices={indices} premium={plusMe} badge={shownBadge(BADGES.map(({ trackId, ...row }) => ({ id: trackId, ...row })), Object.fromEntries(BADGES.map((row) => [row.trackId, state === 'empty' ? 0 : row.claimedLevel])), shown)} onOpenBadges={() => setBadgesOpen(true)} friends={friends} stickerPin={busy ? sticker : undefined} onManageStickers={() => setView('stickers')} paused={!!view || buddyPicker || !!buddy || roomOpen || album || badgesOpen || !!memory || !!detail || inviteOpen || goalOpen} pinnedKeepsakeId={pinned} keepsakes={keepsakes} onOpenMemories={() => setAlbum(true)} onOpenFriend={setDetail} onInvite={() => setInviteOpen(true)}>
          <PondHeader count={friends.length} alerts={alerts} onOpen={() => setView(busy ? 'inbox' : 'friends')} />
          <div data-fly-sheet className={POND_OVERLAY_BOTTOM}>
            <PondFriendActions onAdd={() => setInviteOpen(true)} onBuddy={() => setGoalOpen(true)} />
            <PondBanner friends={friends} claimable={claimed || busy || !friends.length || state === 'quiet' ? 0 : 8} claiming={false} gate={state === 'gated' ? { required: 3, done: 1, open: false } : { required: 2, done: 2, open: true }} alertsWaiting={alerts} giftWaiting={busy} alertLabel="A gift from Maya" error={state === 'error' ? 'Some of your pond could not load.' : null} onClaim={() => setClaimed(true)} onRetry={() => setState('active')} onReview={() => setView('inbox')} onInvite={() => setInviteOpen(true)} paused={false} />
          </div>
        </PondScene>
      </div>
      <PondSheet view={view} onClose={() => setView(null)} friends={friends} invites={new Map()} onOpenFriend={setDetail}
        onAdd={() => setInviteOpen(true)} inbox={inbox} alerts={alerts}>
        <TogetherSection data={data} completedById={{}} onComplete={async () => setDone(true)} onStartBuddy={() => setGoalOpen(true)}
          onOpenRoom={id => { setSelectedRoom(id ?? null); setRoomOpen(true); }} hasFriends={!!friends.length} paused={roomOpen} />
      </PondSheet>
      <FriendDetailModal entry={detail} viewerPremium={plusMe} onClose={() => setDetail(null)} onRemove={() => setDetail(null)} onBuddyUp={(friend) => { setDetail(null); setBuddy(friend); }} />
      <InviteFriendsModal open={inviteOpen} onClose={() => setInviteOpen(false)} />
      <BuddyStartFlow open={goalOpen || !!buddy} friends={friends} indices={indices} presetFriend={buddy} source="friends_pond" onClose={() => { setGoalOpen(false); setBuddy(null); }} />
      <BuddyPickerSheet open={buddyPicker} friends={FRIENDS} onClose={() => setBuddyPicker(false)} onSelect={(friend) => { setBuddyPicker(false); setBuddy(friend); }} />
      <MemoryAlbum open={album} onClose={() => setAlbum(false)} keepsakes={keepsakes} pinnedId={data.pinnedKeepsakeId} friends={friends}
        onSelect={(item) => setMemory({ item })} onAction={() => { setAlbum(false); setGoalOpen(true); }} />
      {memory && <MemoryMoment key={memory.item.id} memory={memory.item} fresh={memory.fresh} worn={pinned === memory.item.id}
        partner={friends.find((friend) => friend.userId === memory.item.partnerId)}
        onWorn={(id) => { setPinned(id); setAlbum(false); }} onAction={() => { setMemory(null); setAlbum(false); setGoalOpen(true); }} onClose={() => setMemory(null)} />}
      {badgesOpen && <BadgePicker badges={state === 'empty' ? BADGES.map((row) => ({ ...row, claimedLevel: 0, progress: 0, target: row.targets[0] })) : BADGES} shownId={shown} onShown={setShown} onClose={() => setBadgesOpen(false)} />}
      <FocusRoomSheet open={roomOpen} roomId={selectedRoom} room={data.rooms.find((room) => room.id === selectedRoom)} serverNow={data.serverNow} busy={false} error={null} onClose={() => setRoomOpen(false)} onAction={async (action) => { if (action === 'leave') { setJoined(false); return 'room'; } setJoined(true); setSelectedRoom('room'); return 'room'; }} />
    </main>
  </SWRConfig>;
}
