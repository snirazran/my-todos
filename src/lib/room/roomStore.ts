import { create } from 'zustand';
import {
  DEFAULT_ROOM_LOOK,
  normalizeRoomLook,
  type RoomLook,
} from '@/lib/room/catalog';
import { ROOM_NIGHT_END_HOUR, ROOM_NIGHT_START_HOUR } from '@/lib/room/concept';

const LOOK_KEY = 'frogress.roomLook';
const LAMP_KEY = 'frogress.roomLampOn';
const SWAY_EVENT = 'frogress:room-sway';
const NIGHT_START_HOUR = ROOM_NIGHT_START_HOUR;
const NIGHT_END_HOUR = ROOM_NIGHT_END_HOUR;

type RoomStore = {
  look: RoomLook;
  hydrated: boolean;
  homeRoom: boolean;
  lampOn: boolean;
};

export const useRoomStore = create<RoomStore>(() => ({
  look: DEFAULT_ROOM_LOOK,
  hydrated: false,
  homeRoom: false,
  lampOn: true,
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
  let lampOn = true;
  try {
    lampOn = window.localStorage.getItem(LAMP_KEY) !== '0';
  } catch {
    lampOn = true;
  }
  useRoomStore.setState({ look, lampOn, hydrated: true });
}

let lastSyncedLamp: boolean | null = null;

function storeLamp(on: boolean) {
  useRoomStore.setState({ lampOn: on });
  try {
    window.localStorage.setItem(LAMP_KEY, on ? '1' : '0');
  } catch {
    return;
  }
}

export function syncRoomLamp(on: boolean) {
  if (lastSyncedLamp === on) return;
  lastSyncedLamp = on;
  storeLamp(on);
}

export function setRoomLampOn(on: boolean) {
  lastSyncedLamp = on;
  storeLamp(on);
  void fetch('/api/room', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lampOn: on }),
  }).catch(() => undefined);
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
