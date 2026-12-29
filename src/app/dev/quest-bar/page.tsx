'use client';

import { FrogEnergyDeck } from '@/components/adventure/FrogEnergyDeck';
import type { AdventurePhase, AdventureStatus } from '@/lib/adventure/adventure';

const NOW = Date.now();
const BASE: AdventureStatus = {
  enabled: true,
  phase: 'charging',
  energy: 0,
  max: 3,
  counted: [],
  day: '2026-12-13',
  tripDay: null,
  journey: 'train',
  startedAt: null,
  endsAt: null,
  boosts: 0,
  reward: 3,
  sendoff: 0,
  startSeen: true,
  returnSeen: false,
  talk: null,
  card: 0,
};
const DECKS: { name: string; phase: AdventurePhase; status: AdventureStatus; talk?: boolean }[] = [
  { name: 'Empty', phase: 'charging', status: BASE },
  { name: 'One task', phase: 'charging', status: { ...BASE, energy: 1 } },
  { name: 'Two tasks', phase: 'charging', status: { ...BASE, energy: 2 } },
  { name: 'Away', phase: 'away', status: { ...BASE, phase: 'away', energy: 3, startedAt: NOW - 3_600_000, endsAt: NOW + 3 * 3_600_000 + 12 * 60_000 } },
  { name: 'Arriving', phase: 'returning', status: { ...BASE, phase: 'returning', energy: 3, startedAt: NOW - 4 * 3_600_000, endsAt: NOW } },
  { name: 'Back, story waiting', phase: 'rested', status: { ...BASE, phase: 'rested', energy: 3 }, talk: true },
  { name: 'Back, done for today', phase: 'rested', status: { ...BASE, phase: 'rested', energy: 3 } },
];

const VARIANTS: { id: string; name: string; note: string }[] = [
  { id: 'a', name: 'A · Now', note: 'Thin still line' },
  { id: 'b', name: 'B · Soft gloss', note: 'Still, lighter top half' },
  { id: 'c', name: 'C · Cartoon shine', note: 'Still, short dash and a dot' },
  { id: 'd', name: 'D · Breathing', note: 'The line slowly glows and dims' },
  { id: 'e', name: 'E · Stream', note: 'Dashes drift slowly to the right' },
  { id: 'f', name: 'F · Drifting shine', note: 'The dash and dot glide along' },
];

const BARS = [
  { value: 54, target: 60 },
  { value: 22, target: 60 },
];

const CSS = `
.barlab-track { position: relative; height: 24px; border-radius: 9999px; overflow: hidden; background: hsl(var(--foreground) / 0.07); box-shadow: inset 0 1px 2px rgba(0,0,0,0.1); }
.barlab-fill { position: absolute; inset: 0 auto 0 0; border-radius: 9999px; overflow: hidden; background: hsl(var(--primary)); box-shadow: inset 0 -2px 0 rgba(0,0,0,0.12); }
.barlab-label { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding-top: 2px; font-size: 11.5px; font-weight: 900; color: hsl(var(--primary-foreground)); font-variant-numeric: tabular-nums; }
.barlab-shine { position: absolute; pointer-events: none; }

.barlab-a .barlab-shine { top: 2px; left: 8px; right: 8px; height: 2.5px; border-radius: 9999px; background: rgba(255,255,255,0.32); }

.barlab-b .barlab-shine { top: 2px; left: 3px; right: 3px; height: 46%; border-radius: 9999px; background: linear-gradient(to bottom, rgba(255,255,255,0.3), rgba(255,255,255,0.03)); }

.barlab-c .barlab-shine { top: 4px; left: 9px; width: 22px; height: 4px; border-radius: 9999px; background: rgba(255,255,255,0.6); }
.barlab-c .barlab-shine::after { content: ''; position: absolute; left: 27px; top: 0; width: 4px; height: 4px; border-radius: 9999px; background: rgba(255,255,255,0.6); }

.barlab-d .barlab-shine { top: 2px; left: 8px; right: 8px; height: 2.5px; border-radius: 9999px; background: rgba(255,255,255,0.7); animation: barlab-breathe 3.6s ease-in-out infinite; }
@keyframes barlab-breathe { 0%, 100% { opacity: 0.25; } 50% { opacity: 0.8; } }

.barlab-e .barlab-shine { top: 2px; left: 8px; right: 8px; height: 2.5px; border-radius: 9999px; background: repeating-linear-gradient(90deg, rgba(255,255,255,0.55) 0 10px, rgba(255,255,255,0) 10px 17px); background-size: 17px 100%; animation: barlab-stream 2.4s linear infinite; }
@keyframes barlab-stream { from { background-position: 0 0; } to { background-position: 17px 0; } }

.barlab-f .barlab-shine { top: 4px; left: 0; right: 0; height: 4px; animation: barlab-drift 7s linear infinite; }
.barlab-f .barlab-shine::before { content: ''; position: absolute; left: 0; top: 0; width: 22px; height: 4px; border-radius: 9999px; background: rgba(255,255,255,0.6); }
.barlab-f .barlab-shine::after { content: ''; position: absolute; left: 27px; top: 0; width: 4px; height: 4px; border-radius: 9999px; background: rgba(255,255,255,0.6); }
@keyframes barlab-drift { 0% { transform: translate3d(-34px, 0, 0); opacity: 0; } 8% { opacity: 1; } 90% { opacity: 1; } 100% { transform: translate3d(100%, 0, 0); opacity: 0; } }
`;

export default function QuestBarLab() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-6 px-5 py-10">
      <section className="mb-10">
        <h2 className="mb-3 text-[15px] font-black text-foreground">Energy ticket states</h2>
        <div className="flex flex-col gap-5 rounded-3xl bg-[#74a79b] p-4">
          {DECKS.map((deck) => (
            <div key={deck.name}>
              <p className="mb-1.5 text-[12px] font-bold text-white/90">{deck.name}</p>
              <FrogEnergyDeck
                status={deck.status}
                phase={deck.phase}
                now={NOW}
                onTalk={deck.talk ? () => undefined : undefined}
              />
            </div>
          ))}
        </div>
      </section>
      <style>{CSS}</style>
      <h1 className="text-2xl font-black text-foreground">Bar line options</h1>
      {VARIANTS.map((variant) => (
        <section
          key={variant.id}
          className={`barlab-${variant.id} flex flex-col gap-2.5 rounded-[18px] bg-card p-4 shadow-sm`}
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[15px] font-black text-foreground">{variant.name}</h2>
            <p className="text-[12.5px] font-semibold text-muted-foreground">{variant.note}</p>
          </div>
          {BARS.map((bar) => (
            <div key={bar.value} className="barlab-track">
              <div className="barlab-fill" style={{ width: `${(bar.value / bar.target) * 100}%` }}>
                <span className="barlab-shine" />
              </div>
              <span
                className="barlab-label"
                style={bar.value / bar.target < 0.5 ? { color: 'hsl(var(--foreground) / 0.55)' } : undefined}
              >
                {bar.value} / {bar.target}
              </span>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
