import type { CSSProperties, ReactNode, Ref } from 'react';
import { Loader2 } from 'lucide-react';
import type { Rarity } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import styles from './Win.module.css';

type Palette = { top: string; bottom: string; lip: string; glow: string; ink?: string };

const PALETTE: Record<Rarity | 'gold', Palette> = {
  common: { top: '#4ade80', bottom: '#16a34a', lip: '#166534', glow: 'rgba(74,222,128,0.55)' },
  uncommon: { top: '#34d399', bottom: '#059669', lip: '#065f46', glow: 'rgba(52,211,153,0.55)' },
  rare: { top: '#38bdf8', bottom: '#0284c7', lip: '#075985', glow: 'rgba(56,189,248,0.6)' },
  epic: { top: '#a78bfa', bottom: '#7c3aed', lip: '#4c1d95', glow: 'rgba(167,139,250,0.6)' },
  legendary: { top: '#fcd34d', bottom: '#ea580c', lip: '#9a3412', glow: 'rgba(251,191,36,0.65)' },
  gold: { top: '#ffe985', bottom: '#ffbe2e', lip: '#b9720a', glow: 'rgba(255,221,120,0.5)', ink: '#5a2f04' },
};

export function WinPrimary({
  look,
  busy,
  busyLabel,
  disabled,
  onClick,
  children,
  ref,
}: {
  look: Rarity | 'gold';
  busy?: boolean;
  busyLabel?: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}) {
  const palette = PALETTE[look] ?? PALETTE.common;
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-busy={busy || undefined}
      className={cn('gift-open-btn group relative w-full pb-1.5 text-white outline-none disabled:cursor-not-allowed', styles.primary)}
      style={
        {
          '--gift-top': palette.top,
          '--gift-bottom': palette.bottom,
          '--gift-lip': palette.lip,
          '--gift-glow': palette.glow,
          color: palette.ink,
        } as CSSProperties
      }
    >
      <span aria-hidden className="gift-open-halo" />
      <span aria-hidden className="gift-open-lip" />
      <span className={cn('gift-open-face', styles.primaryFace)} data-ink={palette.ink ? '' : undefined}>
        <span aria-hidden className="gift-open-shine" />
        {busy ? <Loader2 className="relative h-6 w-6 animate-spin" strokeWidth={2.75} /> : null}
        <span className="relative">{busy ? busyLabel : children}</span>
      </span>
    </button>
  );
}

export function WinSecondary({
  icon,
  disabled,
  onClick,
  children,
  className,
  ...rest
}: {
  icon?: ReactNode;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
  'aria-label'?: string;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cn(styles.secondary, className)} {...rest}>
      {icon}
      <span className="truncate">{children}</span>
    </button>
  );
}
