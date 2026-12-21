import { useEffect, useState } from 'react';
import { journalReward, type JournalProgress } from '@/lib/economy/journal';

export function FlyAmount({ amount }: { amount: number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 font-black">
      +{amount}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/fly.svg" alt={amount === 1 ? 'fly' : 'flies'} className="size-6 dark:rounded-full dark:bg-white/80" />
    </span>
  );
}

export function JournalReward({ mood, text }: { mood: boolean; text: string }) {
  const [progress, setProgress] = useState<JournalProgress>();
  useEffect(() => {
    const controller = new AbortController();
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    fetch(`/api/quests/journal?view=progress&timezone=${encodeURIComponent(zone)}`, {
      signal: controller.signal, cache: 'no-store',
    }).then(async response => {
      if (response.ok) setProgress(await response.json());
    }).catch(() => {});
    return () => controller.abort();
  }, []);
  if (!progress) return null;
  const { remaining, delta, words } = journalReward(progress, mood, text);
  const { rules } = progress;
  const finished = !remaining || delta >= progress.headroom;
  const total = rules.writingCap * rules.wordsPerFly;
  return (
    <div className="mb-3 flex items-center gap-4 text-primary">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-bold leading-5">
          {finished ? (progress.headroom <= delta ? 'Daily fly limit reached' : 'All writing flies earned today')
            : `${remaining} more ${remaining === 1 ? 'word' : 'words'} for ${delta ? 'another fly' : 'a fly'}`}
        </p>
        {total > 0 && progress.headroom > 0 && (
          <div aria-hidden className="mt-1.5 flex gap-1">
            {Array.from({ length: rules.writingCap }, (_, i) => (
              <div key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-primary/15">
                <div className="h-full rounded-full bg-primary motion-safe:transition-[width]"
                  style={{ width: `${Math.max(0, Math.min(1, words / rules.wordsPerFly - i)) * 100}%` }} />
              </div>
            ))}
          </div>
        )}
      </div>
      {delta > 0 && <FlyAmount amount={delta} />}
    </div>
  );
}
