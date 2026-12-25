'use client';

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Firefly } from '@/components/ui/companion/Firefly';
import { FireflyLight } from '@/components/ui/companion/FireflyLight';
import Fly from '@/components/ui/fly';
import { ItemArt, itemArtLarge } from '@/components/ui/skins/ItemArt';
import { PrizeCard } from '@/components/ui/win/PrizeCard';
import { PrizeSticker } from '@/components/ui/win/PrizeSticker';
import winStyles from '@/components/ui/win/Win.module.css';
import type { FrogStampIndices } from '@/lib/frogStampEngine';
import { PLUS_PERKS } from '@/lib/plusPaywall';
import { SOURCE_WORDS, type Chapter, type StoryMoment } from '@/lib/plus/story';
import { FlyArt } from '../PrizeArt';
import { LockArt } from '../PondArt';
import { FROG, POND } from '../worlds/pondNight';
import { World } from '../worlds/World';
import worldStyles from '../worlds/World.module.css';
import type { Cast, Face } from './show';
import { createStoryPlay, FLY, type StoryPlay } from './storyPlay';
import styles from './PlusStory.module.css';

const PERKS: Array<{ icon: IconName; from: string; to: string; label: string }> = [
  { icon: 'quests', from: PLUS_PERKS.flies.free, to: PLUS_PERKS.flies.plus, label: 'flies from quests' },
  { icon: 'closetPacks', from: PLUS_PERKS.gifts.free, to: PLUS_PERKS.gifts.plus, label: 'prizes in every pack' },
  { icon: 'store', from: PLUS_PERKS.special.free, to: PLUS_PERKS.special.plus, label: 'Specials in the shop' },
];

export type StageCues = {
  words: () => void;
  count: (value: number) => void;
  hint: (text: string | null) => void;
  done: () => void;
};

const pick = <T extends Chapter['id']>(chapters: Chapter[], id: T) =>
  chapters.find((chapter): chapter is Extract<Chapter, { id: T }> => chapter.id === id);

function Art({ item }: { item: { slot: string; riveIndex: number } }) {
  const src = itemArtLarge(item);
  return (
    <span className={winStyles.itemSeat}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" draggable={false} className={winStyles.item} /> : <ItemArt item={item} />}
    </span>
  );
}

export function StoryStage({ slot, chapter, visit, chapters, days, endDate, moment, look, hint, cues, mystery, returning, away }: {
  slot: RefObject<HTMLDivElement | null>;
  chapter: Chapter;
  visit: number;
  chapters: Chapter[];
  days: number;
  endDate?: string;
  moment: StoryMoment;
  look: FrogStampIndices;
  hint: string | null;
  cues: StageCues;
  mystery: boolean;
  returning: boolean;
  away: boolean;
}) {
  const [face, setFace] = useState<Face>({ mood: 'happy', waving: false });
  const [worn, setWorn] = useState(0);
  const [out, setOut] = useState(0);
  const nothing = useRef(null);
  const pond = useRef<HTMLImageElement>(null);
  const seat = useRef<HTMLDivElement>(null);
  const frog = useRef<FrogHandle>(null);
  const veil = useRef<HTMLCanvasElement>(null);
  const deep = useRef<HTMLCanvasElement>(null);
  const pack = useRef<HTMLCanvasElement>(null);
  const source = useRef<HTMLSpanElement>(null);
  const buddy = useRef<HTMLSpanElement>(null);
  const turn = useRef<HTMLSpanElement>(null);
  const prize = useRef<HTMLDivElement>(null);
  const lock = useRef<HTMLDivElement>(null);
  const cards = useRef<Array<HTMLDivElement | null>>([]);
  const drops = useRef<Array<HTMLDivElement | null>>([]);
  const photos = useRef<Array<HTMLDivElement | null>>([]);
  const pillars = useRef<Array<HTMLDivElement | null>>([]);
  const perks = useRef<Array<HTMLDivElement | null>>([]);
  const chips = useRef<Array<HTMLDivElement | null>>([]);
  const pass = useRef<HTMLDivElement>(null);
  const actor = useRef<StoryPlay | null>(null);
  const live = useRef({ chapter, chapters, days, moment, cues });
  useEffect(() => { live.current = { chapter, chapters, days, moment, cues }; });

  const flies = pick(chapters, 'flies');
  const prizes = pick(chapters, 'prizes');
  const outfits = pick(chapters, 'look')?.outfits;
  const uses = pick(chapters, 'favorite')?.uses;
  const next = pick(chapters, 'next')?.prize;
  const gift = !!pick(chapters, 'gift');
  const shelf = !!pick(chapters, 'perks');
  const looks = useMemo(() => {
    const all: FrogStampIndices[] = [look];
    for (const { slot: place, riveIndex } of outfits ?? []) all.push({ ...all[all.length - 1], [place]: riveIndex });
    return all;
  }, [look, outfits]);
  const wearing = looks[Math.min(worn, looks.length - 1)];

  const make = (still: boolean) => {
    const cast: Cast = { pond, seat, frog, veil, deep, pack, source, buddy, turn, cards, drops, photos, pillars, perks, prize, lock, chips, pass };
    const play = createStoryPlay(still, {
      cast, returning,
      first: () => live.current.chapter,
      info: () => ({ days: live.current.days, moment: live.current.moment, perks: PERKS.length, pack: gift || moment !== 'active' || !!prizes }),
      cue: {
        words: () => live.current.cues.words(),
        count: (value) => live.current.cues.count(value),
        hint: (text) => live.current.cues.hint(text),
        done: () => live.current.cues.done(),
        face: setFace, wear: setWorn, out: setOut,
      },
    });
    actor.current = play;
    return play;
  };
  const visited = useRef(visit);
  useEffect(() => {
    if (visited.current === visit) return;
    visited.current = visit;
    actor.current?.go(live.current.chapter);
  }, [visit]);
  useEffect(() => {
    if (away) actor.current?.part();
  }, [away]);

  return (
    <World full slot={slot} mood="firefly" hint={hint} make={make} label={gift ? 'Your free days of Plus' : 'A story of what Plus gave you'}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={pond} src={POND.src} alt="" draggable={false} className={styles.pond} />
      <div ref={seat} className={styles.seat} style={{ width: FROG.width, height: FROG.height }}>
        <Frog ref={frog} indices={wearing} width="100%" height="100%" visualOffsetY={0} mouthOffset="auto"
          placeholder={<div className="absolute inset-0"><FrogSnapshot indices={wearing} width="100%" height="100%" visualOffsetY={0} /></div>} />
      </div>
      <canvas ref={veil} className={styles.veil} />
      <canvas ref={deep} className={styles.deep} />
      <canvas ref={pack} className={styles.pack} />
      {flies && <span ref={source} className={worldStyles.source}><Fly size={76} oversample={1.4} interactive={false} alwaysPlay ignoreIdlePause /></span>}
      {!!flies?.monthly && <div ref={(node) => { chips.current[0] = node; }} className={styles.chip}><FlyArt /><span>About <b>{flies.monthly.toLocaleString('en-US')}</b> a month<small>if you keep this pace</small></span></div>}
      {prizes && prizes.count > prizes.items.length && <div ref={(node) => { chips.current[1] = node; }} className={styles.chip}><span>+{prizes.count - prizes.items.length} more</span></div>}
      {prizes?.items.map((item, index) => (
        <div key={`${item.id}-${index}`} ref={(node) => { cards.current[index] = node; }} className={styles.card}>
          <PrizeCard slotRef={nothing} cardRef={nothing} artRef={nothing} rarity={item.rarity} live={out > index} playing={false} name={item.name} detail="Yours to keep">
            <Art item={item} />
          </PrizeCard>
        </div>
      ))}
      {outfits?.map((item, index) => (
        <div key={`drop-${item.id}-${index}`} ref={(node) => { drops.current[index] = node; }} className={styles.drop}><ItemArt item={item} /></div>
      ))}
      {outfits?.map((item, index) => (
        <div key={`photo-${item.id}-${index}`} ref={(node) => { photos.current[index] = node; }} className={styles.photo}>
          <span><FrogSnapshot indices={looks[index + 1]} width="100%" height="100%" visualOffsetY={0} oversample={1.4} /></span>
          <b>{item.name}</b>
        </div>
      ))}
      {uses?.map((use, rank) => (
        <div key={use.source} ref={(node) => { pillars.current[rank] = node; }} className={styles.pillar} data-rank={rank}>
          <Icon name={SOURCE_WORDS[use.source].icon} size={rank ? 46 : 58} />
          <b data-times>1×</b>
          <span>{SOURCE_WORDS[use.source].label}</span>
          {use.flies > 0 && <small>+{use.flies.toLocaleString('en-US')}<i><FlyArt /></i></small>}
        </div>
      ))}
      {shelf && PERKS.map((perk, index) => (
        <div key={perk.label} ref={(node) => { perks.current[index] = node; }} className={styles.perk}>
          <Icon name={perk.icon} size={64} />
          <span className={styles.jump}><s>{perk.from}</s><b className={worldStyles.big}><i data-text={perk.to}>{perk.to}</i></b></span>
          <span>{perk.label}</span>
        </div>
      ))}
      {next?.item && <div ref={prize} className={styles.prize}><span><ItemArt item={next.item} /></span></div>}
      {next?.item && <div ref={lock} className={styles.lock}><LockArt /></div>}
      {gift && (
        <div ref={pass} className={styles.pass} data-live={out > 0 || undefined}>
          <PrizeCard slotRef={nothing} cardRef={nothing} artRef={nothing} rarity="legendary" live={out > 0} name="Frogress Plus" detail={endDate ? `Free until ${endDate}` : 'Free, just for you'}
            sticker={<span className={styles.days}><PrizeSticker><span>{days}</span>{days === 1 ? 'day' : 'days'}</PrizeSticker></span>}>
            <span className={`${winStyles.item} ${styles.emblem}`}><Icon name="frogPlus" size={240} /></span>
          </PrizeCard>
        </div>
      )}
      <span ref={buddy} className={styles.buddy} style={{ width: FLY, height: FLY }}>
        <span ref={turn} className={styles.turn}>
          {mystery ? <span className={styles.mystery}><FireflyLight /></span> : <Firefly size={FLY} mood={face.mood} waving={face.waving} />}
        </span>
      </span>
    </World>
  );
}
