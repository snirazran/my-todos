import type { Rarity } from '@/lib/skins/catalog';

export type WinLook = {
  light: string;
  main: string;
  deep: string;
  ink: string;
  paper: string;
  confetti: string[];
};

export const WIN_LOOK: Record<Rarity, WinLook> = {
  common: {
    light: '#ffffff', main: '#c3d0e0', deep: '#7c8ca3', ink: '#1f2b3d', paper: '#eef3f9',
    confetti: ['#ffffff', '#cbd5e1', '#93c5fd', '#fde68a'],
  },
  uncommon: {
    light: '#d3ffe9', main: '#34d399', deep: '#0b8f63', ink: '#05402f', paper: '#dcfbec',
    confetti: ['#34d399', '#a7f3d0', '#fef08a', '#ffffff'],
  },
  rare: {
    light: '#e2f6ff', main: '#38bdf8', deep: '#0878b5', ink: '#0b355a', paper: '#dcf3ff',
    confetti: ['#38bdf8', '#bae6fd', '#fde047', '#ffffff'],
  },
  epic: {
    light: '#f1eaff', main: '#a78bfa', deep: '#6335d6', ink: '#2c1266', paper: '#ebe4ff',
    confetti: ['#a78bfa', '#ddd6fe', '#f9a8d4', '#fde047'],
  },
  legendary: {
    light: '#fff7c9', main: '#ffb91f', deep: '#d96a0b', ink: '#662a06', paper: '#fff0c2',
    confetti: ['#ffb91f', '#fff1a8', '#fb7185', '#ffffff', '#f97316'],
  },
};

export const winVars = (rarity: Rarity) => {
  const look = WIN_LOOK[rarity] ?? WIN_LOOK.common;
  return {
    '--win-light': look.light,
    '--win-main': look.main,
    '--win-deep': look.deep,
    '--win-ink': look.ink,
    '--win-paper': look.paper,
  } as React.CSSProperties;
};
