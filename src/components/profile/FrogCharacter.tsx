import type { CSSProperties } from 'react';
import { FROG_TRAITS, type FrogTraits } from '@/lib/frogTraits';
import { rankedTraits, TRAIT_WORD } from '@/lib/profile/profile';
import { cn } from '@/lib/utils';
import { ProfileCard } from './ProfileCard';
import styles from './Profile.module.css';
import { useSeen } from './useSeen';

const PETAL: Record<string, string> = {
  curiosity: '#ffc24f',
  resilience: '#9aa0ff',
  compassion: '#ff8fb5',
  logic: '#6cc8f2',
  confidence: '#ff9d62',
  security: '#5fd3a4',
};
const FULL = 78;
const SEED = 26;

export function FrogCharacter({ traits, frogName }: { traits: FrogTraits; frogName: string }) {
  const { ref, seen } = useSeen<HTMLDivElement>();
  const ranked = rankedTraits(traits);
  if (!ranked.length) return null;
  const peak = ranked[0].value;
  const top = new Set(ranked.slice(0, 2).map((trait) => trait.id));
  const words = ranked.slice(0, 2).map((trait) => TRAIT_WORD[trait.id].toLowerCase());
  return (
    <ProfileCard title={`${frogName}’s character`}>
      <div ref={ref} data-seen={seen} className="px-4 pb-4 pt-3">
        <svg role="img" viewBox="-160 -122 320 244" className="mx-auto block w-full max-w-[340px]"
          aria-label={ranked.map((trait) => TRAIT_WORD[trait.id]).join(', ')}>
          <path d="M0 6L-14 97A92 92 0 1 1 14 97Z" fill="#4f8f3b" stroke="#2c5a2b" strokeWidth="3" strokeLinejoin="round" />
          <path d="M0 0L-14 91A92 92 0 1 1 14 91Z" fill="#a9dc5f" stroke="#2c5a2b" strokeWidth="3" strokeLinejoin="round" />
          <g stroke="#86c24a" strokeWidth="3" strokeLinecap="round">
            {[30, 90, 150, 210, 270, 330].map((turn) => <path key={turn} d="M0-50V-80" transform={`rotate(${turn})`} />)}
          </g>
          {FROG_TRAITS.map((trait, index) => {
            const value = Math.max(0, Number(traits[trait.id]) || 0);
            const length = SEED + (FULL - SEED) * (value / peak);
            const width = 13 + length * 0.17;
            return (
              <g key={trait.id} transform={`rotate(${index * 60})`}>
                <g className={styles.petal} style={{ '--delay': `${index * 70}ms` } as CSSProperties}>
                  <path d={`M0 0C${-width * 1.5} ${-length * 0.35} ${-width} ${-length * 0.85} 0 ${-length}C${width} ${-length * 0.85} ${width * 1.5} ${-length * 0.35} 0 0Z`}
                    fill={PETAL[trait.id]} stroke="#223b2d" strokeWidth="3" strokeLinejoin="round" />
                  <path d={`M0 ${-length * 0.4}V${-length * 0.78}`} stroke="#fff" strokeOpacity=".6" strokeWidth="4" strokeLinecap="round" />
                </g>
              </g>
            );
          })}
          <circle r="13" fill="#ffd257" stroke="#223b2d" strokeWidth="3" />
          <path d="M-5-4h.1M4-5h.1M0 4h.1" stroke="#d98a1b" strokeWidth="4" strokeLinecap="round" />
          {FROG_TRAITS.map((trait, index) => {
            const angle = (index * Math.PI) / 3;
            const x = Math.sin(angle) * 101;
            const y = -Math.cos(angle) * 107;
            return (
              <text key={trait.id} x={x} y={y + 5} textAnchor={Math.abs(x) < 1 ? 'middle' : x > 0 ? 'start' : 'end'}
                className={cn('text-[14px]', top.has(trait.id) ? 'fill-foreground font-black' : 'fill-muted-foreground font-bold')}>
                {TRAIT_WORD[trait.id]}
              </text>
            );
          })}
        </svg>
        <p className="mt-2 text-balance text-center text-[17px] font-black leading-snug tracking-tight">
          You raised a {words.length > 1 ? `${words[0]}, ${words[1]}` : words[0]} frog.
        </p>
        <p className="mt-1 text-balance text-center text-[13px] font-semibold leading-snug text-muted-foreground">
          Your answers after each journey shape the petals.
        </p>
      </div>
    </ProfileCard>
  );
}
