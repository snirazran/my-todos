import { create } from 'zustand';

export const useCompanionMeeting = create<{ owed: boolean; ready: boolean; asked: boolean; later: boolean }>(() => ({
  owed: false, ready: false, asked: false, later: false,
}));

export function askToMeet() {
  if (useCompanionMeeting.getState().ready) useCompanionMeeting.setState({ asked: true });
}

export function meetLater() {
  useCompanionMeeting.setState({ later: true });
  const back = () => {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', back);
    useCompanionMeeting.setState({ later: false });
  };
  document.addEventListener('visibilitychange', back);
}

export const FIRST_LIGHT = { x: 21, y: 47 };
export const HOVER = 9;
const COLUMN = 480;

export function lightSpot(width: number, height: number) {
  const column = Math.min(width, COLUMN);
  return { x: (width - column) / 2 + (FIRST_LIGHT.x / 100) * column, y: ((FIRST_LIGHT.y - HOVER) / 100) * height };
}
