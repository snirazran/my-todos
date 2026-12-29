'use client';

import { useState } from 'react';
import { TrainSendoff } from '@/components/adventure/TrainSendoff';
import { SteamWipe } from '@/components/adventure/SteamWipe';
import {
  ADVENTURE_ENERGY_MAX,
  ADVENTURE_SENDOFF_FLIES,
  ADVENTURE_TRIP_MS,
} from '@/lib/adventure/adventure';

export default function TrainSendoffPreview() {
  const [trip, setTrip] = useState<number | null>(null);
  const [day, setDay] = useState(0);
  const [steam, setSteam] = useState(false);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-sm flex-col gap-4 px-6 py-10">
      <p className="text-sm font-bold">After {ADVENTURE_ENERGY_MAX} goals the train comes.</p>
      <button
        type="button"
        className="talk-green-button"
        onClick={() => {
          setTrip(day * 86_400_000);
          setDay(day + 1);
        }}
      >
        Send off
      </button>
      <button type="button" className="talk-green-button" onClick={() => setSteam(true)}>
        Steam
      </button>
      {trip !== null && (
        <TrainSendoff
          key={trip}
          frogName="Pickle"
          trip={trip}
          flies={ADVENTURE_SENDOFF_FLIES}
          balance={128}
          endsAt={Date.now() + ADVENTURE_TRIP_MS}
          home={null}
          onBoard={() => {}}
          onDone={() => setTrip(null)}
        />
      )}
      {steam && (
        <SteamWipe className="fixed inset-0 z-50" onCovered={() => {}} onDone={() => setSteam(false)} />
      )}
    </div>
  );
}
