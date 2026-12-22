'use client';

import { useState } from 'react';
import { AdventureTalk } from '@/components/adventure/AdventureTalk';
import { TalkBubble } from '@/components/adventure/TalkBubble';
import { TRAIN_STORY } from '@/lib/adventure/story';
import { TICKET_GIFT_ID, addTicketToCard, ticketSlots } from '@/lib/adventure/adventure';

const BALANCE = 128;
const FLIES = 3;

export default function AdventureTalkPreview() {
  const [open, setOpen] = useState(false);
  const [episode, setEpisode] = useState(0);
  const [card, setCard] = useState(2);
  const story = TRAIN_STORY[episode];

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
            max={5}
            value={card}
            onChange={(event) => setCard(Math.max(0, Math.min(5, Number(event.target.value) || 0)))}
            className="w-16 rounded-lg border border-border bg-card px-2 py-1"
          />
        </label>
      </div>

      <div className="relative mt-36 h-24 rounded-3xl bg-foreground/[0.06]">
        <TalkBubble
          text={story.teaser}
          tickets={ticketSlots(card)}
          flies={FLIES}
          label="Open the conversation with Pickle"
          onOpen={() => setOpen(true)}
        />
      </div>

      {open && (
        <AdventureTalk
          frogName="Pickle"
          episodeId={story.id}
          card={card}
          onAnswer={async () => ({
            flies: FLIES,
            balance: BALANCE + FLIES,
            giftId: addTicketToCard(card, true).gift ? TICKET_GIFT_ID : null,
          })}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
