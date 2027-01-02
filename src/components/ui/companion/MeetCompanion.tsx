'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { animate, motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { CatchOverlay } from '@/components/auth/CatchOverlay';
import { LeapMoment, MomentButton, MomentFooter, MomentTitle, burstConfetti } from '@/components/leap/moments/LeapMoment';
import { LeapLily } from '@/components/leap/world/LeapLily';
import { Fireworks } from '@/components/quests/puzzle/GalaSky';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { PondLotus } from '@/components/ui/PondLotus';
import { useKeyboardInset } from '@/components/ui/quick-add/useKeyboardInset';
import { saveCompanionName, useCompanion } from '@/hooks/useCompanion';
import { useFrogTongue } from '@/hooks/useFrogTongue';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { playCelebrate, playPop, playSuccess, playThwip } from '@/lib/catchSounds';
import type { CompanionMood } from '@/lib/companion/flight';
import { COMPANION_NAME_MAX } from '@/lib/companion/name';
import { FIRST_LIGHT, HOVER, lightSpot } from '@/lib/companion/meeting';
import { holdAutoPopups } from '@/lib/popupGate';
import { hapticCelebrate, hapticHeavy, hapticImpact, hapticSelect, hapticSuccess, hapticTick } from '@/lib/haptics';
import { CompanionLure } from './CompanionLure';
import { Firefly } from './Firefly';
import { FireflyGlow, FireflyLight } from './FireflyLight';
import { LightTrail } from './LightTrail';
import { RevealLight } from './RevealLight';
import { tricks } from './tricks';
import styles from './MeetCompanion.module.css';

type Act = 'chase' | 'bait' | 'belly' | 'friend' | 'name' | 'hello';

const BUDS = [
  { ...FIRST_LIGHT, size: 25 },
  { x: 80, y: 41, size: 22 },
  { x: 17, y: 79, size: 30 },
];
const BAIT = { x: 74, y: 45 };
const RUBS = 3;
const IDEAS = ['Sunny', 'Biscuit', 'Midas', 'Pip'];
const HEART = tricks[0];
const POND = { x: 0, y: 0, w: 440, h: 300 };
const JOLT = [
  { transform: 'none' },
  { transform: 'scale(1.1, .88)', offset: 0.18 },
  { transform: 'scale(.94, 1.08)', offset: 0.42 },
  { transform: 'scale(1.03, .97)', offset: 0.68 },
  { transform: 'none' },
];
const EASE = [0.3, 0.7, 0.3, 1] as const;

const LURE_FADE_MS = 700;
const wait = (ms: number) => new Promise<void>((resolve) => { window.setTimeout(resolve, ms); });

export function MeetCompanion({ open, rename, straight = false, onNotice, onClose, onNamed }: {
  open: boolean;
  rename: boolean;
  straight?: boolean;
  onNotice?: () => void;
  onClose: () => void;
  onNamed?: () => void;
}) {
  const [lure, setLure] = useState<'flying' | 'landed' | null>(null);
  const [act, setAct] = useState<Act>('chase');
  const reduce = !!useReducedMotion();
  const { inset } = useKeyboardInset(open && act === 'name');
  useEffect(() => {
    if (open) setAct(rename ? 'name' : reduce ? 'friend' : 'chase');
  }, [open, rename, reduce]);
  const lured = open && !rename && !reduce && !straight;
  useEffect(() => {
    setLure(lured ? 'flying' : null);
    if (lured) holdAutoPopups('meet-companion', 8000);
  }, [lured]);
  useEffect(() => {
    if (lure !== 'landed') return;
    const timer = window.setTimeout(() => setLure(null), LURE_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [lure]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!open) setReady(false);
    else if (!lured) setReady(true);
  }, [open, lured]);
  const dark = act === 'chase' || act === 'bait' || act === 'belly';
  return (
    <>
      {lure && (
        <CompanionLure onNotice={onNotice} land={lightSpot}
          onLand={() => { setReady(true); setLure('landed'); }} />
      )}
      <LeapMoment open={open && ready} label={rename ? 'Name your firefly' : 'Meet your firefly'} mood={dark ? 'night' : 'golden'}
        onClose={onClose} className={styles.world}>
        <Meeting act={act} setAct={setAct} rename={rename} reduce={reduce} inset={inset} onClose={onClose} onNamed={onNamed} />
      </LeapMoment>
    </>
  );
}

function Meeting({ act, setAct, rename, reduce, inset, onClose, onNamed }: {
  act: Act;
  setAct: (act: Act) => void;
  rename: boolean;
  reduce: boolean;
  inset: number;
  onClose: () => void;
  onNamed?: () => void;
}) {
  const { name, named, frogName } = useCompanion();
  const { indices } = useWardrobeIndices(true);
  const scene = useRef<HTMLDivElement>(null);
  const frog = useRef<FrogHandle>(null);
  const frogBox = useRef<HTMLDivElement>(null);
  const flyRefs = useRef<Record<string, HTMLElement | null>>({});
  const traced = useRef(-1);
  const mouthAt = useRef({ x: 0, y: 0 });
  const field = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  const [box, setBox] = useState({ w: 390, h: 664 });
  const [lit, setLit] = useState(0);
  const [moving, setMoving] = useState(false);
  const [queued, setQueued] = useState(false);
  const fledAt = useRef(0);
  const [rubs, setRubs] = useState(0);
  const [mouth, setMouth] = useState(false);
  const [dressed, setDressed] = useState(false);
  const [mood, setMood] = useState<CompanionMood>('happy');
  const [value, setValue] = useState(rename && named ? name : '');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [heart, setHeart] = useState(false);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  const spin = useMotionValue(0);
  const tail1x = useSpring(x, { stiffness: 260, damping: 24 });
  const tail1y = useSpring(y, { stiffness: 260, damping: 24 });
  const tail2x = useSpring(tail1x, { stiffness: 240, damping: 24 });
  const tail2y = useSpring(tail1y, { stiffness: 240, damping: 24 });
  const tail3x = useSpring(tail2x, { stiffness: 220, damping: 24 });
  const tail3y = useSpring(tail2y, { stiffness: 220, damping: 24 });

  const tongue = useFrogTongue({
    frogRef: frog, frogBoxRef: frogBox, flyRefs, durationMs: 1050, originYOffset: 0,
    trackMovingTarget: true, allowCameraFollow: false, reactAfterSwallow: true, keepTargetHiddenUntilPersist: true,
  });

  useEffect(() => {
    alive.current = true;
    const el = scene.current;
    if (!el) return;
    const measure = () => setBox({ w: el.offsetWidth, h: el.offsetHeight });
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    return () => {
      alive.current = false;
      resize.disconnect();
    };
  }, []);

  const frogSize = Math.min(box.w * 0.56, box.h * 0.36);
  const padY = box.h * (act === 'hello' ? 0.63 : 0.66);
  const flySize = Math.min(box.w * 0.44, box.h * 0.26);
  const free = box.h - inset;
  const home = act === 'name'
    ? { x: box.w / 2, y: Math.max(free * 0.36, 150), s: Math.min(1.1, Math.max(0.62, (free - 330) / 250)) }
    : { x: box.w / 2, y: padY - frogSize * 0.92, s: 1 };

  const spotOf = useCallback((at: { x: number; y: number }, lift = HOVER) => ({
    x: (at.x / 100) * box.w, y: ((at.y - lift) / 100) * box.h,
  }), [box]);

  const goTo = useCallback(async (to: { x: number; y: number }, seconds: number, arc: number) => {
    const from = { x: x.get(), y: y.get() };
    const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - arc };
    await animate(0, 1, {
      duration: seconds,
      ease: 'easeInOut',
      onUpdate: (t) => {
        x.set((1 - t) ** 2 * from.x + 2 * (1 - t) * t * mid.x + t * t * to.x);
        y.set((1 - t) ** 2 * from.y + 2 * (1 - t) * t * mid.y + t * t * to.y);
      },
    });
  }, [x, y]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDressed(true), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  const placed = useRef(false);
  useEffect(() => {
    if (placed.current || !scene.current) return;
    placed.current = true;
    const w = scene.current.offsetWidth;
    const h = scene.current.offsetHeight;
    if (act !== 'chase') {
      x.set(home.x);
      y.set(home.y);
      scale.set(home.s);
      return;
    }
    x.set((BUDS[0].x / 100) * w);
    y.set(((BUDS[0].y - HOVER) / 100) * h);
  }, [act, home.s, home.x, home.y, scale, x, y]);

  useEffect(() => {
    if (act !== 'name' && act !== 'friend') return;
    if (act === 'friend' && !reduce) return;
    const spring = reduce ? { duration: 0 } : { type: 'spring' as const, stiffness: 170, damping: 21 };
    const moves = [animate(x, home.x, spring), animate(y, home.y, spring), animate(scale, home.s, spring)];
    return () => moves.forEach((move) => move.stop());
  }, [act, reduce, home.x, home.y, home.s, x, y, scale]);

  const chase = async () => {
    if (act !== 'chase' || moving) return;
    const step = lit;
    setMoving(true);
    setLit(step + 1);
    fledAt.current = performance.now();
    hapticImpact();
    playPop(step * 2);
    if (step + 1 < BUDS.length) {
      await goTo(spotOf(BUDS[step + 1]), 0.72, box.h * 0.14);
      if (alive.current) setMoving(false);
      return;
    }
    setAct('bait');
    await goTo(spotOf(BAIT, 0), 1.05, box.h * 0.1);
    if (!alive.current) return;
    frog.current?.fireEmote('surprised');
    await wait(1100);
    if (!alive.current) return;
    void tongue.triggerTongue({
      key: 'light', completed: false, silent: true,
      onPersist: () => {
        if (!alive.current) return;
        setAct('belly');
        setMoving(false);
        void animate(x, box.w / 2, { duration: 0.3, ease: 'easeOut' });
        void animate(y, padY - frogSize * 0.3, { duration: 0.3, ease: 'easeOut' });
      },
    });
  };

  const tapLight = () => {
    if (!moving) void chase();
    else if (performance.now() - fledAt.current > 250) setQueued(true);
  };
  useEffect(() => {
    if (!queued || moving) return;
    setQueued(false);
    void chase();
  });

  const rub = async () => {
    if (act !== 'belly' || moving) return;
    const next = rubs + 1;
    setRubs(next);
    frogBox.current?.animate(JOLT, { duration: 520, easing: 'cubic-bezier(.3, .7, .4, 1)' });
    playPop(2 + next * 2);
    if (next < RUBS) {
      hapticImpact();
      return;
    }
    setMoving(true);
    hapticHeavy();
    await wait(520);
    if (!alive.current) return;
    const from = frog.current?.getMouthPoint();
    const rect = scene.current?.getBoundingClientRect();
    mouthAt.current = from && rect ? { x: from.x - rect.left, y: from.y - rect.top } : { x: box.w / 2, y: padY - frogSize * 0.4 };
    x.jump(mouthAt.current.x);
    y.jump(mouthAt.current.y);
    scale.jump(0.12);
    setMouth(true);
    setMood('grin');
    setAct('friend');
    playThwip({ duration: 0.3, reach: 1 });
    frogBox.current?.animate(JOLT, { duration: 520, easing: 'cubic-bezier(.3, .7, .4, 1)' });
    spin.jump(-360);
    void animate(spin, 0, { duration: 0.85, ease: [0.2, 0.7, 0.3, 1] });
    void animate(scale, home.s, { duration: 0.85, ease: [0.2, 1.3, 0.4, 1] });
    await goTo({ x: home.x, y: home.y }, 0.8, box.h * 0.2);
    if (!alive.current) return;
    hapticCelebrate();
    playCelebrate();
    burstConfetti();
    setMouth(false);
    frog.current?.fireEmote('loveShy');
    await wait(1600);
    if (!alive.current) return;
    setMood('happy');
    setMoving(false);
  };

  const type = (next: string) => {
    setValue(next.slice(0, COMPANION_NAME_MAX));
    setFailed(false);
    if (reduce) return;
    hapticTick();
    setMood(next.trim() ? 'grin' : 'happy');
    void animate(spin, [spin.get(), next.length % 2 ? 9 : -9, 0], { duration: 0.34, ease: 'easeOut' });
  };

  const save = async () => {
    const next = value.trim();
    if (!next || saving) return;
    setSaving(true);
    setFailed(false);
    try {
      await saveCompanionName(next);
    } catch {
      setFailed(true);
      setSaving(false);
      return;
    }
    field.current?.blur();
    setSaving(false);
    onNamed?.();
    if (rename) {
      hapticSuccess();
      playSuccess();
      onClose();
      return;
    }
    spin.set(0);
    setMood('grin');
    setMoving(!reduce);
    setAct('hello');
  };

  const unit = frogSize * (93 / 128);
  const heartScale = Math.min(unit * 0.0061, (box.w / 2 - 44) / 176);
  const heartX = box.w / 2;
  const heartY = padY - unit * 0.06;
  const drawn = useRef(false);
  useEffect(() => {
    if (act !== 'hello' || drawn.current || inset > 0) return;
    drawn.current = true;
    if (reduce) {
      traced.current = 1;
      setHeart(true);
      x.set(heartX + 176 * heartScale);
      y.set(heartY - 141 * heartScale);
      scale.set(0.5);
      return;
    }
    let stop = () => {};
    void (async () => {
      setHeart(true);
      await wait(320);
      if (!alive.current) return;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', HEART.around);
      const length = path.getTotalLength();
      const at = (t: number) => {
        const point = path.getPointAtLength(t * length);
        return { x: heartX + (point.x - 220) * heartScale, y: heartY + (point.y - 211) * heartScale - flySize * 0.46 * 0.2 };
      };
      void animate(scale, 0.46, { duration: 0.5, ease: EASE });
      await goTo(at(0), 0.5, 20);
      if (!alive.current) return;
      const run = animate(0, 1, {
        duration: 1.7,
        ease: [0.4, 0.1, 0.5, 1],
        onUpdate: (t) => {
          const point = at(t);
          x.set(point.x);
          y.set(point.y);
          traced.current = t;
        },
      });
      stop = () => run.stop();
      await run;
      if (!alive.current) return;
      hapticSuccess();
      playSuccess();
      frog.current?.fireEmote('loveBurst');
      setMoving(false);
    })();
    return () => stop();
  }, [act, inset, reduce, goTo, heartScale, heartX, heartY, flySize, scale, x, y]);

  const dark = act === 'chase' || act === 'bait' || act === 'belly';
  const orb = act === 'chase' || act === 'bait';
  const shownFly = !dark;

  return (
    <div ref={scene} className={styles.scene} data-act={act}
      style={{ '--frog': `${frogSize}px`, '--pad': `${padY}px`, '--fly': `${flySize}px` } as CSSProperties}>
      {act === 'friend' && !reduce && <div className={styles.party}><Fireworks /></div>}
      {act === 'chase' && <MomentTitle id="chase" title={lit ? 'So quick!' : 'What’s that light?'} body={lit ? 'Catch it again.' : 'Tap it before it gets away.'} />}
      {act === 'bait' && <MomentTitle id="bait" title={`${frogName}, wait...`} />}
      {act === 'belly' && <MomentTitle id="belly" title="Uh oh." body={`${frogName} swallowed it! Tap the belly to get it out.`} />}
      {act === 'friend' && <MomentTitle id="friend" title="Not food. A friend!" body={`Your golden firefly is the one bug ${frogName} won’t eat.`} />}
      {act === 'name' && <MomentTitle id="name" title={rename ? 'A new name?' : 'What’s your firefly’s name?'} />}
      {act === 'hello' && <MomentTitle id="hello" title={`${value.trim()} & ${frogName}`} body="Best friends, starting today." />}

      <span className={styles.pad}><LeapLily wake /></span>
      {BUDS.map((bud, i) => (
        <span key={i} aria-hidden className={styles.bud} data-lit={lit > i || !dark || undefined}
          data-low={bud.y > 60 || undefined} style={{ left: `${bud.x}%`, top: `${bud.y}%`, width: `${bud.size}%` }}>
          <svg viewBox="-60 -66 120 92" strokeLinecap="round" strokeLinejoin="round">
            <ellipse cy="10" rx="54" ry="12" fill="#88ce5c" stroke="#224735" strokeWidth="3.5" />
            <PondLotus open={lit > i || !dark} />
          </svg>
        </span>
      ))}

      <div className={styles.frogSpot}>
        <div ref={frogBox} className={styles.frogBody} data-dressed={dressed || undefined}>
          <Frog ref={frog} width="100%" height="100%" visualOffsetY={0} indices={indices} onDressed={() => setDressed(true)}
            mouthOffset="auto" mouthOpen={mouth || !!tongue.grab} />
        </div>
      </div>

      {heart && (
        <LightTrail className={styles.heart} d={HEART.around} tint={HEART.tint} view={POND} rest progress={() => traced.current}
          style={{ left: heartX - 220 * heartScale, top: heartY - 211 * heartScale, width: POND.w * heartScale }} />
      )}

      <motion.span aria-hidden className={styles.gloom} data-on={dark || undefined} data-level={act === 'belly' ? 'belly' : lit}
        style={{ x, y }} />
      {BUDS.map((bud, i) => (
        <span key={i} aria-hidden className={styles.lamp} data-on={(dark && lit > i) || undefined}
          style={{ left: `${bud.x}%`, top: `${bud.y - 3}%` }} />
      ))}
      {act === 'belly' && (
        <span key="belly" aria-hidden className={styles.belly} data-rubs={rubs} />
      )}

      {orb && (
        <>
          {lit > 0 && !tongue.grab && [[tail3x, tail3y, 7], [tail2x, tail2y, 11], [tail1x, tail1y, 16]].map(([tx, ty, s], i) => (
            <motion.span key={i} aria-hidden className={styles.spark}
              style={{ x: tx, y: ty, width: s as number, height: s as number }} />
          ))}
          <motion.span aria-hidden className={styles.orb} style={{ x, y, scale }} data-gone={!!tongue.grab || undefined}>
            <span ref={(el) => { flyRefs.current.light = el; }} className={styles.orbArt}><FireflyLight /></span>
          </motion.span>
        </>
      )}
      {act === 'chase' && <button key="chase" type="button" className={styles.anywhere} aria-label="Tap the light" onClick={tapLight} />}
      {act === 'belly' && (
        <button key="tummy" type="button" className={styles.anywhere} aria-label={`Tap ${frogName}’s belly`} onClick={() => void rub()} />
      )}
      {!reduce && (act === 'belly' || ((act === 'friend' || act === 'name') && rubs > 0)) && (
        <RevealLight x={x} y={y} mouth={mouthAt} scene={{
          phase: act === 'belly' ? 'belly' : act === 'friend' ? 'friend' : 'over', rubs, frog: frogSize, fly: flySize,
          belly: { x: box.w / 2, y: padY - frogSize * 0.15 },
        }} />
      )}

      {shownFly && (
        <motion.div className={styles.firefly} style={{ x, y, scale, rotate: spin }}>
          <button type="button" className={styles.fly} aria-label="Your golden firefly"
            onClick={() => { hapticSelect(); playPop(4); setMood('grin'); void animate(spin, [0, 360], { duration: 0.7, ease: EASE }); }}>
            <Firefly mood={mood} halo paused={reduce} />
          </button>
        </motion.div>
      )}

      {tongue.grab && createPortal(
        <div className="relative z-[1450]"><CatchOverlay catchState={tongue} prey={<FireflyGlow />} /></div>, document.body)}

      {(act === 'chase' || act === 'belly') && (
        <span aria-hidden className={styles.pips}>
          {Array.from({ length: 3 }, (_, i) => <i key={i} data-on={(act === 'chase' ? lit : rubs) > i || undefined} />)}
        </span>
      )}
      <MomentFooter show={act === 'friend' && !moving}>
        <MomentButton onClick={() => { hapticSelect(); setAct('name'); }}>Pick a name</MomentButton>
      </MomentFooter>
      {act === 'name' && (
        <form className={styles.form} style={{ bottom: inset }} onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <div className={styles.ideas}>
            {IDEAS.map((idea) => (
              <button key={idea} type="button" data-on={value === idea || undefined}
                onClick={() => { playPop(3); type(idea); }}>{idea}</button>
            ))}
          </div>
          <input ref={field} value={value} onChange={(event) => type(event.target.value)} maxLength={COMPANION_NAME_MAX}
            placeholder="Type a name" enterKeyHint="done" autoComplete="off" aria-label="Your firefly’s name" />
          {failed && <p role="alert">Couldn’t save the name. Try again.</p>}
          <button type="submit" className={styles.save} disabled={!value.trim() || saving}>
            {saving ? 'Saving…' : value.trim() ? `Hello, ${value.trim()}!` : 'Save'}
          </button>
        </form>
      )}
      <MomentFooter show={act === 'hello' && !moving}>
        <MomentButton onClick={() => { hapticSelect(); onClose(); }}>Go home together</MomentButton>
      </MomentFooter>
    </div>
  );
}
