import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { HintGuideContext } from '@/lib/hints/guides';
import type { PlusFocus } from '@/lib/plus/rewards';
import { normalizeWeekStart, type WeekStartDay } from '@/lib/weekStart';

interface UIState {
  weekStartsOn: WeekStartDay;
  setWeekStartsOn: (day: WeekStartDay) => void;

  isWardrobeOpen: boolean;
  openWardrobe: () => void;
  closeWardrobe: () => void;
  toggleWardrobe: () => void;
  setWardrobeOpen: (open: boolean) => void;

  isQuestOnboardingOpen: boolean;
  openQuestOnboarding: () => void;
  closeQuestOnboarding: () => void;
  setQuestOnboardingOpen: (open: boolean) => void;

  isCinematicActive: boolean;
  setIsCinematicActive: (active: boolean) => void;

  isFirstRunGuided: boolean;
  setFirstRunGuided: (guided: boolean) => void;

  isDebugMode: boolean;
  setIsDebugMode: (debug: boolean) => void;

  isLoadingScreenVisible: boolean;
  setLoadingScreenVisible: (visible: boolean) => void;

  isPremiumModalOpen: boolean;
  premiumModalPlacement: string;
  premiumModalFocus?: PlusFocus;
  setPremiumModalOpen: (open: boolean, placement?: string, focus?: PlusFocus) => void;

  isFlyShopOpen: boolean;
  /** Flies the user is short by, when the shop is opened from a blocked
   *  purchase — lets the shop point at the pack that actually covers it. */
  flyShopNeed: number | null;
  /** Pack a campaign wants highlighted when the shop opens. */
  flyShopFocusPackId: string | null;
  flyShopTarget: { name: string; price: number } | null;
  openFlyShop: (need?: number, focusPackId?: string, target?: { name: string; price: number }) => void;
  closeFlyShop: () => void;
  setFlyShopOpen: (open: boolean) => void;

  isWardrobeStuck: boolean;
  setWardrobeStuck: (stuck: boolean) => void;

  wardrobeTab: string;
  setWardrobeTab: (tab: string) => void;
  lastWardrobeTab: string;
  setLastWardrobeTab: (tab: string) => void;

  activeHint: {
    guideId: string;
    beatIndex: number;
    runId: number;
    context?: HintGuideContext;
  } | null;
  startHintGuide: (guideId: string, context?: HintGuideContext) => void;
  advanceHintBeat: () => void;
  goToHintBeat: (beatIndex: number) => void;
  dismissHintGuide: () => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      weekStartsOn: 0 as WeekStartDay,
      setWeekStartsOn: (day: WeekStartDay) =>
        set({ weekStartsOn: normalizeWeekStart(day) }),

      isWardrobeOpen: false,
      openWardrobe: () => set({ isWardrobeOpen: true }),
      closeWardrobe: () => set({ isWardrobeOpen: false }),
      toggleWardrobe: () => set((state) => ({ isWardrobeOpen: !state.isWardrobeOpen })),
      setWardrobeOpen: (open: boolean) => set({ isWardrobeOpen: open }),

      isQuestOnboardingOpen: false,
      openQuestOnboarding: () => set({ isQuestOnboardingOpen: true }),
      closeQuestOnboarding: () => set({ isQuestOnboardingOpen: false }),
      setQuestOnboardingOpen: (open: boolean) => set({ isQuestOnboardingOpen: open }),

      isCinematicActive: false,
      setIsCinematicActive: (active: boolean) => set({ isCinematicActive: active }),

      isFirstRunGuided: false,
      setFirstRunGuided: (guided: boolean) => set({ isFirstRunGuided: guided }),

      isDebugMode: false,
      setIsDebugMode: (debug: boolean) => set({ isDebugMode: debug }),

      isLoadingScreenVisible: false,
      setLoadingScreenVisible: (visible: boolean) => set({ isLoadingScreenVisible: visible }),

      isPremiumModalOpen: false,
      premiumModalPlacement: 'unknown',
      setPremiumModalOpen: (open: boolean, placement = 'unknown', focus?: PlusFocus) =>
        set({ isPremiumModalOpen: open, ...(open ? { premiumModalPlacement: placement, premiumModalFocus: focus } : {}) }),

      isFlyShopOpen: false,
      flyShopNeed: null,
      flyShopFocusPackId: null,
      flyShopTarget: null,
      openFlyShop: (need, focusPackId, target) =>
        set({
          isFlyShopOpen: true,
          flyShopNeed: need && need > 0 ? need : null,
          flyShopFocusPackId: focusPackId ?? null,
          flyShopTarget: target ?? null,
        }),
      closeFlyShop: () =>
        set({ isFlyShopOpen: false, flyShopNeed: null, flyShopFocusPackId: null, flyShopTarget: null }),
      setFlyShopOpen: (open: boolean) =>
        set(
          open
            ? { isFlyShopOpen: true }
            : { isFlyShopOpen: false, flyShopNeed: null, flyShopFocusPackId: null, flyShopTarget: null },
        ),

      isWardrobeStuck: false,
      setWardrobeStuck: (stuck: boolean) => set({ isWardrobeStuck: stuck }),

      wardrobeTab: 'inventory',
      setWardrobeTab: (tab: string) => set({ wardrobeTab: tab }),
      lastWardrobeTab: 'inventory',
      setLastWardrobeTab: (tab: string) => set({ lastWardrobeTab: tab }),

      activeHint: null,
      startHintGuide: (guideId, context) =>
        set({
          activeHint: { guideId, beatIndex: 0, runId: Date.now(), context },
        }),
      advanceHintBeat: () =>
        set((state) =>
          state.activeHint
            ? {
                activeHint: {
                  ...state.activeHint,
                  beatIndex: state.activeHint.beatIndex + 1,
                },
              }
            : {},
        ),
      goToHintBeat: (beatIndex: number) =>
        set((state) =>
          state.activeHint
            ? { activeHint: { ...state.activeHint, beatIndex } }
            : {},
        ),
      dismissHintGuide: () => set({ activeHint: null }),
    }),
    {
      name: 'frogress-ui-storage',
      partialize: (state) => ({
        isDebugMode: state.isDebugMode,
        weekStartsOn: state.weekStartsOn,
      }),
    }
  )
);
