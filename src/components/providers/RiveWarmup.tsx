'use client';

import { useEffect } from 'react';
import { warmFrogArtPack } from '@/lib/frogArt';
import { FROG_RIVE_ASSET_URL } from '@/lib/frogRiveUrl';
import { whenSettled } from '@/lib/settled';
import { warmPacks } from '@/lib/packs/packRenderer';
import {
  FLY_RIVE_ASSET_URL,
  GIFT_RIVE_ASSET_URL,
  MERCHANT_RIVE_ASSET_URL,
  preloadRiveAsset,
  warmRiveRuntime,
} from '@/lib/riveLoader';

export function RiveWarmup() {
  useEffect(() => {
    warmRiveRuntime();

    let cancelled = false;
    void Promise.all([preloadRiveAsset(FROG_RIVE_ASSET_URL), whenSettled()]).then(() => {
      if (cancelled) return;
      void warmFrogArtPack();
      warmPacks();
      preloadRiveAsset(GIFT_RIVE_ASSET_URL);
      preloadRiveAsset(FLY_RIVE_ASSET_URL);
      preloadRiveAsset(MERCHANT_RIVE_ASSET_URL);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
