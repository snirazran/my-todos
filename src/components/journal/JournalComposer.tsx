'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, Lock } from 'lucide-react';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { CloseButton } from '@/components/ui/CloseButton';
import { presentFlyReward } from '@/components/ui/questRewardReveal';
import { useKeyboardInset } from '@/components/ui/quick-add/useKeyboardInset';
import { hapticSelect, hapticSuccess } from '@/lib/haptics';
import { playSuccess } from '@/lib/catchSounds';
import { changeJournalTag, DEFAULT_QUICK_TAGS, JOURNAL_TEXT_MAX, MOODS, type JournalTag, type JournalTagOptions, type Mood } from '@/lib/journal';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { cn } from '@/lib/utils';
import { patchInventoryFlies } from '@/hooks/useInventory';
import { randomUUID } from '@/lib/uuid';
import { AllTags, QuickTags } from './JournalTags';
import { JournalTagEditor } from './JournalTagEditor';
import { FlyAmount, JournalReward } from './JournalReward';
import { JournalIcon, MoodFace } from './JournalIcons';

export function JournalComposer({ children, mode, onSaved }: {
  children: ReactElement;
  mode: 'mood' | 'note';
  onSaved?: () => void;
}) {
  const [open, setOpen] = useState(false);
  useRegisterOpenSheet(open);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      {open && <Editor mode={mode} close={() => setOpen(false)} onSaved={onSaved} />}
    </Dialog.Root>
  );
}

function Editor({ mode, close, onSaved }: {
  mode: 'mood' | 'note';
  close: () => void;
  onSaved?: () => void;
}) {
  const [mood, setMood] = useState<Mood>();
  const [tags, setTags] = useState<JournalTag[]>([]);
  const [options, setOptions] = useState<JournalTagOptions>({ quick: DEFAULT_QUICK_TAGS, custom: [] });
  const [addingTag, setAddingTag] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [discard, setDiscard] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const { height, offsetTop, inset } = useKeyboardInset(true);
  const saving = status === 'saving';
  const saved = status === 'saved';
  const lastAttempt = useRef<{ draft: string; requestId: string } | null>(null);
  const [reward, setReward] = useState({ flies: 0, balance: 0 });
  const flyAmount = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<'choose' | 'write' | 'tags'>(mode === 'mood' ? 'choose' : 'write');
  const full = !saved && !discard && page !== 'choose';
  const typing = page === 'write' && inset > 100;
  const title = useRef<HTMLHeadingElement>(null);
  const scroller = useRef<HTMLElement>(null);
  useEffect(() => {
    if (mode !== 'mood') return;
    const controller = new AbortController();
    fetch('/api/quests/journal?view=tags', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (response.ok) setOptions(await response.json());
      })
      .catch(() => {}); // The default choices and tag creation still work offline.
    return () => controller.abort();
  }, [mode]);
  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
    if (page === 'tags' && addingTag) {
      scroller.current?.querySelector('input')?.focus({ preventScroll: true });
      return;
    }
    if (mode === 'mood' || discard) title.current?.focus({ preventScroll: true });
  }, [page, mode, discard, addingTag]);
  const closeRef = useRef(close);
  useEffect(() => { closeRef.current = close; }, [close]);
  useEffect(() => {
    if (!saved) return;
    if (reward.flies) {
      presentFlyReward({ amount: reward.flies, balanceAfter: reward.balance, source: flyAmount.current });
    }
    const timer = setTimeout(() => closeRef.current(), reward.flies ? 2200 : 1500);
    return () => clearTimeout(timer);
  }, [saved, reward]);
  useEffect(() => {
    if (typing) scroller.current?.scrollTo(0, 0);
  }, [typing]);

  function dismiss() {
    if (saving || editing) return;
    if (saved) return close();
    if (discard) return setDiscard(false);
    if (page === 'tags') return setPage('write');
    if (text.trim() || tags.length) return setDiscard(true);
    close();
  }

  async function save() {
    if (saving || saved || (!mood && !text.trim())) return;
    textarea.current?.blur();
    setStatus('saving');
    try {
      const draft = JSON.stringify({ mood, tags, text });
      if (lastAttempt.current?.draft !== draft) lastAttempt.current = { draft, requestId: randomUUID() };
      const { requestId } = lastAttempt.current;
      const response = await fetch('/api/quests/journal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, mood, tags, text, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      if (!response.ok) throw new Error();
      const { fliesGranted, balance } = await response.json();
      setReward({ flies: fliesGranted, balance });
      if (!fliesGranted) {
        patchInventoryFlies(balance);
        hapticSuccess();
      }
    } catch {
      setStatus('error');
      return;
    }
    setStatus('saved');
    playSuccess();
    onSaved?.();
  }

  const privacy = (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground/70">
      <Lock size={13} aria-hidden />Only you can see this
    </span>
  );
  const primary = 'h-[50px] w-full rounded-2xl bg-primary font-black text-primary-foreground shadow-[0_4px_0_hsl(var(--primary)/0.55)] enabled:hover:brightness-105 enabled:active:translate-y-[3px] enabled:active:shadow-none disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none';

  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[1380] bg-black/45 motion-safe:animate-in motion-safe:fade-in" />
      <div className={cn('pointer-events-none fixed inset-x-0 z-[1381] flex items-center justify-center',
        !full && 'px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]')}
        style={full || saved
          ? { top: 0, height: height === null ? '100dvh' : height + offsetTop + inset }
          : { top: offsetTop, height: height ?? '100dvh' }}>
        <Dialog.Content
          data-sentry-block
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => { e.preventDefault(); e.stopPropagation(); dismiss(); }}
          onPointerDownOutside={(e) => { e.preventDefault(); dismiss(); }}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            if (mode === 'note') textarea.current?.focus();
            else title.current?.focus();
          }}
          onPointerDown={(event) => event.stopPropagation()}
          className={cn('pointer-events-auto relative flex max-h-full w-full flex-col bg-card text-foreground outline-none',
            full ? 'h-full motion-safe:transition-[padding-bottom] motion-safe:duration-200' :
              'max-w-[440px] rounded-[26px] shadow-[0_3px_0_#cdddc4,0_6px_0_#fff,0_8px_0_#42643733] dark:shadow-[0_4px_0_#101d14] motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-200')}
          style={full ? { paddingTop: `calc(env(safe-area-inset-top) + ${offsetTop}px)`, paddingBottom: inset } : undefined}
        >
          {saved || discard ? (
            <div className="overflow-y-auto px-5 py-7 text-center" role="status">
              <JournalIcon className="mx-auto mb-3 size-16" />
              <Dialog.Title tabIndex={-1} ref={title} className="text-xl font-black tracking-tight outline-none">
                {saved ? 'Saved to your journal' : 'Discard this entry?'}
              </Dialog.Title>
              {saved ? (
                <div ref={flyAmount} className="mx-auto mt-2 w-fit text-lg text-primary">
                  {reward.flies ? <FlyAmount amount={reward.flies} /> : <p className="text-sm font-semibold">Thanks for taking a moment for yourself.</p>}
                </div>
              ) : (
                <div className="mt-5 flex justify-center gap-3 text-sm font-bold">
                  <button type="button" onClick={() => setDiscard(false)} className="min-h-11 rounded-xl bg-primary px-4 text-primary-foreground">Keep writing</button>
                  <button type="button" onClick={close} className="min-h-11 rounded-xl px-4 text-red-700 hover:bg-muted dark:text-red-300">Discard</button>
                </div>
              )}
            </div>
          ) : page === 'choose' ? (
            <div className="overflow-y-auto px-5 pb-4 pt-5 narrow:px-3">
              <CloseButton onClick={dismiss} ariaLabel="Close entry" className="size-10" />
              <div className="flex items-center gap-2 pr-10">
                <JournalIcon className="size-12 shrink-0 narrow:size-10" />
                <Dialog.Title tabIndex={-1} ref={title} className="text-balance text-[23px] font-black leading-[1.18] tracking-tight outline-none narrow:text-xl">
                  How are you feeling right now?
                </Dialog.Title>
              </div>
              <div role="group" aria-label="Mood" className="my-4 grid grid-cols-5 gap-1">
                {MOODS.map(choice => (
                  <button type="button" key={choice} aria-pressed={choice === mood}
                    onClick={() => { setMood(choice); setPage('write'); hapticSelect(); }}
                    className={cn('group flex flex-col items-center justify-end gap-1 rounded-2xl px-1 py-2 text-[13px] font-bold focus-visible:outline-primary narrow:text-xs',
                      choice === mood ? 'bg-primary/10 text-primary ring-2 ring-inset ring-primary' : 'hover:bg-muted')}>
                    <MoodFace mood={choice} className="w-full max-w-16 motion-safe:transition-transform motion-safe:group-hover:-translate-y-1 motion-safe:group-active:scale-90" />
                    {choice}
                  </button>
                ))}
              </div>
              {privacy}
            </div>
          ) : (
            <>
              <div className="relative mx-auto flex min-h-16 w-full max-w-2xl shrink-0 items-center justify-center px-16">
                {mood && (
                  <button type="button" aria-label={page === 'tags' || typing ? 'Back to entry' : 'Change mood'}
                    disabled={saving} onClick={() => {
                      if (typing) textarea.current?.blur();
                      else setPage(page === 'tags' ? 'write' : 'choose');
                    }}
                    className="absolute left-4 grid size-11 place-items-center rounded-full bg-muted hover:bg-accent">
                    <ChevronLeft strokeWidth={2.5} />
                  </button>
                )}
                <Dialog.Title tabIndex={-1} ref={title} className="flex items-center gap-2 text-xl font-black tracking-tight outline-none">
                  {typing && mood && <MoodFace mood={mood} className="w-9" />}
                  {page === 'tags' ? 'All tags' : typing && mood ? mood : mood ? 'Mood check-in' : 'New note'}
                </Dialog.Title>
                {page !== 'tags' && !saving && <CloseButton onClick={dismiss} ariaLabel="Close entry" className="right-4 top-2.5 size-11" />}
              </div>
              <section ref={scroller} key={page} className={cn('mx-auto min-h-0 w-full max-w-2xl flex-1 overflow-y-auto overscroll-contain px-5 narrow:px-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-200',
                typing ? 'pb-2' : 'pb-4')}>
                {page === 'tags' ? (
                  <AllTags tags={tags} onChange={setTags} custom={options.custom} onEdit={setEditing} />
                ) : (
                  <fieldset disabled={saving} className={cn('min-w-0', typing && 'flex h-full min-h-28 flex-col')}>
                    {mood && (
                      <div className={typing ? 'hidden' : undefined}>
                        <div className="mb-5 mt-2 flex items-center gap-4 rounded-[20px] bg-[#e3f6df] px-5 py-4 text-[#193c27] dark:bg-[#193c32] dark:text-foreground">
                          <MoodFace mood={mood} className="w-20 shrink-0 narrow:w-16" />
                          <div>
                            <h3 className="text-2xl font-black tracking-tight">{mood}</h3>
                            <p className="text-sm font-medium leading-snug">Save now or add a little more.</p>
                          </div>
                        </div>
                        <QuickTags tags={tags} onChange={setTags} quick={options.quick} onEdit={setEditing}
                          onExpand={create => { setAddingTag(create); setPage('tags'); }} />
                      </div>
                    )}
                    <label className={cn('text-lg font-black tracking-tight', typing ? 'flex min-h-0 flex-1 flex-col' : 'mt-3 block')}>
                      <span className={typing ? 'sr-only' : undefined}>What’s on your mind?</span>
                      <textarea ref={textarea} dir="auto" value={text} maxLength={JOURNAL_TEXT_MAX}
                        onChange={(e) => setText(e.target.value)}
                        placeholder={mood ? 'Add a few words if you like…' : 'Write anything…'}
                        aria-label={mood ? 'Optional note' : 'Journal entry'}
                        rows={mood ? 4 : 10}
                        className={cn('block w-full resize-none rounded-2xl bg-muted/70 px-4 py-3 text-base font-medium leading-7 tracking-normal caret-primary outline-none placeholder:text-foreground/65 focus:ring-2 focus:ring-inset focus:ring-primary',
                          typing ? 'min-h-0 flex-1' : 'mt-2')} />
                    </label>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      {privacy}
                      <span className="text-xs font-semibold tabular-nums text-muted-foreground">{text.length} / {JOURNAL_TEXT_MAX}</span>
                    </div>
                  </fieldset>
                )}
              </section>
              <div className={cn('mx-auto w-full max-w-2xl shrink-0 border-t border-border/60 px-5 pt-3 narrow:px-4',
                inset ? 'pb-2' : 'pb-[calc(1.25rem+env(safe-area-inset-bottom))]')}>
                {page === 'tags' ? (
                  <button type="button" onClick={() => setPage('write')} className={primary}>
                    Done{tags.length ? ` (${tags.length})` : ''}
                  </button>
                ) : (
                  <>
                    <JournalReward mood={!!mood} text={text} />
                    {status === 'error' && <p role="alert" className="mb-2 text-sm font-bold text-red-700 dark:text-red-300">Couldn’t confirm your save. Please try again.</p>}
                    <button type="button" onClick={save} disabled={saving || (!mood && !text.trim())} className={primary}>
                      {saving ? 'Saving…' : 'Save to journal'}
                    </button>
                  </>
                )}
              </div>
            </>
          )}
          {editing && (
            <JournalTagEditor original={editing} selected={tags} options={options}
              onClose={() => setEditing(null)}
              onChange={(replacement, updated) => {
                setTags(current => changeJournalTag(current, editing, replacement));
                if (updated) {
                  setOptions(updated);
                  onSaved?.();
                }
                setEditing(null);
              }} />
          )}
        </Dialog.Content>
      </div>
    </Dialog.Portal>
  );
}
