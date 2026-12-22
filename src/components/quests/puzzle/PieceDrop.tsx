import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { hapticHeavy, hapticImpact, hapticSuccess, hapticTick } from '@/lib/haptics';
import { playPuzzlePiece, playSuccess, playThwip } from '@/lib/catchSounds';
import type { Drop } from '@/lib/quests/puzzle';
import { PieceBack, PieceFront, PieceShape } from './PuzzlePiece';
import styles from './Puzzle.module.css';

export type DropPhase = 'wrapped' | 'spin' | 'shown' | 'place' | 'landing';

const LAYERS = [-7, -5, -3, -1, 1, 3, 5];
const SPARKS = [
  [-96, -52, 12], [104, -38, 15], [-116, 34, 9], [92, 58, 10], [-62, 92, 13], [126, 12, 8], [48, -98, 9], [-34, -106, 11],
];

function centre(element: Element) {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, width: rect.width };
}

function Ribbon({ half }: { half: 'back' | 'front' }) {
  return (
    <svg aria-hidden className={styles.ribbon} data-half={half} viewBox="-100 -40 200 80">
      <ellipse rx="92" ry="27" pathLength="100" />
    </svg>
  );
}

export function PieceDrop({ drop, phase, setPhase, scene, dock, findSlot, onLand }: {
  drop: Drop;
  phase: DropPhase;
  setPhase: (phase: DropPhase) => void;
  scene: RefObject<HTMLElement | null>;
  dock: RefObject<HTMLElement | null>;
  findSlot: () => HTMLElement | null;
  onLand: () => void;
}) {
  const reduced = useReducedMotion();
  const body = useRef<HTMLButtonElement>(null);
  const [ready, setReady] = useState(false);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  const turn = useMotionValue(180);
  const lift = useMotionValue(0);
  const side = useTransform(turn, angle => Math.abs(Math.cos(angle * Math.PI / 180)) < .14 ? 1 : 0);
  const dragged = useRef(false);
  const rest = useRef({ x: 0, y: 0, scale: 1 });

  useEffect(() => {
    const quick = reduced ? { duration: 0 } : null;
    if (phase === 'spin') {
      void animate(turn, 720, quick ?? { duration: 1.15, ease: [.16, .84, .3, 1] });
      void animate(lift, [0, -56, 0], quick ?? { duration: .95, times: [0, .38, 1], ease: ['easeOut', 'easeIn'] });
      const timer = window.setTimeout(() => {
        hapticSuccess();
        playSuccess();
        setPhase('shown');
      }, reduced ? 0 : 820);
      return () => window.clearTimeout(timer);
    }
    if (phase === 'shown') {
      const timer = window.setTimeout(() => setPhase('place'), 1700);
      return () => window.clearTimeout(timer);
    }
    if (phase !== 'place' || !scene.current || !dock.current || !body.current) return;
    const middle = centre(scene.current);
    const spot = centre(dock.current);
    const slot = findSlot();
    const size = (slot?.offsetWidth ?? 90) / body.current.offsetWidth;
    rest.current = { x: spot.x - middle.x, y: spot.y - middle.y, scale: Math.min(1, size * (drop.duplicate ? 1.9 : 1.08)) };
    const spring = quick ?? { type: 'spring' as const, stiffness: 210, damping: 24 };
    const moves = [
      animate(x, rest.current.x, spring),
      animate(y, rest.current.y, spring),
      animate(scale, rest.current.scale, spring),
    ];
    const timer = window.setTimeout(() => setReady(true), reduced ? 0 : 320);
    return () => { window.clearTimeout(timer); moves.forEach(move => move.stop()); };
  }, [phase, reduced, setPhase, scene, dock, findSlot, drop.duplicate, x, y, scale, turn, lift]);

  const place = useCallback(async () => {
    const slot = findSlot();
    if (!slot || !scene.current || !body.current) return onLand();
    setPhase('landing');
    const middle = centre(scene.current);
    const spot = centre(slot);
    const fit = spot.width / body.current.offsetWidth;
    if (!reduced) {
      playThwip();
      const glide = { duration: .24, ease: [.2, .8, .3, 1] as const };
      await Promise.all([
        animate(x, spot.x - middle.x, glide),
        animate(y, spot.y - middle.y - 14, glide),
        animate(scale, fit * 1.2, glide),
      ]);
      const slam = { duration: .1, ease: 'easeIn' as const };
      await Promise.all([animate(y, spot.y - middle.y, slam), animate(scale, fit, slam)]);
    }
    hapticHeavy();
    playPuzzlePiece();
    onLand();
  }, [findSlot, onLand, reduced, scene, setPhase, x, y, scale]);

  function press() {
    if (phase === 'wrapped') {
      hapticImpact();
      playThwip({ duration: .24, reach: 1 });
      setPhase('spin');
    } else if (phase === 'shown') setPhase('place');
    else if (phase === 'place' && ready) void place();
  }

  function release() {
    if (phase !== 'place') return;
    const slot = findSlot();
    const area = slot?.parentElement?.getBoundingClientRect();
    if (body.current && area && centre(body.current).y < area.bottom + 24) return void place();
    const spring = { type: 'spring' as const, stiffness: 320, damping: 22 };
    void animate(x, rest.current.x, spring);
    void animate(y, rest.current.y, spring);
    void animate(scale, rest.current.scale, spring);
  }

  const label = phase === 'wrapped' ? 'Flip your piece' : 'Place your piece on the puzzle';
  return (
    <div className={styles.dropLayer} data-phase={phase}>
      <div aria-hidden className={styles.stamp} data-duplicate={drop.duplicate || undefined}>
        {(phase === 'shown') && (drop.duplicate ? 'DOUBLE' : 'NEW').split('').map((letter, i) => (
          <b key={i} style={{ animationDelay: `${i * 70}ms` }}>{letter}</b>
        ))}
      </div>
      <span aria-hidden className={styles.shadow} />
      <motion.button ref={body} type="button" aria-label={label} className={styles.drop}
        style={{ x, y, scale }}
        drag={phase === 'place' && ready} dragMomentum={false} dragElastic={1}
        onDragStart={() => { dragged.current = true; hapticTick(); void animate(scale, rest.current.scale * 1.12, { duration: .16 }); }}
        onDragEnd={release}
        onPointerDown={() => { dragged.current = false; }}
        onClick={() => { if (!dragged.current) press(); }}>
        <motion.span className={styles.lift} style={{ y: lift }}>
          <span className={styles.float}>
            {phase === 'spin' && <Ribbon half="back" />}
            <motion.span className={styles.slab} style={{ opacity: side }} />
            <motion.span className={styles.spinner} style={{ rotateY: turn }}>
              {(phase === 'wrapped' || phase === 'spin') && LAYERS.map(z => (
                <span key={z} className={styles.layer} style={{ transform: `translateZ(${z}px)` }}><PieceShape tile={drop.tile} className={styles.edge} /></span>
              ))}
              <span className={styles.face}><PieceFront tile={drop.tile} raised /></span>
              {(phase === 'wrapped' || phase === 'spin') &&
                <span className={styles.face} data-back><PieceBack tile={drop.tile} raised /></span>}
            </motion.span>
            {phase === 'spin' && <Ribbon half="front" />}
            {phase === 'shown' && <span aria-hidden className={styles.gleam}><PieceShape tile={drop.tile} /></span>}
          </span>
        </motion.span>
      </motion.button>
      {phase === 'shown' && <span aria-hidden className={styles.glitter}>
        {SPARKS.map(([left, top, size], i) => (
          <i key={i} style={{ left, top, width: size, height: size, animationDelay: `${(i * 130) % 700}ms` }} />
        ))}
      </span>}
    </div>
  );
}
