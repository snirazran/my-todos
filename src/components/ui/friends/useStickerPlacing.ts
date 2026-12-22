import { useEffect, useRef, useState, type RefObject } from 'react';
import type { StickerPlace } from '@/lib/friends/gifts';
import { holdSticker, launchSticker } from '@/lib/friends/stickerFlight';
import { useSheetStore } from '@/lib/sheetStore';
import { useMomentStage } from './MomentStage';

export function useStickerPlacing({ id, here, save, stuck }: {
  id: string; here: StickerPlace; stuck: RefObject<HTMLElement | null>;
  save: (place: StickerPlace, previous?: StickerPlace) => Promise<unknown>;
}) {
  const { setBusy: setStageBusy, beforeLeave } = useMomentStage();
  const [place, setPlace] = useState<StickerPlace>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const launched = useRef(false);

  useEffect(() => () => {
    if (!launched.current) holdSticker();
  }, []);

  useEffect(() => {
    if (place !== here) return;
    beforeLeave.current = () => {
      if (!stuck.current || useSheetStore.getState().count > 1) return;
      launched.current = true;
      launchSticker(id, stuck.current.getBoundingClientRect());
    };
    return () => { beforeLeave.current = null; };
  }, [place, here, id, stuck, beforeLeave]);

  async function stick(next: StickerPlace) {
    if (busy || next === place) return;
    const previous = place;
    setBusy(true);
    setStageBusy(true);
    setError('');
    setPlace(next);
    holdSticker(next === here ? id : undefined);
    try {
      await save(next, previous);
    } catch (e) {
      setPlace(previous);
      holdSticker(previous === here ? id : undefined);
      setError(e instanceof Error ? e.message : 'Could not place the sticker. Please try again.');
    } finally {
      setBusy(false);
      setStageBusy(false);
    }
  }

  return { place, busy, error, setError, stick };
}
