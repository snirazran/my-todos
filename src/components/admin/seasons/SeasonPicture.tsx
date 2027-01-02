'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { ChevronDown, ImagePlus, Loader2, Move } from 'lucide-react';
import { PondButton } from '@/components/admin/kit';
import { paletteFromHex, seedsFromPicture } from '@/lib/seasonSeeds';
import { cn } from '@/lib/utils';
import type { SeasonFocus, SeasonImages, SizeKey } from './season';
import { PICTURE_TYPES } from './shrinkPicture';

const CENTER: SeasonFocus = { x: 50, y: 50 };
const SOFT_BELOW = 1920;

const SIZES: { key: SizeKey; label: string; hint: string }[] = [
  { key: 'mobile', label: 'Phone', hint: 'up to 767 px' },
  { key: 'tablet', label: 'Tablet', hint: 'from 768 px' },
  { key: 'web', label: 'Computer', hint: 'from 1280 px' },
  { key: 'webLarge', label: 'Large screen', hint: 'from 1920 px' },
];

function useFilePicker(onPick: (files: File[]) => void, multiple = false) {
  const ref = useRef<HTMLInputElement | null>(null);
  const input: ReactNode = (
    <input
      ref={ref}
      type="file"
      accept={PICTURE_TYPES}
      multiple={multiple}
      className="hidden"
      onChange={(event) => {
        const files = Array.from(event.target.files ?? []);
        event.target.value = '';
        if (files.length) onPick(files);
      }}
    />
  );
  return { open: () => ref.current?.click(), input };
}

export function PictureDrop({ src, uploading, locked, onPick, onRemove }: {
  src: string;
  uploading: boolean;
  locked: boolean;
  onPick: (files: File[]) => void;
  onRemove: () => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [size, setSize] = useState<{ src: string; width: number; height: number } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const picker = useFilePicker(onPick, true);
  const known = size?.src === src ? size : null;
  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        if (!locked) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const files = Array.from(event.dataTransfer.files);
        if (files.length && !locked) onPick(files);
      }}
      className={cn('rounded-[20px] transition', dragging && 'ring-4 ring-primary/40')}
    >
      {src ? (
        <div className="relative overflow-hidden rounded-[20px] bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt="Season picture"
            onLoad={(event) => setSize({ src, width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            className="max-h-64 w-full object-contain"
          />
          {uploading && (
            <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-black/60 py-2.5 text-[13px] font-black text-white">
              <Loader2 className="size-4 animate-spin" /> Uploading. You can keep working.
            </span>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={locked}
          onClick={picker.open}
          className="flex min-h-52 w-full flex-col items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-primary/40 bg-primary/5 p-6 text-center transition hover:bg-primary/10 disabled:opacity-50"
        >
          <ImagePlus className="size-9 text-primary" />
          <span className="text-[16px] font-black text-foreground">Drop the season picture here</span>
          <span className="max-w-sm text-[13px] font-medium leading-snug text-muted-foreground">
            One wide picture is enough for every screen. 2560 px wide or more looks sharp everywhere.
          </span>
        </button>
      )}
      {src && !locked && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <PondButton size="sm" onClick={picker.open} disabled={uploading}>Replace picture</PondButton>
          <PondButton
            size="sm"
            variant={confirming ? 'danger' : 'ghost'}
            disabled={uploading}
            onClick={() => {
              setConfirming(!confirming);
              if (confirming) onRemove();
            }}
          >
            {confirming ? 'Yes, remove it' : 'Remove'}
          </PondButton>
          {known && (
            <p className={cn('text-[12.5px] font-medium', known.width < SOFT_BELOW ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground')}>
              {known.width < SOFT_BELOW
                ? `Only ${known.width} px wide, so it can look soft on computers. 2560 px or more is best.`
                : `${known.width} × ${known.height}, sharp on every screen.`}
            </p>
          )}
        </div>
      )}
      {picker.input}
    </div>
  );
}

function Crop({ src, label, ratio, focus, disabled, onChange, onDone, children }: {
  src: string;
  label: string;
  ratio: number;
  focus: SeasonFocus;
  disabled: boolean;
  onChange: (focus: SeasonFocus) => void;
  onDone: (focus: SeasonFocus) => void;
  children?: ReactNode;
}) {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const drag = useRef<{ x: number; y: number; from: SeasonFocus; last: SeasonFocus } | null>(null);
  const [axis, setAxis] = useState<'x' | 'y' | null>(null);

  const spare = () => {
    const image = imageRef.current;
    if (!image?.naturalWidth) return { x: 0, y: 0 };
    const scale = Math.max(image.clientWidth / image.naturalWidth, image.clientHeight / image.naturalHeight);
    return {
      x: image.naturalWidth * scale - image.clientWidth,
      y: image.naturalHeight * scale - image.clientHeight,
    };
  };
  const clamp = (value: number) => Math.min(100, Math.max(0, value));

  const move = (event: PointerEvent) => {
    const start = drag.current;
    if (!start) return;
    const room = spare();
    start.last = {
      x: room.x > 1 ? clamp(start.from.x - ((event.clientX - start.x) / room.x) * 100) : start.from.x,
      y: room.y > 1 ? clamp(start.from.y - ((event.clientY - start.y) / room.y) * 100) : start.from.y,
    };
    onChange(start.last);
  };
  const stop = () => {
    const start = drag.current;
    drag.current = null;
    if (start && (start.last.x !== start.from.x || start.last.y !== start.from.y)) onDone(start.last);
  };
  const nudge = (event: KeyboardEvent) => {
    const step = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = { x: clamp(focus.x + step[0]), y: clamp(focus.y + step[1]) };
    onChange(next);
    onDone(next);
  };

  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-[12.5px] font-black text-muted-foreground">{label}</p>
      <div
        role="group"
        tabIndex={disabled ? -1 : 0}
        aria-label={`${label}: drag, or use the arrow keys, to choose what stays in view`}
        onKeyDown={disabled ? undefined : nudge}
        onPointerDown={(event) => {
          if (disabled) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, y: event.clientY, from: focus, last: focus };
        }}
        onPointerMove={move}
        onPointerUp={stop}
        onPointerCancel={stop}
        className={cn(
          'relative w-full overflow-hidden rounded-2xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          !disabled && axis && 'cursor-grab touch-none active:cursor-grabbing',
        )}
        style={{ aspectRatio: ratio }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imageRef}
          src={src}
          alt=""
          draggable={false}
          onLoad={() => {
            const room = spare();
            setAxis(room.x < 1 && room.y < 1 ? null : room.x > room.y ? 'x' : 'y');
          }}
          className="size-full select-none object-cover"
          style={{ objectPosition: `${focus.x}% ${focus.y}%` }}
        />
        {children}
        {axis && !disabled && (
          <span className="pointer-events-none absolute bottom-2 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-lg bg-black/60 px-2 py-1 text-[11.5px] font-black text-white">
            <Move className="size-3.5" /> {axis === 'x' ? 'Drag left or right' : 'Drag up or down'}
          </span>
        )}
      </div>
    </div>
  );
}

export function PictureFit({ src, phoneSrc, focus, disabled, onChange, onDone }: {
  src: string;
  phoneSrc: string;
  focus: SeasonFocus | null;
  disabled: boolean;
  onChange: (focus: SeasonFocus) => void;
  onDone: (focus: SeasonFocus) => void;
}) {
  const shared = { focus: focus ?? CENTER, disabled, onChange, onDone };
  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)]">
      <Crop {...shared} src={phoneSrc} label="On a phone" ratio={393 / 242} />
      <Crop {...shared} src={src} label="On a computer" ratio={1440 / 208} />
    </div>
  );
}

export function SeasonColors({ src, value, disabled, onPick }: {
  src: string;
  value: string | null;
  disabled: boolean;
  onPick: (seed: string) => void;
}) {
  const [found, setFound] = useState<{ src: string; seeds: string[] } | null>(null);
  useEffect(() => {
    let stale = false;
    seedsFromPicture(src)
      .then((seeds) => !stale && setFound({ src, seeds }))
      .catch(() => !stale && setFound({ src, seeds: [] }));
    return () => {
      stale = true;
    };
  }, [src]);
  const seeds = found?.src === src ? found.seeds : [];
  const chosen = value ?? seeds[0] ?? null;
  const own = chosen && !seeds.includes(chosen) ? chosen : null;
  return (
    <div role="radiogroup" aria-label="Season colour" className="flex flex-wrap items-center gap-2.5">
      {[...seeds, ...(own ? [own] : [])].map((seed, index) => {
        const palette = paletteFromHex(seed);
        const active = seed === chosen;
        return (
          <button
            key={seed}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={index === 0 ? 'Main colour of the picture' : seed === own ? 'Your own colour' : `Colour ${index + 1} from the picture`}
            disabled={disabled}
            onClick={() => !active && onPick(seed)}
            className={cn(
              'flex h-14 w-[4.5rem] flex-col overflow-hidden rounded-2xl ring-offset-2 ring-offset-card transition disabled:opacity-50',
              active ? 'ring-[3px] ring-foreground' : 'hover:scale-105',
            )}
          >
            <span className="w-full flex-[1.1]" style={{ background: palette.band }} />
            <span className="flex w-full flex-1">
              <span className="flex-1" style={{ background: palette.accent }} />
              <span className="flex-1" style={{ background: palette.fill }} />
            </span>
          </button>
        );
      })}
      <label className={cn('relative inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-border px-3.5 text-[13px] font-black text-foreground transition hover:bg-muted', disabled && 'pointer-events-none opacity-50')}>
        Other colour
        <input
          type="color"
          value={chosen ?? '#58a83f'}
          disabled={disabled}
          onChange={(event) => onPick(event.target.value)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

function SizeSlot({ label, hint, value, busy, disabled, onPick, onRemove }: {
  label: string;
  hint: string;
  value: string;
  busy: boolean;
  disabled: boolean;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  const picker = useFilePicker((files) => onPick(files[0]));
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/70 p-2.5">
      <span className="grid h-14 w-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted text-muted-foreground">
        {busy ? <Loader2 className="size-5 animate-spin" /> : value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="size-full object-cover" />
        ) : <ImagePlus className="size-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-black text-foreground">{label}</p>
        <p className="text-[12px] font-medium text-muted-foreground">{hint}</p>
      </div>
      <PondButton size="sm" variant="secondary" disabled={disabled} onClick={picker.open}>{value ? 'Replace' : 'Add'}</PondButton>
      {value && <PondButton size="sm" variant="ghost" disabled={disabled} onClick={onRemove}>Remove</PondButton>}
      {picker.input}
    </div>
  );
}

export function PicturePerScreen({ images, busySize, disabled, onPick, onRemove }: {
  images: SeasonImages;
  busySize: SizeKey | null;
  disabled: boolean;
  onPick: (size: SizeKey, file: File) => void;
  onRemove: (size: SizeKey) => void;
}) {
  return (
    <details className="group">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-[13px] font-black text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
        <ChevronDown className="size-4 transition group-open:rotate-180" />
        Use a different picture on one screen size
      </summary>
      <div className="mt-2 grid gap-2.5 xl:grid-cols-2">
        {SIZES.map(({ key, label, hint }) => (
          <SizeSlot
            key={key}
            label={label}
            hint={hint}
            value={images[key]}
            busy={busySize === key}
            disabled={disabled}
            onPick={(file) => onPick(key, file)}
            onRemove={() => onRemove(key)}
          />
        ))}
      </div>
    </details>
  );
}
