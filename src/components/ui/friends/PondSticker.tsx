import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import motion from './StickerMotion.module.css';
import { StickerDetails } from './StickerDetails';
import { frogReact } from '@/lib/frogEmotes';
import { flySticker, holdSticker, useStickerFlight } from '@/lib/friends/stickerFlight';
import { playPop } from '@/lib/catchSounds';
import { hapticImpact } from '@/lib/haptics';
import { STICKERS, type Sticker, type StickerPin } from '@/lib/friends/gifts';

const StickerPopup = lazy(() => import('./StickerPopup'));

export function PinnedSticker({ pin, size, position = 'beside', mine, onManage }: {
  mine?: boolean;
  pin?: StickerPin; size: number; position?: 'beside' | 'pad' | 'avatar'; onManage?: () => void;
}) {
  const [openId, setOpenId] = useState<string>();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!pin) return;
    const update = () => setNow(Date.now());
    const timer = window.setTimeout(update, Math.max(0, pin.expiresAt - Date.now()));
    document.addEventListener('visibilitychange', update);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', update); };
  }, [pin?.expiresAt]);
  const held = useStickerFlight(state => !!mine && !!pin && state.id === pin.id);
  const from = useStickerFlight(state => held ? state.from : undefined);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!from || !button.current) return;
    return flySticker(button.current, from, {
      tilt: -12,
      onImpact: () => {
        playPop(4);
        hapticImpact();
        frogReact('love');
      },
      onDone: () => holdSticker(),
    });
  }, [from]);
  if (!pin || pin.expiresAt <= now) return null;
  const name = STICKERS.find(s => s.id === pin.sticker)?.name;
  // Leave the strip under the neighboring lily pad clear for its name and status.
  const anchor = position === 'pad' ? 'bottom-[8%] right-[82%]'
    : position === 'avatar' ? '-bottom-1.5 -left-1.5' : 'bottom-[21%] right-[81%]';
  const style = { width: size };
  const art = <PondSticker id={pin.sticker} size={size} />;
  if (!mine) return <span role="img" aria-label={name} style={style}
    className={`pointer-events-none absolute z-10 -rotate-12 ${anchor}`}>{art}</span>;
  return <>
    <button ref={button} type="button" aria-label={'View sticker, ' + name} aria-haspopup="dialog" style={style}
      className={`${held && !from ? 'invisible ' : ''}pointer-events-auto absolute z-10 -rotate-12 touch-manipulation rounded-full focus-visible:ring-2 focus-visible:ring-white motion-safe:transition-transform motion-safe:active:scale-95 ${anchor}`}
      onClick={() => setOpenId(pin.id)}>{art}</button>
    {openId === pin.id && <Suspense fallback={null}>
      <StickerPopup pin={pin} onClose={() => setOpenId(undefined)} onManage={onManage} />
    </Suspense>}
  </>;
}

const face = 'M19 48C12 28 34 19 42 34Q50 32 58 34C68 18 88 30 81 48C100 80 74 89 50 89S1 78 19 48Z';
const star = 'M0-10Q1-1 8 0Q1 1 0 10Q-1 1-8 0Q-1-1 0-10';
const heart = 'M50 91C46 88 24 76 30 64Q37 53 50 64Q63 53 70 64C76 76 54 89 50 91Z';

export function PondSticker({ id, size = 80, tilt = 0 }: { id: Sticker['id']; size?: number; tilt?: number }) {
  const paint = useId();
  const svg = useRef<SVGSVGElement>(null);
  const plus = STICKERS.find(s => s.id === id)?.plus;
  useEffect(() => {
    const node = svg.current;
    if (!node || !plus) return;
    let visible = !('IntersectionObserver' in window);
    const sync = () => node.toggleAttribute('data-paused', !visible || document.hidden);
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer?.observe(node);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', sync);
      node.removeAttribute('data-paused');
    };
  }, [plus]);
  const cosmic = id === 'cosmic';
  const magic = id === 'rainbow';
  const party = id === 'party';
  const hug = id === 'hug';
  const colors = ['cosmic','wizard','disco','sleep','butterfly','game','ninja','fortune'].includes(id) ? ['#dccbff', '#9382ed'] :
    ['rainbow','bunny','unicorn','bow','cherry','daisy','pearl','valentine','sushi','rose'].includes(id) ? ['#ffcad7', '#ec82ac'] :
    ['diamond','winter','angel','rain','rocket','sailor','ghost','robot','snow','shark','scarf','cloud'].includes(id) ? ['#bdeefa', '#5ea9df'] :
    ['panda','medic'].includes(id) ? ['#fffaf3','#d8d2c9'] :
    ['bee','pumpkin','sun','dragon','pirate','duck','cat','volcano','pizza','lemon','medal'].includes(id) ? ['#ffda7f', '#f58745'] :
    ['mermaid','alien','artist','icecream'].includes(id) ? ['#89f3df','#40bfa9'] : ['#ccdf75', '#80ad46'];
  return (
    <svg ref={svg} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true"
      className={`max-w-full shrink-0 overflow-visible drop-shadow-[0_3px_2px_rgba(46,39,20,0.19)] ${plus ? motion.live : ''}`}
      fill="#1c302d" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={paint} x2="0" y2="1">
          <stop stopColor={colors[0]} /><stop offset="1" stopColor={colors[1]} />
        </linearGradient>
      </defs>
      {/* Rotate the vector artwork before the browser rasterizes the drop shadow. */}
      <g transform={tilt ? `rotate(${tilt} 50 50)` : undefined}>
      {magic && <g data-motion="arc">{['#fff','#fa8195','#ffc454','#fff69d','#83dec3','#9c9df4'].map((stroke, i) =>
        <path key={i} d="M10 49a40 40 0 0 1 80 0" fill="none" stroke={stroke}
          strokeWidth={i ? 5 : 11} transform={`translate(0 ${i * 4})`} />)}</g>}
      {cosmic && <circle cx="48" cy="48" r="43" fill="#494393" stroke="white" strokeWidth="4" />}
      <g data-motion={plus ? id : undefined}>
      <g transform={party ? 'rotate(-10 50 56)' : hug ? 'rotate(6 50 55)' : undefined}>
        <path d={face} fill={`url(#${paint})`} stroke="white" strokeWidth="4" />
        <ellipse cx="50" cy="77" rx="23" ry="11" fill="#fff1d2" />
        {[30,70].map((x,i) => <g key={x}>
          <ellipse cx={x + (i ? 4 : -4)} cy="56" rx="6" ry="3.8" fill="#ff9c99" />
          {hug || cosmic || ['sleep','music','angel','sun','winter','cloud','cocoa','rose','melon','scarf','sushi','lemon'].includes(id) || (i && ['bloom','bow','pirate','cherry','bee','cat','carrot','artist','rockstar','pizza','mermaid','daisy','pearl'].includes(id)) ?
            <path d={`M${x-6} 44q6 ${cosmic ? 8 : -10} 12 0`} stroke="#20352f" strokeWidth="3.6" fill="none" />
            : <><ellipse cx={x} cy="42" rx="7" ry="8.5" />
              {magic || id === 'royal' ? <path d={star} fill="#fff8a2" transform={`translate(${x} 41) scale(.57)`} /> :
                <circle cx={x - 2} cy="39" r="2.6" fill="white" />}</>}
        </g>)}
        {party || magic || ['cake','sun','music','disco','rocket','dragon','ghost','medal','alien','valentine','balloon','game','rockstar','volcano','butterfly'].includes(id) ? <><path d="M41 50Q50 52 59 50C57 65 43 65 41 50" />
          <path d="M45 58Q50 53 55 58Q50 64 45 58" fill="#ff8697" /></> :
          <path d="M43 51Q50 59 57 51" stroke="#20352f" strokeWidth="3.5" fill="none" />}
        {hug && <><path d={heart} stroke="#fff" strokeWidth="3.5" fill="#fa5576"/>
          <path d="M34 68q2-6 8-5" fill="none" stroke="#ffb7b8" strokeWidth="3"/>
          {[32,68].map(x => <ellipse key={x} cx={x} cy="74" rx="7" ry="5.5" fill="#a3c554" stroke="#739c40" strokeWidth="2" />)}</>}
        {id === 'bloom' && <g transform="translate(70 23) rotate(12)">
          {[0,72,144,216,288].map(r => <circle key={r} cy="-9" r="7" transform={`rotate(${r})`} fill="#fff" />)}
          <circle r="7" fill="#ffbe41" /><circle cx="-2" cy="-2" r="2" fill="#fff798" />
        </g>}
        {party && <>
          <path d="M35 32L46 6L61 32Q49 37 35 32" fill="#ff7789" stroke="white" strokeWidth="4"/>
          <path d="M37 28L53 19L56 25L44 33L35 32Z" fill="#ffda61" />
          <circle cx="46" cy="7" r="5.5" fill="#ffce45" stroke="white" strokeWidth="2" />
          <path d="M16 26l-4-9M83 24l8-5M8 56l-5-3" stroke="#fb7968" strokeWidth="5"/>
          <path d="M26 10l-2-4M86 35l7 3M70 13l3-8" stroke="#71c7d7" strokeWidth="5"/>
        </>}
        {id === 'royal' && <g data-motion="crown"><g transform="rotate(7 50 26)">
          <path d="M34 31L28 11L42 19L50 5L58 19L72 11L66 31Q50 35 34 31Z" fill="#ffcb39" stroke="#fff" strokeWidth="4" />
          <path d="M35 29Q50 32 65 29" stroke="#e39321" strokeWidth="5" />
          <path d="M50 17L55 23L50 29L45 23Z" fill="#ff637d" />
        </g></g>}
      </g>
      <StickerDetails id={id} />
      {cosmic && <path d="M86 19C73 99 13 68 9 41C-8 85 43 108 74 83Q100 62 86 19Z" fill="#ffe387" stroke="white" strokeWidth="3" />}
      </g>
      {(magic || cosmic || id === 'royal') && [[13,32],[84,73],[95,50],[21,79],[64,10]].map(([x,y],i) =>
        <g key={i} transform={`translate(${x} ${y}) scale(${i%2 ? .6 : .89})`}>
          <path data-motion="twinkle" style={{ animationDelay: `${i * .32}s` }} d={star} stroke="white" strokeWidth="2.5" fill="#ffc02e" />
        </g>)}
      </g>
    </svg>
  );
}
