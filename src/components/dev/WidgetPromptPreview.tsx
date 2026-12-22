'use client';

import { useEffect, useState } from 'react';
import { WidgetPromptSheet } from '@/components/ui/WidgetPromptSheet';
import { useWidgetPinStore } from '@/lib/widget/pinStore';
import type { WidgetMoment } from '@/lib/widget/prompt';

const TASKS = [
  { id: '1', text: 'Drink a glass of water', completed: false },
  { id: '2', text: 'Ten minute walk', completed: false },
  { id: '3', text: 'Read 10 pages', completed: false },
  { id: '4', text: 'Call mom', completed: true },
];

export function WidgetPromptPreview() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<URLSearchParams | null>(null);
  const setPinState = useWidgetPinStore((s) => s.setPinState);

  useEffect(() => {
    setQuery(new URLSearchParams(window.location.search));
    setPinState('available');
    setOpen(true);
  }, [setPinState]);

  if (!query) return null;
  const moment = (query.get('m') ?? 'promise') as WidgetMoment;

  return (
    <main className="flex min-h-dvh items-end justify-center gap-3 p-6">
      <button type="button" onClick={() => setOpen(true)} className="rounded-xl bg-primary px-4 py-3 font-bold text-primary-foreground">
        Open
      </button>
      <WidgetPromptSheet
        open={open}
        onOpenChange={setOpen}
        moment={moment}
        promiseDays={moment === 'promise' ? 7 : null}
        tasks={TASKS}
        platform={query.get('p') === 'android' ? 'android' : 'ios'}
      />
      <button
        type="button"
        data-pin
        onClick={() => setPinState('pinned')}
        className="rounded-xl bg-muted px-4 py-3 font-bold"
      >
        Pretend it was added
      </button>
    </main>
  );
}
