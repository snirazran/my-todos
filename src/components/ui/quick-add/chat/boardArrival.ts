import { burstSparksAt, flyIntoSlot, followersOf, listSlide, morphPop, springCurve } from '@/lib/taskEntrance';
import { TASK_ADD_LEAD_MS } from '@/lib/catchSounds';
import { reduceMotion } from './useChatSheet';
import s from './chat.module.css';

const cardFlight = () => springCurve(150, 20, 'cubic-bezier(.3,.9,.3,1)');
const CARD_LANDS_MS = 340;
const FLY_LANDS_MS = 420;
const IMPACT_MS = 370;
const NO_CARD_MS = 1200;

// Let everything below the new goals open the gap. Skip rows already being
// repositioned by the sortable list.
function makeRoom(main: HTMLElement, rows: HTMLElement[], signal: AbortSignal) {
  const row = rows[0];
  if (rows.some((el, i) => i > 0 && el.previousElementSibling !== rows[i - 1])) return;
  const last = rows[rows.length - 1];
  const next = last.nextElementSibling;
  if (!row.animate || !row.parentElement ||
    row.parentElement.querySelectorAll(':scope > [data-task-id]').length === rows.length) return;
  const rect = row.getBoundingClientRect();
  if (!rect.height || rect.bottom < 0 || rect.top >= window.innerHeight) return;
  const height = last.getBoundingClientRect().bottom - rect.top;
  const distance = next instanceof HTMLElement && next.offsetHeight
    ? next.getBoundingClientRect().top - rect.top : height;
  if (distance <= 0 || distance > height + 32) return;
  const moves: Animation[] = [];
  const slide = listSlide();
  for (const el of followersOf(last, main)) {
    if (getComputedStyle(el).transform !== 'none') continue;
    moves.push(el.animate([
      { transform: 'translateY(-' + distance + 'px)' },
      { transform: 'translateY(0)' },
    ], { ...slide, composite: 'add' }));
  }
  signal.addEventListener('abort', () => moves.forEach(move => move.cancel()), { once: true });
}

function liftPick(dialog: HTMLElement, signal: AbortSignal) {
  const row = dialog.querySelector<HTMLElement>('[data-picked]');
  const panel = dialog.querySelector<HTMLElement>('[data-board-composer]');
  if (!row || !panel || reduceMotion() || !row.animate) return null;
  const rect = row.getBoundingClientRect();
  const place = (node: HTMLElement, box: DOMRect) => {
    node.setAttribute('aria-hidden', 'true');
    Object.assign(node.style, {
      left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px',
    });
    document.body.append(node);
    signal.addEventListener('abort', () => node.remove(), { once: true });
  };
  const sheet = document.createElement('div');
  sheet.className = s.leavingSheet;
  place(sheet, panel.getBoundingClientRect());
  void sheet.animate(
    [{ transform: 'none', opacity: 1 }, { transform: 'translateY(36px)', opacity: 0 }],
    { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards' },
  ).finished.then(() => sheet.remove(), () => sheet.remove());
  const ghost = document.createElement('div');
  ghost.className = s.liftedIdea;
  ghost.append(...Array.from(row.childNodes, (node) => node.cloneNode(true)));
  place(ghost, rect);
  return { ghost, rect };
}

type Arrival = { row: HTMLElement; card: HTMLElement };
type Landing = {
  start: DOMRect;
  dialog: HTMLDialogElement | null;
  signal: AbortSignal;
  created: boolean;
  reduced: boolean;
  batch: boolean;
  onLand?: () => void;
  ghost?: HTMLElement;
};

// Keep the real card in layout while its day, neighbours and scroll position
// settle. Only one element owns the title, including during the flight.
function land(
  { row, card }: Arrival, end: DOMRect, delay: number,
  { start, dialog, signal, created, reduced, batch, onLand, ghost }: Landing,
) {
  const slot = row.querySelector<HTMLElement>('[data-fly-slot], [data-arrival-slot]');
  const animations: Animation[] = [];
  if (dialog) dialog.dataset.arriving = '';
  row.dataset.chatLanding = batch ? 'batch' : '';
  const fx = document.createElement('span');
  fx.setAttribute('aria-hidden', 'true');
  fx.className = 'task-enter-fx';
  const cleanup = () => {
    delete row.dataset.chatLanding;
    if (dialog) delete dialog.dataset.arriving;
    animations.forEach(a => a.cancel());
    fx.remove();
  };
  signal.addEventListener('abort', cleanup, { once: true });
  if (reduced || !card.animate) {
    const ring = card.animate?.([
      { outline: '2px solid hsl(var(--primary) / .85)' },
      { outline: '2px solid transparent' },
    ], { duration: 900 });
    if (ring) animations.push(ring);
    onLand?.();
    return Promise.resolve();
  }

  fx.style.setProperty('--fx-delay', created ? delay + CARD_LANDS_MS + 'ms' : '0ms');
  card.appendChild(fx);
  if (!created) return Promise.resolve();

  const dx = start.left + start.width / 2 - end.left - end.width / 2;
  const dy = start.top + start.height / 2 - end.top - end.height / 2;
  const tick = ghost?.lastElementChild?.getBoundingClientRect();
  const origin = tick ?? new DOMRect(start.left + start.width * .57, start.top + 10, 1, 1);
  const size = ghost ? start.width / end.width : 0;
  if (slot) {
    // Start the fly before transforming the card so its first measurement
    // sees the final landing spot.
    const fly = () => {
      if (slot.isConnected && !signal.aborted)
        flyIntoSlot(origin, slot, dialog?.open ? dialog : document.body, signal,
          { duration: FLY_LANDS_MS, follow: false });
    };
    if (delay) {
      const timer = window.setTimeout(fly, delay);
      signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
    } else fly();
    const pop = morphPop();
    animations.push(slot.animate([
      { transform: 'scale(.58)', opacity: 0 },
      { transform: 'scale(1)', opacity: 1 },
    ], { delay: delay + IMPACT_MS, duration: pop.duration, easing: pop.easing, fill: 'backwards' }));
  }

  // Finish the fade while the card is still by the input so that the
  // titles it passes never show through its surface.
  animations.push(card.animate([{ opacity: 0 }, { opacity: 1 }], {
    delay: ghost ? 110 : delay, fill: 'backwards', duration: ghost ? 30 : 65, easing: 'ease-out',
  }));
  const flight = cardFlight();
  if (ghost) {
    const ride = ghost.animate([
      { transform: 'none' },
      { transform: 'translate3d(' + -dx + 'px,' + -dy + 'px,0) scale(' + 1 / size + ')' },
    ], { duration: flight.duration, easing: flight.easing, fill: 'forwards' });
    const fade = ghost.animate([{ opacity: 1 }, { opacity: 0 }], {
      delay: 150, duration: 120, easing: 'ease-out', fill: 'forwards',
    });
    animations.push(ride, fade);
    void fade.finished.then(() => ghost.remove(), () => {});
  }
  const landing = card.animate([
    { transform: 'translate3d(' + dx + 'px,' + dy + 'px,0) ' +
        (ghost ? 'scale(' + size + ')' : 'scale(.76,.72) rotate(-1.6deg)') },
    { transform: 'translate3d(0,0,0) scale(1,1) rotate(0deg)' },
  ], { delay, duration: flight.duration, easing: flight.easing });
  animations.push(landing);
  const timers = [
    window.setTimeout(() => onLand?.(), delay + IMPACT_MS - TASK_ADD_LEAD_MS),
    window.setTimeout(() => {
      if (slot?.isConnected) burstSparksAt(row, slot);
    }, delay + IMPACT_MS),
  ];
  signal.addEventListener('abort', () => timers.forEach(clearTimeout), { once: true });
  return landing.finished.then(() => {}, () => {});
}

export function revealBoardGoals(
  main: HTMLElement, ids: string[], day: string, created: boolean, signal: AbortSignal,
  onLand?: () => void,
) {
  const reduced = reduceMotion();
  const items = ids.map(id => '[data-task-id="' + CSS.escape(id) + '"]').join(',');
  const selector = '[data-board-day="' + CSS.escape(day) + '"]:not([inert]) :is(' + items + ')';
  const form = document.querySelector<HTMLElement>('[data-board-composer] form');
  const dialog = form?.closest('dialog');
  if (!ids.length || signal.aborted || !form || !dialog) return Promise.resolve();

  const lifted = created ? liftPick(dialog, signal) : null;
  const origin = lifted?.rect ?? form.getBoundingClientRect();
  // The layout viewport can stay fixed while iOS retracts the keyboard.
  // Capture the inset now, before React unmounts the successful composer.
  const viewport = window.visualViewport;
  const keyboardDeadline = created && dialog.hasAttribute('data-inset') && viewport
    ? performance.now() + 450 : 0;
  return new Promise<void>(resolve => {
    let group: Arrival[] = [];
    let frame = 0;
    let lastLeft = Infinity;
    let lastTop = Infinity;
    let stableSince = 0;
    let lastViewportBottom = 0;
    let destination = -Infinity;
    let gapLimit = 132;
    let replyAboveCard = 0;
    const observer = new MutationObserver(find);
    const timeout = window.setTimeout(cancel, 2600);
    const unseen = window.setTimeout(() => { if (!group.length) onLand?.(); }, NO_CARD_MS);
    function unstage() {
      for (const { row } of group) delete row.dataset.chatStaged;
    }
    function release() {
      unstage();
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      clearTimeout(unseen);
      signal.removeEventListener('abort', cancel);
    }
    function cancel() {
      release();
      lifted?.ghost.remove();
      resolve();
    }
    function find() {
      // The board can sort goals differently from the message, or filter
      // some out. Stage the mounted cards in reading order before paint.
      const rows = Array.from(main.querySelectorAll<HTMLElement>(selector));
      const next = rows.map(row => ({ row, card: row.querySelector<HTMLElement>('[data-task-card]') ?? row }));
      if (next.length === group.length && next.every(({ row, card }, i) =>
        row === group[i].row && card === group[i].card)) return;
      unstage();
      group = next;
      if (!group.length) return;
      if (created && !reduced) {
        for (const row of rows) row.dataset.chatStaged = rows.length > 1 ? 'batch' : '';
        makeRoom(main, rows, signal);
      }
      // Measure the wrapper once, not the speech bubble's animated scale.
      const greeting = main.querySelector('[data-fly-hero] .frog-bubble')?.parentElement;
      gapLimit = 132;
      replyAboveCard = 0;
      if (created && group.length === 1 && greeting) {
        // The outgoing one-line prompt may still be exiting. Leave space
        // for a two-line reply when the task and frog can fit together.
        const reply = greeting.getBoundingClientRect();
        replyAboveCard = group[0].card.getBoundingClientRect().top - reply.bottom + Math.max(68, reply.height);
      }
      if (greeting && form?.isConnected && dialog?.open) {
        const top = Math.max(main.getBoundingClientRect().top, dialog.getBoundingClientRect().top);
        const spare = form.getBoundingClientRect().top - group[group.length - 1].card.getBoundingClientRect().bottom +
          greeting.getBoundingClientRect().top - top - 24;
        if (spare >= 46) gapLimit = Math.min(gapLimit, spare);
      }
      destination = -Infinity;
      stableSince = 0;
      if (!frame) frame = requestAnimationFrame(place);
    }
    function place(now: number) {
      frame = 0;
      if (!group.length) return;
      const inChat = form?.isConnected && dialog?.open && !dialog.dataset.closing;
      if (!inChat && !created) return cancel();
      if (!inChat && keyboardDeadline && viewport) {
        const visibleBottom = viewport.height + viewport.offsetTop;
        // Avoid retargeting a smooth scroll on every keyboard resize.
        // A floating keyboard or zoomed page may never reach full height.
        if (now < keyboardDeadline && window.innerHeight - visibleBottom > 80) {
          frame = requestAnimationFrame(place);
          return;
        }
        if (Math.abs(visibleBottom - lastViewportBottom) > 1) stableSince = 0;
        lastViewportBottom = visibleBottom;
      }
      // The keyboard and fixed composer retract as soon as creation succeeds.
      // Use the newly available view above the nav and Undo toast for the batch.
      const bounds = main.getBoundingClientRect();
      const bottomEdge = Math.min(bounds.bottom, window.innerHeight);
      const nav = document.querySelector('[data-app-bottom-nav]')?.getBoundingClientRect();
      const edge = nav?.height && nav.top > bounds.top ? Math.min(bottomEdge, nav.top) : bottomEdge;
      const dock = new DOMRect(origin.left, edge - 72, origin.width, origin.height);
      const top = Math.max(bounds.top, inChat ? dialog.getBoundingClientRect().top : 0) + 18;
      // Frame one screenful, even with wrapped titles or intervening rows.
      const rect = group[0].card.getBoundingClientRect();
      let bottom = rect.bottom;
      const positions = [rect];
      while (positions.length < group.length) {
        const end = group[positions.length].card.getBoundingClientRect();
        if (end.bottom - rect.top > dock.top - top - 12) break;
        bottom = end.bottom;
        positions.push(end);
      }
      const room = dock.top - top - (bottom - rect.top);
      const replyGap = !inChat && replyAboveCard > 0 && replyAboveCard <= room
        ? room - replyAboveCard : gapLimit;
      const gap = Math.max(12, Math.min(created ? 28 : gapLimit, replyGap, room * .36));
      const max = Math.max(0, main.scrollHeight - main.clientHeight);
      const inView = rect.top >= top && bottom + 12 <= dock.top &&
        (destination === -Infinity || destination === main.scrollTop);
      const target = inView ? main.scrollTop
        : Math.min(max, Math.max(0, main.scrollTop + bottom + gap - dock.top));
      if (rect.height && Math.abs(destination - target) > 4) {
        destination = target;
        if (Math.abs(main.scrollTop - target) > 2)
          main.scrollTo({ top: target, behavior: reduced ? 'instant' : 'smooth' });
        stableSince = 0;
      }
      // The day slider translates horizontally while the page scrolls vertically.
      // At a short list's scroll limit the last row may sit behind the
      // transient Undo toast. It can still land above the navigation bar.
      const visibleBottom = target === max ? edge : dock.top;
      const ready = rect.height > 0 && rect.left >= -1 && rect.right <= window.innerWidth + 1 &&
        rect.top >= top - 2 && bottom <= visibleBottom + 1 && Math.abs(main.scrollTop - destination) <= 3;
      if (!ready || Math.abs(lastLeft - rect.left) > .5 || Math.abs(lastTop - rect.top) > .5)
        stableSince = 0;
      lastLeft = rect.left;
      lastTop = rect.top;
      if (ready && !stableSince) stableSince = now;
      const settle = group.length < ids.length ? 180 : 40;
      if (ready && (reduced || now - stableSince >= settle)) {
        release();
        // Keep one shared timeline. Later cards start below the earlier
        // ones and never obscure them. Each card gets its own fly and impact.
        const step = Math.min(125, 420 / Math.max(1, positions.length - 1));
        const context = { start: origin, dialog: inChat ? dialog : null, signal, created, reduced, batch: created && !reduced && group.length > 1, onLand };
        if (positions.length > 1) lifted?.ghost.remove();
        const flights = positions.map((position, i) => land(group[i], position, step * i,
          positions.length === 1 ? { ...context, ghost: lifted?.ghost } : context));
        resolve(Promise.all(flights).then(() => {}));
        return;
      }
      frame = requestAnimationFrame(place);
    }
    signal.addEventListener('abort', cancel, { once: true });
    observer.observe(main, { subtree: true, childList: true, attributes: true, attributeFilter: ['inert', 'data-board-day', 'data-task-id'] });
    find();
  });
}
