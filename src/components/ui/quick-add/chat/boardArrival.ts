import { burstSparksAt, flyIntoSlot, listSlide, morphPop } from '@/lib/taskEntrance';
import { reduceMotion } from './useChatSheet';

// When inserting between two visible goals, let the following rows open
// the gap. Skip rows already being repositioned by the sortable list.
function makeRoom(rows: HTMLElement[], signal: AbortSignal) {
  const row = rows[0];
  if (rows.some((el, i) => i > 0 && el.previousElementSibling !== rows[i - 1])) return;
  const last = rows[rows.length - 1];
  const next = last.nextElementSibling;
  if (!(next instanceof HTMLElement) || !next.hasAttribute('data-task-id') || !row.animate) return;
  const rect = row.getBoundingClientRect();
  if (!rect.height || rect.bottom < 0 || rect.top >= window.innerHeight) return;
  const distance = next.getBoundingClientRect().top - rect.top;
  if (distance <= 0 || distance > last.getBoundingClientRect().bottom - rect.top + 32) return;
  const moves: Animation[] = [];
  const slide = listSlide();
  for (let node: Element | null = next; node && moves.length < 10; node = node.nextElementSibling) {
    if (!(node instanceof HTMLElement) || !node.hasAttribute('data-task-id')) break;
    if (node.getBoundingClientRect().top - distance > window.innerHeight) break;
    if (getComputedStyle(node).transform !== 'none') continue;
    moves.push(node.animate([
      { transform: 'translateY(-' + distance + 'px)' },
      { transform: 'translateY(0)' },
    ], { ...slide, composite: 'add' }));
  }
  signal.addEventListener('abort', () => moves.forEach(move => move.cancel()), { once: true });
}

type Arrival = { row: HTMLElement; card: HTMLElement };
type Landing = {
  start: DOMRect;
  dialog: HTMLDialogElement | null;
  signal: AbortSignal;
  created: boolean;
  reduced: boolean;
  batch: boolean;
};

// Keep the real card in layout while its day, neighbours and scroll position
// settle. Only one element owns the title, including during the flight.
function land(
  { row, card }: Arrival, end: DOMRect, delay: number,
  { start, dialog, signal, created, reduced, batch }: Landing,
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
    return Promise.resolve();
  }

  fx.style.setProperty('--fx-delay', created ? delay + 410 + 'ms' : '0ms');
  card.appendChild(fx);
  if (!created) return Promise.resolve();

  const dx = start.left + start.width / 2 - end.left - end.width / 2;
  const dy = start.top + start.height / 2 - end.top - end.height / 2;
  const origin = new DOMRect(start.left + start.width * .57, start.top + 10, 1, 1);
  if (slot) {
    // Start the fly before transforming the card so its first measurement
    // sees the final landing spot. It follows the live slot from then on.
    const fly = () => {
      if (slot.isConnected && !signal.aborted)
        flyIntoSlot(origin, slot, dialog?.open ? dialog : document.body, signal);
    };
    if (delay) {
      const timer = window.setTimeout(fly, delay);
      signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
    } else fly();
    const pop = morphPop();
    animations.push(slot.animate([
      { transform: 'scale(.58)', opacity: 0 },
      { transform: 'scale(1)', opacity: 1 },
    ], { delay: delay + 485, duration: pop.duration, easing: pop.easing, fill: 'backwards' }));
  }

  // Finish the fade while the card is still by the input so that the
  // titles it passes never show through its surface.
  animations.push(card.animate([{ opacity: 0 }, { opacity: 1 }], {
    delay, fill: 'backwards', duration: 65, easing: 'ease-out',
  }));
  const landing = card.animate([
    { transform: 'translate3d(' + dx + 'px,' + dy + 'px,0) scale(.76,.72) rotate(-1.6deg)',
      easing: 'cubic-bezier(.32,.6,.32,1)' },
    { transform: 'translate3d(' + dx * .18 + 'px,' + dy * .24 + 'px,0) scale(.955) rotate(-.65deg)',
      offset: .32, easing: 'cubic-bezier(.23,.77,.28,1)' },
    { transform: 'translate3d(0,-5px,0) scale(1.012)', offset: .68,
      easing: 'cubic-bezier(.36,0,.36,1)' },
    { transform: 'translate3d(0,1px,0) scale(.996)', offset: .86, easing: 'ease-out' },
    { transform: 'none' },
  ], { delay, duration: 615 });
  animations.push(landing);
  return landing.finished.then(() => {
    if (slot?.isConnected && !signal.aborted) burstSparksAt(row, slot);
  }, () => {});
}

export function revealBoardGoals(
  main: HTMLElement, ids: string[], day: string, created: boolean, signal: AbortSignal,
) {
  const reduced = reduceMotion();
  const items = ids.map(id => '[data-task-id="' + CSS.escape(id) + '"]').join(',');
  const selector = '[data-board-day="' + CSS.escape(day) + '"]:not([inert]) :is(' + items + ')';
  const form = document.querySelector<HTMLElement>('[data-board-composer] form');
  const dialog = form?.closest('dialog');
  if (!ids.length || signal.aborted || !form || !dialog) return Promise.resolve();

  const origin = form.getBoundingClientRect();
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
    function unstage() {
      for (const { row } of group) delete row.dataset.chatStaged;
    }
    function release() {
      unstage();
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      signal.removeEventListener('abort', cancel);
    }
    function cancel() {
      release();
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
        makeRoom(rows, signal);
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
      const dock = inChat ? form.getBoundingClientRect()
        : new DOMRect(origin.left, edge - 72, origin.width, origin.height);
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
      const gap = Math.max(12, Math.min(gapLimit, replyGap, room * .36));
      const max = Math.max(0, main.scrollHeight - main.clientHeight);
      const target = Math.min(max, Math.max(0, main.scrollTop + bottom + gap - dock.top));
      if (rect.height && Math.abs(destination - target) > 4) {
        destination = target;
        if (Math.abs(main.scrollTop - target) > 2)
          main.scrollTo({ top: target, behavior: reduced ? 'instant' : 'smooth' });
        stableSince = 0;
      }
      // The day slider translates horizontally while the page scrolls vertically.
      // At a short list's scroll limit the last row may sit behind the
      // transient Undo toast. It can still land above the navigation bar.
      const visibleBottom = !inChat && target === max ? edge : dock.top;
      const ready = rect.height > 0 && rect.left >= -1 && rect.right <= window.innerWidth + 1 &&
        rect.top >= top - 2 && bottom <= visibleBottom + 1 && Math.abs(main.scrollTop - destination) <= 3;
      if (!ready || Math.abs(lastLeft - rect.left) > .5 || Math.abs(lastTop - rect.top) > .5)
        stableSince = 0;
      lastLeft = rect.left;
      lastTop = rect.top;
      if (ready && !stableSince) stableSince = now;
      const settle = group.length < ids.length ? 180 : keyboardDeadline && !inChat ? 40 : 80;
      if (ready && (reduced || now - stableSince >= settle)) {
        release();
        // Keep one shared timeline. Later cards start below the earlier
        // ones and never obscure them. Each card gets its own fly and impact.
        const step = Math.min(125, 420 / Math.max(1, positions.length - 1));
        const context = { start: dock, dialog: inChat ? dialog : null, signal, created, reduced, batch: created && !reduced && group.length > 1 };
        const flights = positions.map((position, i) => land(group[i], position, step * i, context));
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
