'use client';

import { useState } from 'react';
import { AdventureTalk } from '@/components/adventure/AdventureTalk';
import { TalkBubble } from '@/components/adventure/TalkBubble';
import { TripTicket } from '@/components/adventure/TripTicket';
import { TRAIN_STORY } from '@/lib/adventure/story';

export default function AdventureTalkPreview() {
  const [open, setOpen] = useState(false);
  const [episode, setEpisode] = useState(0);
  const [tickets, setTickets] = useState(14);
  const story = TRAIN_STORY[episode];
  const previous = episode > 0 ? TRAIN_STORY[episode - 1] : null;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-sm flex-col gap-8 px-6 py-10">
      <div className="flex flex-wrap items-center gap-3 text-sm font-bold">
        <label className="flex items-center gap-2">
          Episode
          <input
            type="number"
            min={1}
            max={TRAIN_STORY.length}
            value={episode + 1}
            onChange={(event) =>
              setEpisode(Math.max(0, Math.min(TRAIN_STORY.length - 1, Number(event.target.value) - 1 || 0)))
            }
            className="w-16 rounded-lg border border-border bg-card px-2 py-1"
          />
        </label>
        <label className="flex items-center gap-2">
          Tickets
          <input
            type="number"
            min={0}
            value={tickets}
            onChange={(event) => setTickets(Math.max(0, Number(event.target.value) || 0))}
            className="w-16 rounded-lg border border-border bg-card px-2 py-1"
          />
        </label>
      </div>

      <div className="relative mt-28 h-24 rounded-3xl bg-foreground/[0.06]">
        <TalkBubble
          text="I'm back, and I brought you something."
          label="Pickle has something to share. Hear the story"
          onOpen={() => setOpen(true)}
        />
      </div>

      <TripTicket who="Pickle" day="2026-12-07" total={tickets + 1} />
      <TripTicket who="Bartholomew III" day="2026-09-30" total={1} />

      {open && (
        <AdventureTalk
          frogName="Pickle"
          talk={{
            episode: story.id,
            carry: previous ? { episode: previous.id, choice: 'a' } : null,
            task: 'Water the plants',
            taskKind: 'boost',
            boosts: 1,
            boostMinutes: 30,
          }}
          tripDay="2026-12-07"
          tickets={tickets}
          onAnswer={() => undefined}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
