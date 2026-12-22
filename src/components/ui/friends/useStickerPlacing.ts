import { useEffect, useRef, useState, type RefObject } from 'react';
import type { StickerPlace } from '@/lib/friends/gifts';
import { holdSticker, launchSticker } from '@/lib/friends/stickerFlight';
import { useSheetStore } from '@/lib/sheetStore';
import { useMomentStage } from './MomentStage';

export type PlacedSpots = Record<StickerPlace, boolean>;
export type StuckNodes = Partial<Record<StickerPlace, HTMLElement | null>>;

export function useStickerPlacing({ id, here, save, stuck }: {
  id: string; here: StickerPlace; stuck: RefObject<StuckNodes>;
  save: (place: StickerPlace, on: boolean) => Promise<unknown>;
}) {
  const { setBusy: setStageBusy, beforeLeave } = useMomentStage();
  const [placed, setPlaced] = useState<PlacedSpots>({ home: false, friends: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const launched = useRef(false);
  const isHere = placed[here];

  useEffect(() => () => {
    if (!launched.current) holdSticker();
  }, []);

  useEffect(() => {
    if (!isHere) return;
    beforeLeave.current = () => {
      const node = stuck.current[here];
      if (!node || useSheetStore.getState().count > 1) return;
      launched.current = true;
      launchSticker(id, node.getBoundingClientRect());
    };
    return () => { beforeLeave.current = null; };
  }, [isHere, here, id, stuck, beforeLeave]);

  async function toggle(place: StickerPlace) {
    if (busy) return;
    const on = !placed[place];
    const show = (value: boolean) => {
      setPlaced(current => ({ ...current, [place]: value }));
      if (place === here) holdSticker(value ? id : undefined);
    };
    setBusy(true);
    setStageBusy(true);
    setError('');
    show(on);
    try {
      await save(place, on);
    } catch (e) {
      show(!on);
      setError(e instanceof Error ? e.message : 'Could not place the sticker. Please try again.');
    } finally {
      setBusy(false);
      setStageBusy(false);
    }
  }

  return { placed, busy, error, setError, toggle };
}
