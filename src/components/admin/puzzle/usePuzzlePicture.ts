import { useEffect, useRef, useState } from 'react';
import { GALA_LOOK, lookKey, puzzleLook, type PuzzlePicture, type PuzzlePrizeView } from '@/lib/quests/puzzleEvent';
import { drawPuzzleFrog, squarePicture } from './frogPicture';
import { PUZZLE_API, request } from './puzzle';

const SETTLE_MS = 500;

async function makePicture(prizes: PuzzlePrizeView[], extra: { scene?: Blob; keep?: string }) {
  const form = new FormData();
  form.append('frog', await drawPuzzleFrog(puzzleLook(prizes)), 'frog');
  if (extra.scene) form.append('scene', extra.scene, 'scene');
  if (extra.keep) form.append('keep', extra.keep);
  return (await request<{ id: string }>(`${PUZZLE_API}/picture`, { method: 'POST', body: form })).id;
}

export function usePuzzlePicture({ prizes, ready, picture, onChange }: {
  prizes: PuzzlePrizeView[];
  ready: boolean;
  picture: PuzzlePicture | null;
  onChange: (picture: PuzzlePicture | null) => void;
}) {
  const [made, setMade] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const started = useRef(new Set<string>());
  const latest = useRef({ prizes, onChange });
  latest.current = { prizes, onChange };

  const look = lookKey(puzzleLook(prizes));
  const stale = ready && look !== (picture ? picture.look : GALA_LOOK);
  const keep = picture?.custom ? picture.id : '';
  const key = `${keep}|${look}`;
  const id = made[key];
  const error = failed[key];

  useEffect(() => {
    if (!stale || error || uploading) return;
    if (!keep && look === GALA_LOOK) return latest.current.onChange(null);
    if (id) return latest.current.onChange({ id, look, ...(keep && { custom: true }) });
    if (started.current.has(key)) return;
    const timer = window.setTimeout(() => {
      started.current.add(key);
      makePicture(latest.current.prizes, { keep })
        .then((next) => setMade((all) => ({ ...all, [key]: next })))
        .catch((problem) => setFailed((all) => ({
          ...all, [key]: problem instanceof Error ? problem.message : 'The picture could not be made',
        })))
        .finally(() => started.current.delete(key));
    }, SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [stale, error, uploading, keep, look, id, key]);

  return {
    busy: uploading || (stale && !error),
    error: uploadError || (stale ? error : ''),
    blocked: stale || uploading,
    retry: () => setFailed(({ [key]: _, ...rest }) => rest),
    upload: async (file: File) => {
      setUploading(true);
      setUploadError('');
      try {
        const next = await makePicture(prizes, { scene: await squarePicture(file) });
        latest.current.onChange({ id: next, look, custom: true });
      } catch (problem) {
        setUploadError(problem instanceof Error ? problem.message : 'The picture could not be uploaded');
      } finally {
        setUploading(false);
      }
    },
    automatic: () => picture && onChange({ id: picture.id, look: '' }),
  };
}
