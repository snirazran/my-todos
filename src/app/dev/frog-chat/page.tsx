'use client';

import { useEffect, useState } from 'react';
import ChatSheet from '@/components/ui/quick-add/chat/ChatSheet';

const TASKS = [
  { id: 'preview-1', text: 'Buy milk', completed: false },
  { id: 'preview-2', text: 'Call the dentist', completed: false },
  { id: 'preview-3', text: 'Water plants', completed: true },
];
const json = (data: unknown) =>
  new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json' },
  });

export default function FrogChatPreview() {
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const real = window.fetch;
    window.fetch = async (input, init) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      if (url.indexOf('/api/tasks') >= 0) {
        const body = JSON.parse(String(init?.body ?? '{}'));
        const tasks: unknown[] = Array.isArray(body.tasks) ? body.tasks : [];
        return json({
          ok: true,
          batchId: crypto.randomUUID(),
          ids: tasks.map(() => crypto.randomUUID()),
        });
      }
      if (url.indexOf('/api/user') >= 0) return json({ frogName: 'Pip' });
      return real(input, init);
    };
    setReady(true);
    return () => {
      window.fetch = real;
    };
  }, []);

  return (
    <main className="grid min-h-dvh place-items-center bg-background p-6 text-foreground">
      <div className="text-center">
        <p className="text-sm font-bold text-muted-foreground">
          Frog chat preview. Nothing here is saved to a real board.
        </p>
        <button
          className="mt-4 rounded-full bg-primary px-5 py-3 text-sm font-black text-primary-foreground"
          onClick={() => setOpen(true)}
        >
          Open chat
        </button>
      </div>
      {ready && (
        <ChatSheet
          open={open}
          onOpenChange={setOpen}
          onSubmit={() => {}}
          chat={{
            accountId: 'preview',
            tags: [],
            tasks: TASKS,
            onChange: () => {},
          }}
        />
      )}
    </main>
  );
}
