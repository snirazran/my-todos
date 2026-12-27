'use client';

import type { CSSProperties } from 'react';
import { Clouds, PAD_SRC } from '@/components/ui/friends/Lake';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import type { ItemDef } from '@/lib/skins/catalog';
import type { FrogStampIndices } from '@/lib/frogStampEngine';
import type { QuestSeasonView } from '@/lib/quests/seasons';
import { useSeasonPalette, type SeasonPalette } from '@/lib/seasonPalette';
import { DEFAULT_SEASON_PALETTE, paletteFromSeed } from '@/lib/seasonPaletteCore';
import { cn } from '@/lib/utils';
import styles from './SeasonCover.module.css';

type SeasonImages = QuestSeasonView['images'];
type CoverSeason = Pick<QuestSeasonView, 'images' | 'focus' | 'startsAt' | 'set' | 'rewardsByTier'>;

const SCENES = {
  pond: { phone: '/lake/scene.webp', wide: '/lake/wide.webp', pad: PAD_SRC, palette: DEFAULT_SEASON_PALETTE },
  winter: { phone: '/lake/scene-winter.webp', wide: '/lake/wide-winter.webp', pad: '/lake/pad-winter.webp', palette: paletteFromSeed(0xff2f7fb8) },
};

function seasonScene(startsAt?: string) {
  const month = startsAt ? new Date(startsAt).getUTCMonth() : NaN;
  return month === 11 || month === 0 || month === 1 ? SCENES.winter : SCENES.pond;
}

export function seasonCoverSrc(images?: SeasonImages | null) {
  return images?.mobile || images?.tablet || images?.web || images?.webLarge || null;
}

export function useSeasonCoverPalette(season?: Pick<QuestSeasonView, 'images' | 'palette' | 'startsAt'> | null): SeasonPalette {
  const src = seasonCoverSrc(season?.images);
  const palette = useSeasonPalette(src, season?.palette);
  return season && !src ? seasonScene(season.startsAt).palette : palette;
}

export function seasonPaletteVars(palette: SeasonPalette): CSSProperties {
  return {
    '--season-band': palette.band,
    '--season-band-lip': palette.bandLip,
    '--season-accent': palette.accent,
    '--season-accent-lip': palette.accentLip,
    '--season-on-accent': palette.onAccent,
    '--season-soft': palette.soft,
    '--season-soft-text': palette.softText,
    '--season-soft-text-dark': palette.softTextDark,
    '--season-tint': palette.tint,
    '--season-fill': palette.fill,
    '--season-fill-strong': palette.fillStrong,
    '--season-on-fill': palette.onFill,
  } as CSSProperties;
}

export function hasSeasonCover(images?: SeasonImages | null) {
  if (!images) return false;
  return !!(images.mobile || images.tablet || images.web || images.webLarge);
}

export function SeasonCoverImage({
  images,
  focus,
  alt,
  className,
}: {
  images: SeasonImages;
  focus?: QuestSeasonView['focus'];
  alt: string;
  className?: string;
}) {
  const fallback =
    images.web || images.webLarge || images.tablet || images.mobile || '';
  if (!fallback) return null;
  return (
    <picture>
      {images.webLarge && (
        <source media="(min-width: 1920px)" srcSet={images.webLarge} />
      )}
      {images.web && <source media="(min-width: 1280px)" srcSet={images.web} />}
      {images.tablet && (
        <source media="(min-width: 768px)" srcSet={images.tablet} />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={images.mobile || fallback}
        alt={alt}
        width={1920}
        height={480}
        className={className}
        style={focus ? { objectPosition: `${focus.x}% ${focus.y}%` } : undefined}
      />
    </picture>
  );
}

function seasonLooks(season: CoverSeason, catalog: Record<string, ItemDef>): FrogStampIndices[] {
  const { heroId = null, ids = [] } = season.set ?? {};
  const prizes = season.rewardsByTier
    .flatMap((row) => [...row.premiumRewards, ...row.freeRewards])
    .flatMap((reward) => (reward.type === 'ITEM' && reward.itemId ? [reward.itemId] : []));
  const items = Array.from(new Set([...(heroId ? [heroId] : []), ...ids, ...prizes]))
    .flatMap((id) => (catalog[id] ? [catalog[id]] : []));
  const pick = (slot: ItemDef['slot'], turn: number) => items.filter((item) => item.slot === slot)[turn]?.riveIndex ?? 0;
  return [0, 1].map((turn) => ({
    skin: pick('skin', turn),
    hat: pick('hat', turn),
    body: pick('body', turn),
    hand_item: pick('hand_item', turn),
  }));
}

function SeasonScene({ season, rewardCatalog, padsAt }: {
  season: CoverSeason;
  rewardCatalog: Record<string, ItemDef>;
  padsAt: string;
}) {
  const scene = seasonScene(season.startsAt);
  return (
    <div aria-hidden className={styles.stage} style={{ '--pads-at': padsAt } as CSSProperties}>
      <div className={styles.scene}>
        <picture>
          <source media="(min-width: 768px)" srcSet={scene.wide} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={scene.phone} alt="" draggable={false} className="absolute inset-0 size-full max-w-none select-none" />
        </picture>
        <Clouds />
        {seasonLooks(season, rewardCatalog).map((indices, i) => (
          <span key={i} className={styles.frog} data-side={i}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={scene.pad} alt="" draggable={false} className={styles.pad} />
            <FrogSnapshot indices={indices} width="100%" height="100%" />
          </span>
        ))}
      </div>
      {scene === SCENES.winter && (
        <span className={styles.snow}>
          {Array.from({ length: 14 }, (_, i) => (
            <i key={i} style={{
              left: `${(i * 37 + 5) % 100}%`,
              width: 3 + (i % 3) * 1.5,
              animationDuration: `${7 + (i % 5) * 1.3}s`,
              animationDelay: `${-((i * 53) % 90) / 10}s`,
            }} />
          ))}
        </span>
      )}
    </div>
  );
}

export function SeasonCover({ season, rewardCatalog, padsAt = '4rem', alt = '', className }: {
  season: CoverSeason;
  rewardCatalog: Record<string, ItemDef>;
  padsAt?: string;
  alt?: string;
  className?: string;
}) {
  return (
    <div className={cn('absolute inset-0 overflow-hidden', className)}>
      {hasSeasonCover(season.images)
        ? <SeasonCoverImage images={season.images} focus={season.focus} alt={alt} className="size-full object-cover" />
        : <SeasonScene season={season} rewardCatalog={rewardCatalog} padsAt={padsAt} />}
    </div>
  );
}
