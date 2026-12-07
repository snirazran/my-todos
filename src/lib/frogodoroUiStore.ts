import { create } from 'zustand';

interface FrogodoroUiState {
  focusLauncherOpen: boolean;
  openFocusLauncher: () => void;
  closeFocusLauncher: () => void;
  // How many mounted pages are currently rendering the full Frogodoro UI
  // (pill + sheet) — Home and Planner. The global mini overlay only shows when
  // this is 0, so pages like Quests/Wardrobe still get a minimal timer +
  // completion popup without duplicating the pill on Home/Planner.
  fullTimerHosts: number;
  addFullTimerHost: () => void;
  removeFullTimerHost: () => void;
  // How many full Frogodoro sheets are currently open. The global completion
  // popup is suppressed while one is open, since that sheet shows its own Done.
  openSheets: number;
  addOpenSheet: () => void;
  removeOpenSheet: () => void;
  suppressedCompletionId: number | null;
  suppressCompletionPopup: (completionId: number) => void;
  // The focus wrap-up covers the whole screen; an open timer sheet steps out
  // from underneath it instead of sliding away on its own.
  wrapUpOpen: boolean;
  setWrapUpOpen: (open: boolean) => void;
  remoteEndId: number;
  markRemoteEnd: () => void;
}

// Deliberately NOT persisted — it's transient mount state.
export const useFrogodoroUiStore = create<FrogodoroUiState>((set) => ({
  focusLauncherOpen: false,
  openFocusLauncher: () => set({ focusLauncherOpen: true }),
  closeFocusLauncher: () => set({ focusLauncherOpen: false }),
  fullTimerHosts: 0,
  addFullTimerHost: () =>
    set((s) => ({ fullTimerHosts: s.fullTimerHosts + 1 })),
  removeFullTimerHost: () =>
    set((s) => ({ fullTimerHosts: Math.max(0, s.fullTimerHosts - 1) })),
  openSheets: 0,
  addOpenSheet: () => set((s) => ({ openSheets: s.openSheets + 1 })),
  removeOpenSheet: () =>
    set((s) => ({ openSheets: Math.max(0, s.openSheets - 1) })),
  suppressedCompletionId: null,
  suppressCompletionPopup: (completionId) =>
    set({ suppressedCompletionId: completionId }),
  wrapUpOpen: false,
  setWrapUpOpen: (open) => set({ wrapUpOpen: open }),
  remoteEndId: 0,
  markRemoteEnd: () => set((s) => ({ remoteEndId: s.remoteEndId + 1 })),
}));
