'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import { seasonPaletteVars } from '@/components/quests/season/SeasonCover';
import { DEFAULT_SEASON_PALETTE, readSeasonPalette, type SeasonPalette } from '@/lib/seasonPaletteCore';

const KEY = 'frogress:quests-palette';
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function useRememberPalette(palette: SeasonPalette, ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(palette));
    } catch {}
  }, [palette, ready]);
}

export function useLastPaletteVars() {
  const [palette, setPalette] = useState(DEFAULT_SEASON_PALETTE);
  useClientLayoutEffect(() => {
    try {
      const saved = readSeasonPalette(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
      if (saved) setPalette(saved);
    } catch {}
  }, []);
  return seasonPaletteVars(palette);
}
