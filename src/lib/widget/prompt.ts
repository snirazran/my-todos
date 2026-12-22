'use client';

import type { WidgetPinState } from './types';

const STORAGE_KEY = 'frogress_widget_prompt';
const PLEDGE_ASK_KEY = 'frogress_widget_pledge_asks';
const DAY_MS = 24 * 60 * 60 * 1000;

const REST_BEFORE_ASK_DAYS = [0, 3, 7, 21];

export const TASK_COMPLETED_EVENT = 'frogress:task-completed';
export const PLEDGE_MADE_EVENT = 'frogress:pledge-made';

export type WidgetMoment = 'promise' | 'firstWin' | 'dayDone' | 'streakSaved' | 'menu';

function readPledgeAskedUids(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(PLEDGE_ASK_KEY) ?? '[]');
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

export function recordPledgeAsk(uid: string): void {
  try {
    const uids = readPledgeAskedUids().filter((id) => id !== uid);
    localStorage.setItem(PLEDGE_ASK_KEY, JSON.stringify([...uids, uid].slice(-20)));
  } catch {
    /* ignore */
  }
}

/** The pledge is its own ask, once per account, outside the ladder below. */
export function shouldAskAfterPledge(input: {
  pinState: WidgetPinState;
  uid: string;
}): boolean {
  if (!input.uid) return false;
  if (input.pinState !== 'available') return false;
  return !readPledgeAskedUids().includes(input.uid);
}

export function announcePledgeMade(): void {
  try {
    window.dispatchEvent(new Event(PLEDGE_MADE_EVENT));
  } catch {
    /* ignore */
  }
}

/** Called when a task is ticked, so the widget ask can wait for a real win. */
export function recordTaskCompleted(): void {
  try {
    window.dispatchEvent(new Event(TASK_COMPLETED_EVENT));
  } catch {
    /* ignore */
  }
}

type PromptState = {
  asks: number;
  lastAskAt: number;
  /** Set once the widget is confirmed on the home screen. */
  added: boolean;
};

const EMPTY: PromptState = { asks: 0, lastAskAt: 0, added: false };

export function readPromptState(): PromptState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    return { ...EMPTY, ...(JSON.parse(raw) as Partial<PromptState>) };
  } catch {
    return EMPTY;
  }
}

function write(next: PromptState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function recordPromptShown(): void {
  const state = readPromptState();
  write({ ...state, asks: state.asks + 1, lastAskAt: Date.now() });
}

export function recordWidgetAdded(): void {
  write({ ...readPromptState(), added: true });
}

/**
 * Uninvited asks: four at most, further apart each time, and only right after
 * something the widget would have helped with.
 */
export function shouldAskForWidget(input: {
  moment: Exclude<WidgetMoment, 'promise' | 'menu'>;
  pinState: WidgetPinState;
  now?: number;
}): boolean {
  if (input.pinState !== 'available') return false;
  const { asks, lastAskAt, added } = readPromptState();
  if (added || asks >= REST_BEFORE_ASK_DAYS.length) return false;
  if (input.moment === 'firstWin' && asks > 0) return false;
  return (input.now ?? Date.now()) - lastAskAt >= REST_BEFORE_ASK_DAYS[asks] * DAY_MS;
}
