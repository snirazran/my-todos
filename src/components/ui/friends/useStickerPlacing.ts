import { useEffect, useRef, useState, type RefObject } from 'react';
import type { StickerPlace } from '@/lib/friends/gifts';
import { holdSticker, launchSticker } from '@/lib/friends/stickerFlight';
import { useSheetStore } from '@/lib/sheetStore';
import type { PlacedSpots } from './StickerSpots';

const SHEET_EXIT_MS = 280;

export function useStickerPlacing({ id, hero, here, save, onClose }: {
  id: string; hero: RefObject<HTMLElement | null>; here?: StickerPlace;
  save: (place: StickerPlace, on: boolean) => Promise<unknown>; onClose: () => void;
}) {
  const [placed, setPlaced] = useState<PlacedSpots>({ home: false, friends: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(true);
  const launched = useRef(false);

  useEffect(() => () => {
    if (!launched.current) holdSticker();
  }, []);

  async function toggle(place: StickerPlace) {
    if (busy) return;
    const on = !placed[place];
    setBusy(true);
    setError('');
    setPlaced(current => ({ ...current, [place]: on }));
    if (place === here) holdSticker(on ? id : undefined);
    try {
      await save(place, on);
    } catch (e) {
      setPlaced(current => ({ ...current, [place]: !on }));
      if (place === here) holdSticker(on ? undefined : id);
      setError(e instanceof Error ? e.message : 'Could not place the sticker. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function leave() {
    if (!open) return;
    setOpen(false);
    const covered = useSheetStore.getState().count > 1;
    if (here && placed[here] && hero.current && !covered) {
      launched.current = true;
      launchSticker(id, hero.current.getBoundingClientRect());
    }
    window.setTimeout(onClose, SHEET_EXIT_MS);
  }

  return { placed, busy, error, setError, toggle, open, leave };
}
