'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { PondScene } from '@/components/ui/friends/PondHero';
import type { FriendSummary } from '@/lib/friends/indices';
import { back, seg } from './art';
import { GradeBadge } from './GradeBadge';

const FRIENDS: FriendSummary[] = [
  { userId: 'maya', name: 'Maya', frogName: 'Pebble', indices: { skin: 1, hat: 3, body: 3, hand_item: 0 }, fliesToday: 12, tasksToday: 3, focusing: true, pinnedKeepsakeId: 'quiet-company', premium: true },
  { userId: 'noam', name: 'Noam', frogName: 'Moss', indices: { skin: 2, hat: 4, body: 0, hand_item: 3 }, fliesToday: 8, tasksToday: 2, pinnedKeepsakeId: 'seven-together' },
  { userId: 'alex', name: 'Alexandra', frogName: 'Sprout', indices: { skin: 0, hat: 1, body: 0, hand_item: 1 }, fliesToday: 0, tasksToday: 0 },
  { userId: 'leo', name: 'Leo', frogName: 'Puddle', indices: { skin: 1, hat: 0, body: 1, hand_item: 0 }, fliesToday: 4, tasksToday: 1 },
];
const LEVEL: Record<string, number> = { Maya: 21, Noam: 6, Leo: 9, Alexandra: 3 };
const LEFT: Record<string, number> = { Maya: 18 };

type Seat = { name: string; box: HTMLElement; plank: HTMLElement; sign: HTMLElement; status?: HTMLElement };

function readSeats(): Seat[] {
  return Array.from(document.querySelectorAll<HTMLElement>('button[aria-label^="Visit "]')).map((button) => {
    const sign = button.firstElementChild as HTMLElement;
    const [plank, status] = Array.from(sign.children) as HTMLElement[];
    return { name: button.getAttribute('aria-label')!.slice(6).split("'")[0], box: button.parentElement!, sign, plank, status };
  });
}

function Dome({ id, width, t, on, fit = 0.53 }: { id: string; width: number; t: number; on: number; fit?: number }) {
  const h = width * 1.125;
  const r = width * fit * on;
  const cx = width / 2, cy = h * (fit < 0.5 ? 0.61 : 0.57);
  const line = Math.max(1.8, width / 62);
  if (on <= 0) return null;
  return (
    <svg width={width} height={h} className="absolute inset-0 z-[5] overflow-visible" strokeLinecap="round" fill="none">
      <defs>
        <clipPath id={`${id}-w`}><path d={`M${cx - r * 1.2} ${h * 0.9}Q${cx - r / 2} ${h * 0.9 + Math.sin(t * 2) * 1.5} ${cx} ${h * 0.9}T${cx + r * 1.2} ${h * 0.9}V${h * 2}H${cx - r * 1.2}Z`} /></clipPath>
        <radialGradient id={`${id}-g`} cx=".4" cy=".3"><stop offset=".45" stopColor="#e9fffb" stopOpacity=".1" /><stop offset="1" stopColor="#baf6ee" stopOpacity=".46" /></radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill={`url(#${id}-g)`} stroke="#effffb" strokeWidth={line} />
      <circle cx={cx} cy={cy} r={r} fill="#2f8f95" fillOpacity=".5" clipPath={`url(#${id}-w)`} />
      <path d={`M${cx - r * 0.8} ${cy - r * 0.34}A${r * 0.87} ${r * 0.87} 0 0 1 ${cx - r * 0.42} ${cy - r * 0.76}`} stroke="#fff" strokeWidth={line * 2.4} />
      <circle cx={cx - r * 0.86} cy={cy - r * 0.1} r={line * 1.1} fill="#fff" />
      {[0, 1].map((i) => { const q = (t * 0.32 + i * 0.5) % 1; return <ellipse key={i} cx={cx} cy={h * 0.93} rx={r * (0.95 + q * 0.42)} ry={r * (0.2 + q * 0.12)} stroke="#d5fff5" strokeWidth={line * 0.8} opacity={(1 - q) * 0.75 * on} strokeDasharray={`${r * 0.9} ${r * 0.35}`} />; })}
      {[0, 1, 2].map((i) => { const q = (t * 0.28 + i * 0.37) % 1; return <circle key={i} cx={cx + r * (0.72 + 0.16 * i) + Math.sin(t * 2 + i) * 2} cy={cy + r * 0.3 - q * r * 1.5} r={(1.6 + i * 0.7) * (width / 90) * Math.min(1, q * 5)} fill="#eafffb" fillOpacity=".45" stroke="#fff" strokeWidth={line * 0.6} opacity={q > 0.75 ? (1 - q) * 4 : 1} />; })}
    </svg>
  );
}

export function PondCheck({ q, t = 0 }: { q: URLSearchParams; t?: number }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [scene, setScene] = useState(390);
  const n = (key: string, fallback = 0) => Number(q.get(key) ?? fallback);
  useEffect(() => {
    const timer = setInterval(() => {
      const next = readSeats();
      setHost(document.querySelector<HTMLElement>('[data-fly-hero]'));
      setSeats((old) => old.length === next.length && old.every((s, i) => s.box === next[i].box) ? old : next);
      setScene(window.innerWidth);
    }, 300);
    return () => clearInterval(timer);
  }, []);
  const film = q.has('film');
  const noam = film ? back(seg(t, 1.6, 2.3)) : q.has('noam') ? 1 : 0;
  useEffect(() => {
    for (const seat of seats) {
      seat.sign.parentElement!.style.zIndex = '20';
      if (scene >= 340) seat.plank.style.paddingRight = seat.box.offsetWidth < window.innerWidth * 0.26 ? '15px' : '22px';
      seat.box.style.translate = `0 ${LEFT[seat.name] || (seat.name === 'Noam' && noam > 0) ? (Math.sin(t * 1.7 + seat.name.length) * 1.8 + 1.5).toFixed(2) : 0}px`;
      if (seat.status && (LEFT[seat.name] || seat.name === 'Noam')) {
        const text = seat.status.querySelector('span');
        if (text) text.textContent = LEFT[seat.name] ? `${LEFT[seat.name]} min left` : noam > 0.5 ? '25 min left' : '2 today';
      }
    }
  });
  const size = Math.min(57, Math.round(scene * 0.146));
  const mine = q.has('me');
  return (
    <div className="relative h-full overflow-hidden [&_[data-fly-hero]_button]:z-10">
      <PondScene
        friends={noam > 0.5 ? FRIENDS.map((f) => f.userId === 'noam' ? { ...f, focusing: true } : f) : FRIENDS} indices={{ skin: n('skin'), hat: n('hat'), body: n('body'), hand_item: n('hand') }} premium={q.has('plus')}
        stickerPin={q.has('sticker') ? { id: 'x', sticker: 'hug', expiresAt: Date.now() + 9e6 } : undefined}
        keepsakes={[]} pinnedKeepsakeId={q.has('empty') ? null : 'quiet-company'} onOpenFriend={() => {}} onInvite={() => {}}
      />
      {host && createPortal(<>
        {mine && <Dome id="me" width={Math.round(scene * 0.52)} t={t} on={1} fit={0.46} />}
        <span className="absolute z-10" style={{ width: size, height: size, left: '13%', bottom: '-6%' }}><GradeBadge metric="focus_minutes" level={n('level', 4)} className="size-full" /></span>
      </>, host)}
      {seats.map((seat) => {
        const far = seat.box.offsetWidth < scene * 0.26;
        const px = far ? 27 : 33;
        const on = LEFT[seat.name] ? 1 : seat.name === 'Noam' ? noam : 0;
        return (
          <span key={seat.name}>
            {createPortal(<Dome id={seat.name} width={seat.box.offsetWidth} t={t} on={on} />, seat.box)}
            {scene >= 340 && createPortal(<span className="absolute z-10" style={{ top: far ? "50%" : "34%", width: px, height: px, right: -px * (seat.box.offsetLeft > scene / 2 ? 0.42 : 0.6), transform: 'translateY(-50%) rotate(6deg)' }}><GradeBadge metric="focus_minutes" level={LEVEL[seat.name] ?? 1} className="size-full" /></span>, seat.plank)}
          </span>
        );
      })}
    </div>
  );
}
