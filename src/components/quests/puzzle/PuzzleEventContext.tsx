import { createContext, useContext } from 'react';
import { GALA_VIEW, pictureUrl } from '@/lib/quests/puzzleEvent';

export const PuzzleEventContext = createContext(GALA_VIEW);

export function usePuzzleEvent() {
  const event = useContext(PuzzleEventContext);
  return { ...event, url: (file: string) => pictureUrl(event.picture, file) };
}
