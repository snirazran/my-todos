'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AnimatePresence,
  motion,
  Reorder,
  useDragControls,
  type PanInfo,
} from 'framer-motion';
import { GripVertical, Plus, X } from 'lucide-react';
import Fly from '@/components/ui/fly';
import { hapticImpact, hapticSuccess, hapticTick } from '@/lib/haptics';
import { playSuccess, playStep } from '@/lib/catchSounds';
import { randomUUID } from '@/lib/uuid';
import {
  CHECKLIST_MAX_ITEMS,
  checklistBonus,
  normalizeChecklistRewards,
  type ChecklistItem,
} from '@/lib/checklist';
import { revealInScroller } from '@/lib/revealInScroller';

export type { ChecklistItem };
export { CHECKLIST_MAX_ITEMS };
export const CHECKLIST_ITEM_MAX = 120;

function stepWord(n: number) {
  return `${n} ${n === 1 ? 'step' : 'steps'}`;
}

function firstBonusLength(): number | null {
  for (let n = 1; n <= CHECKLIST_MAX_ITEMS; n++) {
    if (checklistBonus(n) > 0) return n;
  }
  return null;
}

export function checklistRewardHint(items: ChecklistItem[]): string | null {
  const total = items.length;
  if (total === 0) return null;
  const doneCount = items.filter((it) => it.done).length;
  const markers = items.flatMap((it, i) => (it.reward ? [i + 1] : []));
  if (markers.length === 0) {
    const need = firstBonusLength();
    if (!need || need <= total) return null;
    const remaining = need - total;
    return `Add ${remaining} more ${remaining === 1 ? 'step' : 'steps'} to unlock a bonus fly`;
  }
  const caught = markers.filter((m) => doneCount >= m).length;
  const next = markers.find((m) => doneCount < m);
  if (next === undefined) {
    return `Bonus caught · +${markers.length} ${markers.length === 1 ? 'fly' : 'flies'}`;
  }
  if (next === total) {
    return caught === 0
      ? `Check all ${total} steps for a bonus fly`
      : 'Finish all steps for your last bonus fly';
  }
  return `${stepWord(next - doneCount)} to ${caught === 0 ? 'a' : 'the next'} bonus fly`;
}

export function ChecklistRewardTrack({
  items,
  teach = false,
  className = '',
}: {
  items: ChecklistItem[];
  teach?: boolean;
  className?: string;
}) {
  const total = items.length;
  const doneCount = items.filter((it) => it.done).length;
  const markers = items.flatMap((it, i) => (it.reward ? [i + 1] : []));

  if (markers.length === 0) {
    const need = teach && total > 0 ? firstBonusLength() : null;
    if (!need || need <= total) return null;
    return (
      <div
        className={`flex items-center gap-2 rounded-xl bg-muted/50 px-3 py-2 text-[12px] font-bold text-muted-foreground ${className}`}
      >
        <FlyBadge caught={false} />
        Add {stepWord(need - total)} more to earn a bonus fly
      </div>
    );
  }

  const caught = markers.filter((m) => doneCount >= m).length;
  const next = markers.find((m) => doneCount < m);
  const allCaught = next === undefined;
  const left = next !== undefined ? next - doneCount : 0;
  const caption = allCaught
    ? `Bonus caught · +${markers.length} ${markers.length === 1 ? 'fly' : 'flies'}`
    : next === total
      ? caught === 0
        ? `Check all ${total} steps for a bonus fly`
        : `Finish all steps for your last bonus fly`
      : `${stepWord(left)} to ${caught === 0 ? 'a' : 'the next'} bonus fly`;

  return (
    <div
      role="group"
      aria-label={`${caught} of ${markers.length} bonus flies caught. ${caption}`}
      className={`rounded-xl px-3 pb-2.5 pt-2.5 transition-colors duration-300 ${
        allCaught ? 'bg-primary/10' : 'bg-primary/[0.05]'
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={caption}
            initial={{ y: 6, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -6, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className={`min-w-0 truncate text-[12px] font-bold md:text-[13px] ${
              allCaught ? 'text-primary' : 'text-foreground/70'
            }`}
          >
            {caption}
          </motion.span>
        </AnimatePresence>
        <span className="shrink-0 text-[12px] font-black tabular-nums text-muted-foreground">
          {doneCount}/{total}
        </span>
      </div>
      <div className="mt-2 flex items-center">
        <div className="relative -mr-2 h-2 flex-1 rounded-full bg-primary/15">
          <motion.span
            className="absolute inset-y-0 left-0 rounded-full bg-primary"
            initial={false}
            animate={{ width: `${(doneCount / total) * 100}%` }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          />
          {markers
            .filter((m) => m < total)
            .map((m) => (
              <span
                key={m}
                className="absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${(m / total) * 100}%` }}
              >
                <FlyBadge caught={doneCount >= m} />
              </span>
            ))}
        </div>
        {markers.includes(total) && (
          <span className="relative z-10">
            <FlyBadge caught={doneCount >= total} size="lg" />
          </span>
        )}
      </div>
    </div>
  );
}

function FlyBadge({
  caught,
  size = 'md',
}: {
  caught: boolean;
  size?: 'md' | 'lg';
}) {
  const box = size === 'lg' ? 34 : 26;
  const fly = size === 'lg' ? 28 : 22;
  return (
    <motion.span
      initial={false}
      animate={caught ? { scale: [1, 1.25, 1] } : { scale: 1 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className={`grid shrink-0 place-items-center rounded-full border-2 bg-background transition-[border-color,box-shadow] duration-300 ${
        caught
          ? 'border-primary shadow-[0_0_0_3px_hsl(var(--primary)/0.18)]'
          : 'border-primary/25'
      }`}
      style={{ width: box, height: box }}
    >
      <span
        className={`grid place-items-center transition-[opacity,filter] duration-300 ${
          caught ? 'opacity-100' : 'opacity-40 grayscale'
        }`}
        style={{ width: fly, height: fly }}
      >
        <Fly size={fly} y={-2} interactive={false} paused />
      </span>
    </motion.span>
  );
}

export function ChecklistCheckbox({
  checked,
  onToggle,
  size = 24,
  className = '',
  interactive = true,
}: {
  checked: boolean;
  onToggle: () => void;
  size?: number;
  className?: string;
  /** Render as plain art when an enclosing control owns the tap. */
  interactive?: boolean;
}) {
  const boxClassName = `relative grid shrink-0 touch-manipulation place-items-center ${className}`;
  const boxStyle = { width: size + 16, height: size + 16, margin: -8 };
  const art = (
      <motion.span
        initial={false}
        animate={checked ? { scale: [1, 1.15, 1] } : { scale: 1 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className={`grid place-items-center rounded-[30%] border-2 text-primary-foreground transition-colors duration-150 ${
          checked
            ? 'border-primary bg-primary'
            : 'border-muted-foreground/40 bg-transparent dark:border-input [@media(hover:hover)]:hover:border-primary/60'
        }`}
        style={{ width: size, height: size }}
      >
        <svg
          viewBox="0 0 16 16"
          fill="none"
          style={{ width: size * 0.68, height: size * 0.68 }}
        >
          <motion.path
            d="M2.8 8.6 L6.2 11.8 L13.2 4.4"
            stroke="currentColor"
            strokeWidth={2.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
            transition={{
              pathLength: { duration: 0.2, ease: 'easeOut' },
              opacity: { duration: 0.08 },
            }}
          />
        </svg>
      </motion.span>
  );

  if (!interactive) {
    return (
      <span aria-hidden className={boxClassName} style={boxStyle}>
        {art}
      </span>
    );
  }

  return (
    <motion.button
      type="button"
      onPointerDown={(e) => e.preventDefault()}
      onClick={onToggle}
      whileTap={{ scale: 0.82 }}
      aria-label={checked ? 'Mark not done' : 'Mark done'}
      aria-pressed={checked}
      className={boxClassName}
      style={boxStyle}
    >
      {art}
    </motion.button>
  );
}

const rowTransition = { duration: 0.22, ease: [0.32, 0.72, 0, 1] as const };

const TEXT_CLASS =
  'min-w-0 flex-1 resize-none overflow-hidden break-words bg-transparent py-[9px] text-[16px] leading-[22px] focus:outline-none sm:text-[15px]';

function autoSize(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

function useAutoSize() {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const resize = useCallback(() => autoSize(ref.current), []);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      resize();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [resize]);
  return { ref, resize };
}

interface ChecklistEditorProps {
  items: ChecklistItem[];
  onChange: (next: ChecklistItem[], opts: { persist: boolean }) => void;
  /** Item id to focus on mount, or 'new' for the add row. */
  autoFocus?: string | null;
  /** Classes for the root scroll container. */
  className?: string;
}

export function ChecklistEditor({
  items,
  onChange,
  autoFocus = null,
  className = '',
  hideRewardTrack = false,
}: ChecklistEditorProps & { hideRewardTrack?: boolean }) {
  // Synchronous source of truth: blur→click sequences fire before React
  // re-renders, so handlers must never read a stale render closure.
  const latestRef = useRef(items);
  useEffect(() => {
    latestRef.current = items;
  }, [items]);

  const inputRefs = useRef(new Map<string, HTMLTextAreaElement>());
  const addRef = useRef<HTMLTextAreaElement>(null);
  const pendingFocusRef = useRef<string | null>(autoFocus);

  useEffect(() => {
    const target = pendingFocusRef.current;
    if (!target) return;
    const el =
      target === 'new' ? addRef.current : inputRefs.current.get(target);
    if (!el) return;
    pendingFocusRef.current = null;
    el.focus({ preventScroll: true });
    const len = el.value.length;
    try {
      el.setSelectionRange(len, len);
    } catch {}
    revealInScroller(el);
  });

  const update = (
    updater: (cur: ChecklistItem[]) => ChecklistItem[],
    persist: boolean,
  ) => {
    const next = normalizeChecklistRewards(updater(latestRef.current));
    latestRef.current = next;
    onChange(next, { persist });
  };

  const toggle = (id: string) => {
    let becameDone = false;
    update((cur) => {
      const next = cur.map((it) =>
        it.id === id ? { ...it, done: !it.done } : it,
      );
      becameDone = next.find((it) => it.id === id)?.done ?? false;
      return next;
    }, true);
    if (becameDone && latestRef.current.every((it) => it.done)) {
      hapticSuccess();
      playSuccess();
    } else {
      hapticTick();
      if (becameDone) playStep();
    }
  };

  const setText = (id: string, text: string) =>
    update(
      (cur) => cur.map((it) => (it.id === id ? { ...it, text } : it)),
      false,
    );

  const commitText = () => update((cur) => cur, true);

  const remove = (id: string, refocus: boolean) => {
    const cur = latestRef.current;
    const idx = cur.findIndex((it) => it.id === id);
    if (refocus) {
      pendingFocusRef.current = idx > 0 ? cur[idx - 1].id : 'new';
    }
    inputRefs.current.delete(id);
    update((c) => c.filter((it) => it.id !== id), true);
  };

  const insertAfter = (id: string) => {
    if (latestRef.current.length >= CHECKLIST_MAX_ITEMS) {
      addRef.current?.focus();
      return;
    }
    const fresh = { id: randomUUID(), text: '', done: false };
    pendingFocusRef.current = fresh.id;
    update((cur) => {
      const idx = cur.findIndex((it) => it.id === id);
      const next = [...cur];
      next.splice(idx + 1, 0, fresh);
      return next;
    }, false);
  };

  const addFromDraft = () => {
    const el = addRef.current;
    const text = el?.value.trim().slice(0, CHECKLIST_ITEM_MAX) ?? '';
    if (!text || latestRef.current.length >= CHECKLIST_MAX_ITEMS) return false;
    update(
      (cur) => [...cur, { id: randomUUID(), text, done: false }],
      true,
    );
    if (el) {
      el.value = '';
      autoSize(el);
    }
    return true;
  };

  const atCap = items.length >= CHECKLIST_MAX_ITEMS;
  const rewardItems = useMemo(() => normalizeChecklistRewards(items), [items]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const autoScrollAt = (pointY: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const margin = 48;
    if (pointY < rect.top + margin) el.scrollTop -= 10;
    else if (pointY > rect.bottom - margin) el.scrollTop += 10;
  };

  return (
    <motion.div
      ref={scrollRef}
      layoutScroll
      className={`flex flex-col ${className}`}
    >
      {!hideRewardTrack && (
        <ChecklistRewardTrack items={rewardItems} teach className="mb-2" />
      )}
      <Reorder.Group
        as="div"
        axis="y"
        values={items}
        onReorder={(next: ChecklistItem[]) => update(() => next, false)}
        className="flex flex-col"
      >
        <AnimatePresence initial={false}>
          {items.map((it) => (
            <ChecklistRow
              key={it.id}
              item={it}
              onToggle={() => toggle(it.id)}
              onTextChange={(text) => setText(it.id, text)}
              onCommit={commitText}
              onRemove={(refocus) => remove(it.id, refocus)}
              onEnter={() => {
                if (!it.text.trim()) {
                  inputRefs.current.get(it.id)?.blur();
                  return;
                }
                commitText();
                insertAfter(it.id);
              }}
              registerInput={(el) => {
                if (el) inputRefs.current.set(it.id, el);
                else inputRefs.current.delete(it.id);
              }}
              onDragAt={autoScrollAt}
              onDrop={commitText}
              canDrag={items.length > 1}
            />
          ))}
        </AnimatePresence>
      </Reorder.Group>

      {!atCap && (
        <div className="flex min-h-[40px] items-start gap-3 rounded-xl px-2 transition-colors focus-within:bg-background/80">
          <span className="mt-[9px] grid h-[22px] w-[21px] shrink-0 place-items-center text-primary">
            <Plus className="h-[18px] w-[18px]" strokeWidth={2.5} />
          </span>
          <textarea
            ref={addRef}
            rows={1}
            defaultValue=""
            onInput={(e) => autoSize(e.currentTarget)}
            maxLength={CHECKLIST_ITEM_MAX}
            enterKeyHint="next"
            autoComplete="off"
            autoCorrect="on"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (!addFromDraft()) e.currentTarget.blur();
                else
                  requestAnimationFrame(() => {
                    if (addRef.current) revealInScroller(addRef.current);
                  });
              } else if (e.key === 'Escape') {
                e.currentTarget.blur();
              }
            }}
            onBlur={addFromDraft}
            placeholder="Add a step"
            className={`${TEXT_CLASS} text-foreground placeholder:font-medium placeholder:text-primary`}
          />
        </div>
      )}

      {atCap && (
        <p className="mt-2 px-2 text-[11px] font-bold text-muted-foreground">
          Maximum {CHECKLIST_MAX_ITEMS} steps reached.
        </p>
      )}
    </motion.div>
  );
}

function ChecklistRow({
  item,
  onToggle,
  onTextChange,
  onCommit,
  onRemove,
  onEnter,
  registerInput,
  onDragAt,
  onDrop,
  canDrag,
}: {
  item: ChecklistItem;
  onToggle: () => void;
  onTextChange: (text: string) => void;
  onCommit: () => void;
  onRemove: (refocus: boolean) => void;
  onEnter: () => void;
  registerInput: (el: HTMLTextAreaElement | null) => void;
  onDragAt: (pointY: number) => void;
  onDrop: () => void;
  canDrag: boolean;
}) {
  const focusTextRef = useRef<string | null>(null);
  const dragControls = useDragControls();
  const [dragging, setDragging] = useState(false);
  const { ref: textRef, resize } = useAutoSize();

  useLayoutEffect(resize, [item.text, resize]);

  return (
    <Reorder.Item
      as="div"
      value={item}
      dragListener={false}
      dragControls={dragControls}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={rowTransition}
      onDragStart={() => {
        setDragging(true);
        hapticImpact();
      }}
      onDrag={(_e: PointerEvent, info: PanInfo) => onDragAt(info.point.y)}
      onDragEnd={() => {
        setDragging(false);
        hapticTick();
        onDrop();
      }}
      className={`${dragging ? 'z-10' : 'overflow-hidden'}`}
    >
      <div
        className={`group flex min-h-[40px] items-start gap-3 rounded-xl px-2 transition-colors ${
          dragging
            ? 'bg-popover shadow-lg ring-1 ring-border/80'
            : 'focus-within:bg-background/80 [@media(hover:hover)]:hover:bg-background/50'
        }`}
      >
        <span className="grid h-10 shrink-0 place-items-center">
          <ChecklistCheckbox checked={item.done} onToggle={onToggle} size={21} />
        </span>
        <textarea
          ref={(el) => {
            textRef.current = el;
            registerInput(el);
          }}
          rows={1}
          value={item.text}
          maxLength={CHECKLIST_ITEM_MAX}
          enterKeyHint="next"
          autoComplete="off"
          autoCorrect="on"
          placeholder="Untitled step"
          onFocus={() => {
            focusTextRef.current = item.text;
          }}
          onChange={(e) => onTextChange(e.target.value)}
          onBlur={() => {
            if (!item.text.trim()) {
              onRemove(false);
              return;
            }
            if (focusTextRef.current !== item.text) onCommit();
            focusTextRef.current = null;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onEnter();
            } else if (e.key === 'Backspace' && item.text === '') {
              e.preventDefault();
              onRemove(true);
            } else if (e.key === 'Escape') {
              e.currentTarget.blur();
            }
          }}
          className={`${TEXT_CLASS} transition-colors duration-200 ${
            item.done
              ? 'text-foreground/65 line-through decoration-muted-foreground/50'
              : 'text-foreground'
          }`}
        />
        <button
          type="button"
          tabIndex={-1}
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => onRemove(false)}
          aria-label="Remove step"
          className="mt-1.5 shrink-0 rounded-lg p-1.5 text-muted-foreground/40 opacity-0 transition-all hover:text-rose-500 dark:hover:text-destructive focus-visible:opacity-100 group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
        {canDrag && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Reorder step"
            onPointerDown={(e) => {
              e.preventDefault();
              dragControls.start(e);
            }}
            className={`mt-1.5 shrink-0 touch-none rounded-lg p-1.5 transition-colors cursor-grab active:cursor-grabbing ${
              dragging
                ? 'text-foreground'
                : 'text-foreground/45 [@media(hover:hover)]:hover:text-foreground'
            }`}
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}
      </div>
    </Reorder.Item>
  );
}
