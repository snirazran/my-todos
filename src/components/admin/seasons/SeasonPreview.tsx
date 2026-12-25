'use client';

import { useEffect, useRef, useState } from 'react';
import { Monitor, RotateCcw, Smartphone } from 'lucide-react';
import { Segmented } from '@/components/admin/kit';
import { SeasonPopup } from '@/components/quests/season/SeasonPopup';
import type { QuestSeasonView } from '@/lib/quests/seasons';
import type { ItemDef } from '@/lib/skins/catalog';
import { withSeasonGift, type RewardCatalog } from './season';

const SCREENS = {
  phone: { width: 393, height: 780 },
  computer: { width: 1440, height: 860 },
};
const BLANK = '<!doctype html><html><head></head><body></body></html>';
const noop = () => {};

export function SeasonPreview({ season, rewardCatalog }: { season: QuestSeasonView; rewardCatalog: RewardCatalog }) {
  const [screen, setScreen] = useState<keyof typeof SCREENS>('phone');
  const [body, setBody] = useState<HTMLElement | null>(null);
  const [replay, setReplay] = useState(0);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const boxRef = useRef<HTMLDivElement | null>(null);
  const { width, height } = SCREENS[screen];
  const scale = Math.min((room.width - 10) / width, Math.max(420, room.height - 150) / height, 1);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setRoom({ width: box.clientWidth, height: window.innerHeight }));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const dress = async (frame: HTMLIFrameElement) => {
    const page = frame.contentDocument;
    if (!page) return;
    page.documentElement.className = document.documentElement.className;
    page.documentElement.style.cssText = document.documentElement.style.cssText;
    page.body.className = document.body.className;
    const sheets = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'), (sheet) => {
      const copy = page.head.appendChild(page.importNode(sheet, true));
      return copy.nodeName === 'LINK'
        ? new Promise((done) => {
            copy.addEventListener('load', done);
            copy.addEventListener('error', done);
          })
        : null;
    });
    await Promise.all(sheets);
    setBody(page.body);
  };

  return (
    <section aria-label="Preview">
      <div className="mb-3 flex items-center justify-between gap-2">
        <Segmented
          size="sm"
          value={screen}
          onChange={setScreen}
          options={[
            { value: 'phone', label: <span className="flex items-center gap-1.5"><Smartphone className="size-4" /> Phone</span> },
            { value: 'computer', label: <span className="flex items-center gap-1.5"><Monitor className="size-4" /> Computer</span> },
          ]}
        />
        <button
          type="button"
          onClick={() => setReplay((count) => count + 1)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-[12px] font-black text-muted-foreground transition hover:bg-muted hover:text-foreground lg:min-h-8"
        >
          <RotateCcw className="size-3.5" /> Play opening
        </button>
      </div>
      <div ref={boxRef}>
        <div
          className="mx-auto overflow-hidden rounded-[24px] border-[5px] border-foreground/85 bg-muted"
          style={{ width: width * scale + 10, height: height * scale + 10, maxWidth: '100%' }}
        >
          <iframe
            title="Season screen preview"
            srcDoc={BLANK}
            onLoad={(event) => void dress(event.currentTarget)}
            className="origin-top-left border-0"
            style={{ width, height, transform: `scale(${scale})` }}
          />
        </div>
      </div>
      {body && scale > 0 && (
        <SeasonPopup
          key={`${season.id}-${screen}-${replay}`}
          open
          season={season}
          previewIn={body}
          rewardCatalog={withSeasonGift(rewardCatalog) as Record<string, ItemDef>}
          isPremium={season.isPremium}
          claiming={false}
          plusOpen={false}
          onClose={noop}
          onClaim={noop}
          onUpgrade={noop}
        />
      )}
      <p className="mt-2.5 text-center text-[12px] font-medium text-muted-foreground">
        The real season screen, as a player without Plus sees it. You can scroll it.
      </p>
    </section>
  );
}
