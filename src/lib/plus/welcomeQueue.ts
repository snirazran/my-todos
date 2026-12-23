import { create } from 'zustand';

export const usePlusWelcomeQueue = create<{ pending: boolean }>(() => ({ pending: false }));

export function setPlusWelcomePending(pending: boolean) {
  usePlusWelcomeQueue.setState({ pending });
}
