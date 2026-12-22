'use client';

import { create } from 'zustand';
import { getWidgetPinState } from './bridge';
import type { WidgetMoment } from './prompt';
import type { WidgetPinState } from './types';

interface WidgetPinStore {
  pinState: WidgetPinState;
  promptRequested: WidgetMoment | null;
  setPinState: (state: WidgetPinState) => void;
  refreshPinState: () => Promise<WidgetPinState>;
  requestPrompt: (moment?: WidgetMoment) => void;
  clearPromptRequest: () => void;
}

export const useWidgetPinStore = create<WidgetPinStore>((set) => ({
  pinState: 'unsupported',
  promptRequested: null,
  setPinState: (pinState) => set({ pinState }),
  refreshPinState: async () => {
    const pinState = await getWidgetPinState();
    set({ pinState });
    return pinState;
  },
  requestPrompt: (moment = 'menu') => set({ promptRequested: moment }),
  clearPromptRequest: () => set({ promptRequested: null }),
}));
