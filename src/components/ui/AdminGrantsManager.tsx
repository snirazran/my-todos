'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2, Crown, Gift, Minus, Plus, Shirt, Sofa, X, XCircle } from 'lucide-react';
import { AdminCard, AdminPage, Chip, PondButton, inputClass } from '@/components/admin/kit';
import { GiftArt } from '@/components/admin/grants/GiftArt';
import { GiftGrid } from '@/components/admin/grants/GiftGrid';
import { GiftSheet } from '@/components/admin/grants/GiftSheet';
import { FrogPreview, RoomGiftPreview } from '@/components/admin/grants/GiftPreview';
import { GrantHistory } from '@/components/admin/grants/GrantHistory';
import { PlayerPicker, type RecentPlayer } from '@/components/admin/grants/PlayerPicker';
import {
  AMOUNT_LIMITS,
  MAX_ITEM_AMOUNT,
  REASON_MAX,
  REASON_MIN,
  fetchPlayer,
  flyCount,
  plusDays,
  ownedCount,
  type GiftItem,
  type GiftKind,
  type GiftLine,
  type GrantRow,
  type Player,
} from '@/components/admin/grants/grants';
import { FlyMark } from '@/components/ui/FlyAmount';
import { PLAIN_TONE } from '@/components/ui/skins/DressingRoom';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';

const KINDS: { kind: GiftKind; label: string; icon: React.ReactNode }[] = [
  { kind: 'item', label: 'Cosmetics', icon: <Shirt className="size-4" /> },
  { kind: 'furniture', label: 'Furniture', icon: <Sofa className="size-4" /> },
  { kind: 'flies', label: 'Flies', icon: <FlyMark size={20} /> },
  { kind: 'premium', label: 'Plus days', icon: <Crown className="size-4" /> },
];

const PRESETS = { flies: [100, 500, 1000, 5000], premium: [7, 30, 90, 365] };
const REASONS = ['Thank you', 'Bug compensation', 'Contest prize', 'Testing'];
const MESSAGE_MS = 9000;

const isolate = (name: string) => `\u2068${name}\u2069`;

type Message = { type: 'success' | 'error'; text: string; undo?: string[] };
type Part = { kind: GiftKind; amount: number; itemId?: string };

export function AdminGrantsManager() {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const still = useReducedMotion();

  const [player, setPlayer] = useState<Player | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [recent, setRecent] = useState<RecentPlayer[]>([]);

  const [kind, setKind] = useState<GiftKind>('item');
  const [lines, setLines] = useState<GiftLine[]>([]);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [amounts, setAmounts] = useState({ flies: 100, premium: 7 });
  const [reason, setReason] = useState('');
  const [choosing, setChoosing] = useState(false);

  const [cosmetics, setCosmetics] = useState<GiftItem[] | null>(null);
  const [furniture, setFurniture] = useState<GiftItem[] | null>(null);
  const [rows, setRows] = useState<GrantRow[] | null>(null);
  const [sending, setSending] = useState(false);
  const [reverting, setReverting] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);

  const requestIds = useRef(new Map<string, string>());
  const playerId = useRef<string | null>(null);
  const whoRef = useRef<HTMLDivElement>(null);
  const reasonRef = useRef<HTMLInputElement>(null);

  const byId = useMemo(
    () => Object.fromEntries([...(cosmetics ?? []), ...(furniture ?? [])].map((item) => [item.id, item])) as Record<string, GiftItem>,
    [cosmetics, furniture],
  );
  const picked = useMemo(() => new Set(lines.map((line) => line.item.id)), [lines]);
  const focus = (focusId && lines.find((line) => line.item.id === focusId)?.item) || lines[lines.length - 1]?.item || null;

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), MESSAGE_MS);
    return () => window.clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    fetch('/api/admin/campaigns/reward-catalog', { credentials: 'include' })
      .then((res) => res.json())
      .then((data) => setCosmetics((data.entries ?? []).filter((entry: { kind: string }) => entry.kind === 'item')))
      .catch(() => setCosmetics([]));
    fetch('/api/admin/grants/furniture', { credentials: 'include' })
      .then((res) => res.json())
      .then((data) => setFurniture((data.items ?? []).map((item: GiftItem) => ({ ...item, kind: 'furniture' }))))
      .catch(() => setFurniture([]));
  }, []);

  const loadHistory = useCallback(async (userId: string | null) => {
    let grants: GrantRow[] = [];
    try {
      const res = await fetch(`/api/admin/grants?limit=30${userId ? `&userId=${encodeURIComponent(userId)}` : ''}`, {
        credentials: 'include',
      });
      grants = (await res.json()).grants ?? [];
    } catch {
      grants = [];
    }
    if (playerId.current !== userId) return;
    setRows(grants);
    if (!userId) {
      const people = new Map(grants.map((row) => [row.userId, row.userName ?? row.userId]));
      setRecent([...people].slice(0, 6).map(([id, name]) => ({ id, name })));
    }
  }, []);

  useEffect(() => {
    playerId.current = player?.id ?? null;
    setRows(null);
    void loadHistory(player?.id ?? null);
  }, [player?.id, loadHistory]);

  const pickPlayer = async (next: { id: string; name: string } | Player) => {
    if ('flies' in next) setPlayer(next);
    setOpening(next.id);
    try {
      const full = await fetchPlayer(next.id);
      if (full) {
        if ('flies' in next) setPlayer((now) => (now?.id === full.id ? full : now));
        else setPlayer(full);
      } else if (!('flies' in next)) {
        setMessage({ type: 'error', text: `${isolate(next.name)} could not be opened. The account may be gone.` });
      }
    } catch {
      if (!('flies' in next)) setMessage({ type: 'error', text: 'Network error. Try again.' });
    } finally {
      setOpening(null);
    }
  };

  const toggle = (item: GiftItem) => {
    setLines((list) =>
      list.some((line) => line.item.id === item.id)
        ? list.filter((line) => line.item.id !== item.id)
        : [...list, { item, amount: 1 }],
    );
    setFocusId(item.id);
  };

  const setLineAmount = (id: string, amount: number) =>
    setLines((list) =>
      amount < 1
        ? list.filter((line) => line.item.id !== id)
        : list.map((line) => (line.item.id === id ? { ...line, amount: Math.min(MAX_ITEM_AMOUNT, amount) } : line)),
    );

  const pickKind = kind === 'item' || kind === 'furniture' ? kind : null;
  const shelfItems = kind === 'furniture' ? furniture : cosmetics;
  const inRoom = focus ? focus.kind === 'furniture' : kind === 'furniture';
  const Preview = inRoom ? RoomGiftPreview : FrogPreview;
  const amount = kind === 'flies' || kind === 'premium' ? amounts[kind] : 0;
  const missing: { text: string; go: () => void } | null = !player
    ? {
        text: 'Choose a player',
        go: () => {
          whoRef.current?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
          document.getElementById('grant-player')?.focus({ preventScroll: true });
        },
      }
    : pickKind && lines.length === 0
      ? { text: 'Choose a gift', go: () => { if (!isDesktop) setChoosing(true); } }
      : !pickKind && amount < 1
        ? { text: 'Enter an amount', go: () => document.getElementById('grant-amount')?.focus() }
        : reason.trim().length < REASON_MIN
          ? { text: 'Add a reason', go: () => reasonRef.current?.focus() }
          : null;

  const send = async () => {
    if (missing) {
      missing.go();
      return;
    }
    if (!player || sending) return;
    const parts: Part[] = pickKind
      ? lines.map((line) => ({ kind: line.item.kind, amount: line.amount, itemId: line.item.id }))
      : [{ kind, amount }];
    const sent: string[] = [];
    const sentItems = new Set<string>();
    let problem: string | null = null;
    setSending(true);
    setMessage(null);
    for (const part of parts) {
      const key = [player.id, part.kind, part.itemId ?? '', part.amount].join('|');
      const requestId = requestIds.current.get(key) ?? crypto.randomUUID();
      requestIds.current.set(key, requestId);
      try {
        const res = await fetch('/api/admin/grants', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ requestId, userId: player.id, ...part, reason: reason.trim() }),
        });
        const data = await res.json();
        requestIds.current.delete(key);
        if (!res.ok || data.grant?.status === 'failed') {
          problem = data.error ?? data.grant?.error ?? 'The gift did not go through.';
          break;
        }
        sent.push(data.grant._id);
        if (part.itemId) sentItems.add(part.itemId);
      } catch {
        problem = 'Network error. Press the button again, nothing will be given twice.';
        break;
      }
    }
    if (problem) {
      setLines((list) => list.filter((line) => !sentItems.has(line.item.id)));
      setMessage({
        type: 'error',
        text: sent.length ? `${sent.length} of ${parts.length} given. ${problem}` : problem,
        undo: sent.length ? sent : undefined,
      });
    } else {
      setMessage({ type: 'success', text: `Gave ${giftText} to ${isolate(player.name)}`, undo: sent });
      setLines([]);
      setFocusId(null);
      setReason('');
    }
    setSending(false);
    await refresh();
  };

  const refresh = async () => {
    const id = playerId.current;
    const [, fresh] = await Promise.all([loadHistory(id), id ? fetchPlayer(id).catch(() => null) : null]);
    if (fresh) setPlayer((now) => (now?.id === fresh.id ? fresh : now));
  };

  const revert = async (ids: string[]) => {
    setReverting(ids[0]);
    setMessage(null);
    let shortfall = 0;
    let problem: string | null = null;
    for (const grantId of ids) {
      try {
        const res = await fetch('/api/admin/grants/revert', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ grantId }),
        });
        const data = await res.json();
        if (!res.ok) problem = data.error ?? 'It could not be taken back.';
        shortfall += data.grant?.revertResult?.shortfall ?? 0;
      } catch {
        problem = 'Network error. Check the list below before trying again.';
      }
    }
    setMessage(
      problem
        ? { type: 'error', text: problem }
        : { type: 'success', text: shortfall > 0 ? `Taken back, except ${shortfall.toLocaleString()} already used.` : 'Taken back.' },
    );
    setReverting(null);
    await refresh();
  };

  const giftText = kind === 'flies'
    ? flyCount(amount)
    : kind === 'premium'
      ? plusDays(amount)
      : lines.length === 1
        ? `${lines[0].item.name}${lines[0].amount > 1 ? ` ×${lines[0].amount}` : ''}`
        : `${lines.length} items`;
  const plusBase = player?.premiumUntil ? Math.max(Date.now(), new Date(player.premiumUntil).getTime()) : Date.now();
  const sendLabel = missing ? missing.text : `Give to ${player!.name}`;

  return (
    <AdminPage wide title="Give rewards" subtitle="Everything you give is logged and can be taken back." icon={<Gift />}>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <div ref={whoRef}>
            <AdminCard title="Who gets it?">
              <PlayerPicker
                player={player}
                recent={recent}
                opening={opening}
                onPick={pickPlayer}
                onClear={() => setPlayer(null)}
              />
            </AdminCard>
          </div>

          <AdminCard title="What do they get?">
            <div role="group" aria-label="Type of gift" className="mb-4 grid grid-cols-4 gap-1 rounded-2xl bg-muted/70 p-1">
              {KINDS.map((entry) => (
                <button
                  key={entry.kind}
                  type="button"
                  aria-pressed={kind === entry.kind}
                  onClick={() => setKind(entry.kind)}
                  className={cn(
                    'flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[12.5px] sm:min-h-11 sm:flex-row sm:gap-1.5 sm:text-[13px] font-black transition-colors',
                    kind === entry.kind ? 'bg-card text-foreground shadow-[0_2px_0_0_hsl(var(--border))]' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <span className="grid h-5 place-items-center">{entry.icon}</span>
                  {entry.label}
                </button>
              ))}
            </div>
            {pickKind ? (
              isDesktop ? (
                <GiftGrid
                  key={pickKind}
                  kind={pickKind}
                  items={shelfItems ?? []}
                  loaded={shelfItems !== null}
                  picked={picked}
                  player={player}
                  onToggle={toggle}
                  className="h-[max(440px,calc(100dvh-400px))]"
                />
              ) : (
                <PondButton variant="secondary" onClick={() => setChoosing(true)} className="w-full">
                  <Plus className="size-4" strokeWidth={3} />
                  {`${lines.length ? 'Add' : 'Choose'} ${kind === 'furniture' ? 'furniture' : 'cosmetics'}`}
                </PondButton>
              )
            ) : (kind === 'flies' || kind === 'premium') && (
              <div className="grid gap-3 sm:grid-cols-[180px_1fr] sm:items-center">
                <input
                  id="grant-amount"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={AMOUNT_LIMITS[kind]}
                  value={amount || ''}
                  aria-label={kind === 'flies' ? 'Number of flies' : 'Number of Plus days'}
                  onChange={(event) => {
                    const next = Math.floor(Number(event.target.value));
                    setAmounts((now) => ({ ...now, [kind]: Math.min(AMOUNT_LIMITS[kind], Math.max(0, next || 0)) }));
                  }}
                  className={cn(inputClass, 'h-12 text-lg font-black tabular-nums lg:h-12')}
                />
                <div className="flex flex-wrap gap-1.5 [&>button]:min-h-10 [&>button]:px-4">
                  {PRESETS[kind].map((preset) => (
                    <Chip key={preset} active={amount === preset} onClick={() => setAmounts((now) => ({ ...now, [kind]: preset }))}>
                      {preset.toLocaleString()}
                    </Chip>
                  ))}
                </div>
              </div>
            )}
          </AdminCard>
        </div>

        <AdminCard className="lg:sticky lg:top-6 lg:max-h-[calc(100dvh-48px)] lg:overflow-y-auto">
          {pickKind ? (
            <>
              <Preview player={player} byId={byId} lines={lines} focus={focus} size={190} className="w-full" />
              {lines.length === 0 ? (
                <p className="pt-3 text-center text-[13px] font-semibold text-muted-foreground">
                  {`Pick ${kind === 'furniture' ? 'a piece to see it in' : 'an item to see it on'} ${player ? `${isolate(player.name)}'s` : 'the'} ${kind === 'furniture' ? 'room' : 'frog'}.`}
                </p>
              ) : (
                <ul className="mt-3 space-y-2 lg:max-h-[164px] lg:overflow-y-auto lg:overscroll-contain">
                  {lines.map((line) => (
                    <li key={line.item.id} className="flex items-center gap-2.5">
                      <button type="button" onClick={() => setFocusId(line.item.id)} aria-label={`Show ${line.item.name}`} className="rounded-xl">
                        <GiftArt item={line.item} className="size-12 rounded-xl" />
                      </button>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-[13.5px] font-black leading-tight">{line.item.name}</span>
                        {ownedCount(player, line.item) > 0 && (
                          <span className="text-[12px] font-bold text-primary">Already has {ownedCount(player, line.item)}</span>
                        )}
                      </span>
                      <Stepper amount={line.amount} name={line.item.name} onChange={(next) => setLineAmount(line.item.id, next)} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <div className={cn('flex items-center gap-4 rounded-2xl p-4', PLAIN_TONE)}>
              <span className="grid size-14 shrink-0 place-items-center text-primary">
                {kind === 'flies' ? <FlyMark size={52} /> : <Crown className="size-10" />}
              </span>
              <span className="min-w-0">
                <span className="block text-lg font-black leading-tight">{giftText}</span>
                {player && amount > 0 && (
                  <span className="mt-1 block text-[13px] font-semibold text-muted-foreground">
                    {kind === 'flies'
                      ? `Balance becomes ${(player.flies + amount).toLocaleString()}`
                      : `Plus until ${new Date(plusBase + amount * 86_400_000).toLocaleDateString()}`}
                  </span>
                )}
              </span>
            </div>
          )}

          <label className="mt-5 block text-[13px] font-black" htmlFor="grant-reason">Reason</label>
          <input
            id="grant-reason"
            ref={reasonRef}
            value={reason}
            maxLength={REASON_MAX}
            dir="auto"
            autoComplete="off"
            onChange={(event) => setReason(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) void send();
            }}
            placeholder="Only admins see this"
            className={cn(inputClass, 'mt-1.5')}
          />
          <div className="mt-2 flex flex-wrap gap-1.5 [&>button]:min-h-9">
            {REASONS.map((entry) => (
              <Chip key={entry} active={reason === entry} onClick={() => setReason(entry)}>{entry}</Chip>
            ))}
          </div>
          <PondButton
            onClick={send}
            loading={sending}
            variant={missing ? 'secondary' : 'primary'}
            className="mt-5 hidden min-h-12 w-full text-[15px] lg:inline-flex lg:min-h-12"
          >
            {!missing && !sending && <Gift className="size-[18px] shrink-0" />}
            <span className="truncate">{sendLabel}</span>
          </PondButton>
        </AdminCard>
      </div>

      <div className="mt-5">
        <GrantHistory rows={rows} player={player} byId={byId} reverting={reverting} onRevert={(id) => revert([id])} />
      </div>

      {!isDesktop && (
        <div className="fixed inset-x-0 bottom-0 z-[60] flex items-center gap-3 border-t border-border bg-card px-4 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5">
          {pickKind && lines.length > 0 && (
            <span className="flex shrink-0 -space-x-3">
              {lines.slice(0, 3).map((line) => (
                <GiftArt key={line.item.id} item={line.item} className="size-11 rounded-xl ring-2 ring-card" />
              ))}
            </span>
          )}
          <PondButton onClick={send} loading={sending} variant={missing ? 'secondary' : 'primary'} className="min-h-12 min-w-0 flex-1 text-[15px]">
            {!missing && !sending && <Gift className="size-[18px] shrink-0" />}
            <span className="truncate">{sendLabel}</span>
          </PondButton>
        </div>
      )}

      {!isDesktop && pickKind && (
        <GiftSheet
          kind={pickKind}
          open={choosing}
          onClose={() => setChoosing(false)}
          items={shelfItems ?? []}
          loaded={shelfItems !== null}
          byId={byId}
          lines={lines}
          focus={focus}
          player={player}
          onToggle={toggle}
        />
      )}

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(84px+env(safe-area-inset-bottom))] z-[70] flex justify-center px-4 lg:bottom-6 lg:pl-[var(--admin-sidebar-w,0px)]">
        <AnimatePresence>
          {message && (
            <motion.div
              initial={{ opacity: 0, y: still ? 0 : 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: still ? 0 : 16 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="pointer-events-auto flex w-full max-w-md items-center gap-2.5 rounded-2xl border border-border bg-card py-2 pl-4 pr-2 text-[13.5px] font-bold shadow-[0_6px_28px_rgba(0,0,0,0.22)]"
            >
              {message.type === 'success'
                ? <CheckCircle2 className="size-5 shrink-0 text-primary" />
                : <XCircle className="size-5 shrink-0 text-red-600 dark:text-red-400" />}
              <span className="min-w-0 flex-1 py-1.5 leading-snug">{message.text}</span>
              {message.undo && (
                <PondButton variant="ghost" size="sm" className="shrink-0 text-primary" onClick={() => revert(message.undo!)}>Undo</PondButton>
              )}
              <button type="button" onClick={() => setMessage(null)} aria-label="Dismiss" className="grid size-10 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-muted">
                <X className="size-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AdminPage>
  );
}

function Stepper({ amount, name, onChange }: { amount: number; name: string; onChange: (next: number) => void }) {
  const button = 'grid size-10 place-items-center rounded-xl text-foreground transition-colors hover:bg-muted active:scale-95 lg:size-9';
  return (
    <span className="flex shrink-0 items-center rounded-xl border border-border bg-background">
      <button type="button" onClick={() => onChange(amount - 1)} aria-label={amount > 1 ? `One less ${name}` : `Remove ${name}`} className={button}>
        {amount > 1 ? <Minus className="size-4" strokeWidth={3} /> : <X className="size-4 text-muted-foreground" strokeWidth={3} />}
      </button>
      <span className="min-w-6 text-center text-[14px] font-black tabular-nums">{amount}</span>
      <button type="button" onClick={() => onChange(amount + 1)} aria-label={`One more ${name}`} className={button}>
        <Plus className="size-4" strokeWidth={3} />
      </button>
    </span>
  );
}
