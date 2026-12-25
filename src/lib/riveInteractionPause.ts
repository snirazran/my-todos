import { create } from 'zustand';

/**
 * Global count of in-flight, perf-sensitive interactions (board scroll/pan,
 * card drag). While count > 0, ambient Rive playback is frozen so the main
 * thread is free for the interaction; playback resumes when it drops to 0.
 */
interface RiveInteractionPauseStore {
  count: number;
  covers: number;
  acquire: () => void;
  release: () => void;
  cover: () => void;
  uncover: () => void;
}

export const useRiveInteractionPause = create<RiveInteractionPauseStore>(
  (set) => ({
    count: 0,
    covers: 0,
    acquire: () => set((s) => ({ count: s.count + 1 })),
    release: () => set((s) => ({ count: Math.max(0, s.count - 1) })),
    cover: () => set((s) => ({ count: s.count + 1, covers: s.covers + 1 })),
    uncover: () =>
      set((s) => ({
        count: Math.max(0, s.count - 1),
        covers: Math.max(0, s.covers - 1),
      })),
  }),
);
