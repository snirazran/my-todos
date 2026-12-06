import { create } from 'zustand';
import {
  DEFAULT_ROOM_LOOK,
  normalizeRoomLook,
  type RoomLook,
} from '@/lib/room/catalog';
import { ROOM_NIGHT_END_HOUR, ROOM_NIGHT_START_HOUR } from '@/lib/room/concept';

const LOOK_KEY = 'frogress.roomLook';
const SWAY_EVENT = 'frogress:room-sway';
const NIGHT_START_HOUR = ROOM_NIGHT_START_HOUR;
const NIGHT_END_HOUR = ROOM_NIGHT_END_HOUR;

type RoomStore = {
  look: RoomLook;
  hydrated: boolean;
  homeRoom: boolean;
};

export const useRoomStore = create<RoomStore>(() => ({
  look: DEFAULT_ROOM_LOOK,
  hydrated: false,
  homeRoom: false,
}));

export function hydrateRoomLook() {
  if (typeof window === 'undefined' || useRoomStore.getState().hydrated) return;
  let look = DEFAULT_ROOM_LOOK;
  try {
    const raw = window.localStorage.getItem(LOOK_KEY);
    if (raw) look = normalizeRoomLook(JSON.parse(raw));
  } catch {
    look = DEFAULT_ROOM_LOOK;
  }
  useRoomStore.setState({ look, hydrated: true });
}

export function setRoomLook(look: RoomLook) {
  const next = normalizeRoomLook(look);
  useRoomStore.setState({ look: next, hydrated: true });
  try {
    window.localStorage.setItem(LOOK_KEY, JSON.stringify(next));
  } catch {
    return;
  }
}

export function setHomeRoom(active: boolean) {
  if (useRoomStore.getState().homeRoom !== active) {
    useRoomStore.setState({ homeRoom: active });
  }
}

export function swayRoom() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(SWAY_EVENT));
}

export function onRoomSway(listener: () => void) {
  window.addEventListener(SWAY_EVENT, listener);
  return () => window.removeEventListener(SWAY_EVENT, listener);
}

export function isRoomNight(date = new Date()) {
  const hour = date.getHours();
  return hour >= NIGHT_START_HOUR || hour < NIGHT_END_HOUR;
}
