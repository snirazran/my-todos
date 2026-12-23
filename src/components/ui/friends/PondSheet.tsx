'use client';

import { useRef, useState, type ReactNode } from 'react';
import { Inbox, Plus, Search, UserPlus } from 'lucide-react';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { CloseButton } from '@/components/ui/CloseButton';
import { FriendAlertsSection } from '@/components/ui/FriendRequestsInbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { GiftInbox } from '@/lib/friends/gifts';
import type { FriendSummary } from '@/lib/friends/indices';
import { cn } from '@/lib/utils';
import { FriendRow } from './FriendRow';
import { PondGifts } from './GiftInbox';
import { POND_PAD, POND_ROW, POND_ROW_PRESS, PondRowSkeleton } from './PondSocial';

export type PondView = 'friends' | 'together' | 'inbox' | 'stickers';

type SheetProps = {
  view: PondView | null;
  onClose: () => void;
  friends: FriendSummary[];
  invites: Map<string, number>;
  onOpenFriend: (friend: FriendSummary) => void;
  onAdd: () => void;
  inbox?: GiftInbox;
  alerts: number;
  onRetry?: () => void;
  children: ReactNode;
};

function FriendList({ friends, invites, onOpenFriend, onAdd }: Pick<SheetProps, 'friends' | 'invites' | 'onOpenFriend' | 'onAdd'>) {
  const [search, setSearch] = useState('');
  const nameCounts = new Map<string, number>();
  for (const friend of friends) {
    const name = friend.name || friend.frogName;
    nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  }
  const query = search.trim().toLocaleLowerCase();
  const rows = query ? friends.filter(friend =>
    (friend.name + ' ' + friend.frogName).toLocaleLowerCase().includes(query)
  ) : friends;

  if (!friends.length) return (
    <button type="button" onClick={onAdd} className={cn('flex w-full items-center gap-3 p-2.5', POND_ROW, POND_ROW_PRESS)}>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/[0.12] text-primary">
        <UserPlus className="size-5" strokeWidth={2.5} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-tight">Add your first friend</span>
        <span className="mt-0.5 block text-[13px] font-semibold text-muted-foreground">Invite link, friend code or QR</span>
      </span>
      <span className={POND_PAD}><Plus className="size-5" strokeWidth={3} aria-hidden /></span>
    </button>
  );

  return (
    <>
      {(friends.length > 6 || search) && (
        <label className="mt-2 flex min-h-11 items-center gap-2.5 rounded-2xl bg-muted px-3.5 focus-within:ring-2 focus-within:ring-primary/40">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="sr-only">Find a friend</span>
          <input type="search" value={search} onChange={event => setSearch(event.target.value)}
            placeholder="Find a friend…" autoComplete="off" name="friend-search"
            className="min-w-0 flex-1 bg-transparent py-2 text-base font-medium outline-none placeholder:text-muted-foreground" />
        </label>
      )}
      <ul data-hint="friends-list" className="divide-y divide-border/60">
        {rows.map(entry => (
          <FriendRow key={entry.userId} entry={entry} buddyInvites={invites.get(entry.userId) ?? 0}
            showFrogName={!!entry.name && entry.frogName !== entry.name && (nameCounts.get(entry.name) ?? 0) > 1}
            onOpen={() => onOpenFriend(entry)} />
        ))}
      </ul>
      {!rows.length && <p role="status" className="py-6 text-center text-sm font-semibold text-muted-foreground">No friends match that name.</p>}
      {!query && <button type="button" onClick={onAdd} className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl text-sm font-bold text-primary active:bg-primary/10">
        <Plus size={18} strokeWidth={3} aria-hidden /> Add friend
      </button>}
    </>
  );
}

const tab = 'min-h-11 gap-1 rounded-none border-b-2 border-transparent px-1 text-[14px] font-bold focus-visible:ring-primary data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none';
const panel = 'flex flex-col gap-6 data-[state=inactive]:hidden';

export function PondSheet({ view, onClose, friends, invites, onOpenFriend, onAdd, inbox, alerts, onRetry, children }: SheetProps) {
  const empty = !alerts && inbox && !inbox.links.length && !inbox.stickers.length;
  const scroll = useRef<HTMLDivElement | null>(null);
  return (
    <BaseSheet open={!!view} onOpenChange={open => { if (!open) onClose(); }}
      className="sm:max-w-xl" showClose={false}>
      {({ bindScroll }) => (
        <Tabs role="dialog" aria-label="Your pond" aria-modal="true" defaultValue={view === 'friends' || view === 'together' ? view : 'inbox'}
          onValueChange={() => scroll.current?.scrollTo(0, 0)}
          onKeyDown={event => {
            if (event.key === 'Escape' && event.currentTarget.contains(event.target as Node)) onClose();
          }}
          className="flex max-h-[80dvh] flex-col"
          style={{ height: Math.min(660, 208 + Math.max(3, friends.length) * 68) }}>
          <CloseButton ariaLabel="Close your pond" onClick={onClose} className="size-11" />
          <div className="shrink-0 border-b border-border/70 px-4 pt-1 sm:px-6 sm:pt-5">
            <h2 className="mb-1 pl-1 text-[22px] font-black tracking-tight">Your pond</h2>
            <TabsList aria-label="Your pond" className="-mb-px grid h-auto grid-cols-3 bg-transparent p-0">
              <TabsTrigger value="friends" autoFocus={view === 'friends'} className={tab}>Friends {friends.length > 0 && <span className="text-xs tabular-nums">{friends.length}</span>}</TabsTrigger>
              <TabsTrigger value="together" autoFocus={view === 'together'} className={tab}>Together</TabsTrigger>
              <TabsTrigger value="inbox" autoFocus={view === 'inbox' || view === 'stickers'} className={tab}>
                Inbox
                {alerts > 0 && <span className="min-w-5 rounded-full bg-rose-600 px-1 text-[11px] font-black text-white">{alerts > 9 ? '9+' : alerts}</span>}
              </TabsTrigger>
            </TabsList>
          </div>
          <div ref={node => { scroll.current = node; bindScroll(node); }}
            className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-1 sm:px-6">
            <TabsContent value="friends" className={cn(panel, 'gap-1')}>
              <FriendList friends={friends} invites={invites} onOpenFriend={onOpenFriend} onAdd={onAdd} />
              <p className="mt-2 text-center text-[13px] font-medium text-muted-foreground">Friends who finish tasks send you flies</p>
            </TabsContent>
            <TabsContent value="together" className={cn(panel, 'pt-3')}>{children}</TabsContent>
            <TabsContent value="inbox" className={cn(panel, 'pt-3')}>
              {onRetry ? <button type="button" onClick={onRetry} className="min-h-11 text-sm font-bold text-primary">Retry loading gifts</button>
                : !inbox ? <PondRowSkeleton /> : empty && (
                  <div role="status" className="flex flex-col items-center gap-3 py-10 text-center text-sm font-semibold text-muted-foreground">
                    <Inbox className="size-8 text-primary" aria-hidden />
                    Gifts, stickers and invites will appear here.
                  </div>
                )}
              <PondGifts inbox={inbox} stickersFirst={view === 'stickers'}>
                <FriendAlertsSection active={!!view} />
              </PondGifts>
            </TabsContent>
          </div>
        </Tabs>
      )}
    </BaseSheet>
  );
}
