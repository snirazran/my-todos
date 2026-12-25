import styles from './PackArt.module.css';

export type PackMood = 'calm' | 'eager';
type Guest = { mood: PackMood; seen: boolean; last: number };

const FIRST_MS = 900;
const IDLE_MS = 2300;
const HOP_MS = { calm: 860, eager: 940 };
const ROUND_MS = { calm: 4600, eager: 3000 };
const LEAST_MS = { calm: 2300, eager: 1150 };
const SHINE_MS = 760;

const HOP: Record<PackMood, Keyframe[]> = {
  calm: [
    { transform: 'none', easing: 'ease-out' },
    { transform: 'scale(1.05, 0.94)', offset: 0.13, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
    { transform: 'translateY(-4%) rotate(-5deg) scale(0.99, 1.03)', offset: 0.32, easing: 'ease-in-out' },
    { transform: 'translateY(-3%) rotate(5deg)', offset: 0.5, easing: 'ease-in' },
    { transform: 'rotate(-3deg) scale(1.03, 0.97)', offset: 0.66, easing: 'ease-in-out' },
    { transform: 'rotate(1.5deg)', offset: 0.82, easing: 'ease-in-out' },
    { transform: 'none' },
  ],
  eager: [
    { transform: 'none', easing: 'ease-out' },
    { transform: 'scale(1.09, 0.88)', offset: 0.13, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
    { transform: 'translateY(-11%) rotate(-8deg) scale(0.97, 1.06)', offset: 0.32, easing: 'ease-in-out' },
    { transform: 'translateY(-8%) rotate(8deg)', offset: 0.48, easing: 'ease-in' },
    { transform: 'rotate(-5deg) scale(1.06, 0.94)', offset: 0.64, easing: 'ease-in-out' },
    { transform: 'rotate(3deg) scale(0.98, 1.02)', offset: 0.8, easing: 'ease-in-out' },
    { transform: 'none' },
  ],
};

const guests = new Map<HTMLElement, Guest>();
let watcher: IntersectionObserver | null = null;
let timer = 0;

function reachable(node: HTMLElement) {
  const { left, top, width, height } = node.getBoundingClientRect();
  const hit = document.elementFromPoint(left + width / 2, top + height / 2);
  return !!hit && (node.contains(hit) || hit.contains(node) || !!hit.closest('button, a')?.parentElement?.contains(node));
}

function hop(node: HTMLElement, mood: PackMood) {
  node.animate(HOP[mood], { duration: HOP_MS[mood] });
  const foil = document.createElement('span');
  const shine = document.createElement('span');
  foil.className = styles.foil;
  shine.className = styles.shine;
  foil.setAttribute('aria-hidden', 'true');
  foil.append(shine);
  node.append(foil);
  const sweep = shine.animate(
    [{ transform: 'translateX(-90%)' }, { transform: 'translateX(90%)' }],
    { duration: SHINE_MS, delay: 120, easing: 'cubic-bezier(0.4, 0, 0.3, 1)', fill: 'both' },
  );
  sweep.onfinish = () => foil.remove();
  sweep.oncancel = () => foil.remove();
}

function plan(delay: number) {
  if (timer || !guests.size) return;
  timer = window.setTimeout(() => {
    timer = 0;
    plan(callNext());
  }, delay);
}

function callNext() {
  if (document.hidden) return IDLE_MS;
  const ready = Array.from(guests).filter(([node, { seen }]) => seen && reachable(node));
  if (!ready.length) return IDLE_MS;
  const mood = ready.some(([, guest]) => guest.mood === 'eager') ? 'eager' : 'calm';
  const queue = ready.filter(([, guest]) => guest.mood === mood).sort(([, a], [, b]) => a.last - b.last);
  const reach = mood === 'eager' ? 1 : Math.ceil(queue.length / 2);
  const [node, guest] = queue[Math.floor(Math.random() * reach)];
  guest.last = performance.now();
  hop(node, mood);
  return Math.max(LEAST_MS[mood], ROUND_MS[mood] / queue.length);
}

export function invitePack(node: HTMLElement, mood: PackMood) {
  watcher ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const guest = guests.get(target as HTMLElement);
      if (guest) guest.seen = isIntersecting;
    }
  }, { threshold: 0.7 });
  guests.set(node, { mood, seen: false, last: 0 });
  watcher.observe(node);
  plan(FIRST_MS);
  return () => {
    guests.delete(node);
    watcher?.unobserve(node);
    if (guests.size) return;
    window.clearTimeout(timer);
    timer = 0;
  };
}
