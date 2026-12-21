import { useId } from 'react';
import type { FrogLook } from './taskArt';

// Paired highlights and shadows keep the faces readable at 22–28px.
const colors = {
  lime: ['#d7fa76', '#5bb934'], mint: ['#9af8b1', '#14ab7f'],
  sky: ['#a0f1ff', '#378ddc'], lavender: ['#d9c2ff', '#9461e5'],
  pink: ['#ffb9d8', '#f45792'], honey: ['#fff281', '#ff9e21'],
  peach: ['#ffda8a', '#ed863f'], teal: ['#9cebe2', '#299ba8'],
} as const;
const palette: Record<FrogLook, keyof typeof colors> = {
  fly: 'lime', shades: 'mint', sprout: 'mint', wizard: 'lavender', bubble: 'pink', party: 'honey',
  detective: 'peach', toast: 'sky', crown: 'lime', daisy: 'mint', love: 'pink', headphones: 'lavender',
  duck: 'sky', moon: 'lavender', chef: 'peach', pirate: 'teal', cherry: 'pink', scarf: 'sky',
  honey: 'honey', cloud: 'sky', bow: 'mint', sailor: 'teal', star: 'lavender', strawberry: 'lime',
  bunny: 'pink', mushroom: 'lime', cocoa: 'peach', ninja: 'lavender', lemon: 'honey', rainbow: 'pink',
  cap: 'sky', chick: 'lime', pearl: 'teal', panda: 'mint', butterfly: 'lavender', twins: 'lime',
};

const ink = '#39283f';
const heart = 'M0 9C-23-5-6-15 0-6C6-15 23-5 0 9Z';
const star = 'M0-10 3-4 10-3 5 2 6 9 0 6-6 9-5 2-10-3-3-4Z';
const happy = new Set<FrogLook>(['daisy', 'love', 'duck', 'honey', 'cocoa', 'rainbow', 'lemon', 'twins']);
const sleepy = new Set<FrogLook>(['sprout', 'moon', 'cloud', 'scarf']);
const wink = new Set<FrogLook>(['wizard', 'cherry', 'sailor', 'cap', 'butterfly']);

function Eyes({ look }: { look: FrogLook }) {
  if (look === 'shades') return <g fill="#332c52" stroke="#332c52" strokeWidth="2">
    <path d="M5 23H28V29Q28 38 17 38T6 28ZM36 23H59L58 28Q58 38 47 38T36 29ZM28 27Q32 24 36 27"/>
    <path d="M10 30l5-5m0 9 8-9m17 5 5-5m0 9 8-9" stroke="#95dff8" />
  </g>;
  if (sleepy.has(look)) return <path d="M11 29q5 7 10 0m22 0q5 7 10 0" />;
  if (happy.has(look)) return <path d="M11 31q5-9 10 0m22 0q5-9 10 0" />;
  if (look === 'party') return <path d="m13 25 7 5-7 4m38-9-7 5 7 4" />;
  return <>
    {look === 'detective' && <g fill="#f0fbff" strokeWidth="2.4">
      <circle cx="16" cy="29" r="10" /><circle cx="48" cy="29" r="10" />
      <path d="M26 29q6-5 12 0M8 17l11-2m26 0 11 2" />
    </g>}
    {[16,48].map(x => x === 48 && wink.has(look)
      ? <path key={x} d="M43 31q5-8 10 0" />
      : <g key={x} transform={`translate(${x} ${look === 'fly' ? 27 : 29})`} stroke="none">
          <ellipse rx="5" ry="6.1" fill={ink} />
          <circle cx="-1.6" cy="-2.3" r="1.9" fill="white" />
          {look === 'star' && <path d={star} transform="scale(.5)" fill="#fff5a4" />}
        </g>)}
  </>;
}

function Mouth({ look }: { look: FrogLook }) {
  if (['bubble', 'detective', 'toast', 'cocoa', 'love', 'strawberry', 'ninja', 'fly', 'party', 'sprout'].includes(look)) return null;
  if (['headphones', 'crown', 'cap', 'rainbow', 'chick', 'star', 'twins'].includes(look)) return <g stroke="none">
    <path d="M24 35Q32 38 40 35C39 49 25 49 24 35" fill={ink}/>
    <path d="M27 42Q32 38 37 42Q32 48 27 42" fill="#ff7887"/>
  </g>;
  return <path d="M26 36q6 6 12 0" strokeWidth="2.7" />;
}

function Accessory({ look }: { look: FrogLook }) {
  switch (look) {
    case 'fly':
      return (
        <g>
          <path d="M27 37c2 3 6 3 10 0 0 15-10 16-10 0Z" fill="#ff7b90" stroke="#b23d56" strokeWidth="1.8" />
          <path d="M31 40v3" stroke="#ca425e" strokeWidth="2" />
          <path d="M33 12q-2-9 6-9M25 9l-4-2" strokeWidth="2" strokeDasharray="2 5" />
          <g transform="translate(48 8) rotate(18)" strokeWidth="2">
            <path d="M-2 3Q-13-2-8-6q5-3 8 6 4-10 9-6 4 6-8 9" fill="#c4f3ff" />
            <ellipse cy="3" rx="6" ry="4" fill="#414652" />
          </g>
        </g>
      );
    case 'shades':
      return (
        <path d="M48 1q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM16 5q1 5 5 6-4 1-5 6-1-5-5-6 4-1 5-6Z"
          fill="#ffdf52" stroke="#ac650c" strokeWidth="1.8" />
      );
    case 'sprout':
      return (
        <g strokeWidth="2.5">
          <path d="M32 21v-8M32 15Q20 18 17 6q13-3 15 9ZM32 13q1-12 16-11-1 12-16 11Z" fill="#8ce14e" />
          <path d="M51 12h8l-8 7h8" stroke="#486997" strokeWidth="2.6" />
          <ellipse cx="32" cy="38" rx="3.2" ry="2.6" fill="#593442" />
        </g>
      );
    case 'wizard':
      return (
        <g transform="rotate(-9 30 20)" stroke="#433a9b" strokeWidth="1.8">
          <path d="M20 21 29 5q1-3 5-3l10 4-8 2 7 13Z" fill="#6261d9" />
          <path d="M16 20q16-4 31 0l-1 5q-15-3-30 0Z" fill="#9998ff" />
          <path d="m31 8 1 3 4 1-3 2v3l-2-2-3 2 1-3-3-2 4-1Z" fill="#ffe264" stroke="none" />
        </g>
      );
    case 'bubble':
      return (
        <g strokeWidth="2">
          <circle cx="38" cy="44" r="13" fill="#ff8bc7" stroke="#d9488a" />
          <path d="M28 42q1-6 8-7" stroke="#ffeff9" strokeWidth="3.5" />
          <circle cx="43" cy="51" r="2" fill="#f2559d" stroke="none" />
        </g>
      );
    case 'party':
      return (
        <g stroke="#aa5835" strokeWidth="1.8">
          <path d="M21 21 35 3l7 20Z" fill="#ff7c74" />
          <path d="M28 15l9-2m-13 7 15-3" stroke="#fff08f" strokeWidth="3" />
          <circle cx="35" cy="5" r="3.5" fill="#ffdf48" />
          <path d="m5 9 3 3m45-6-1 4M17 6l1 2" stroke="#ef516b" strokeWidth="3.5" />
          <path d="M27 36q5 2 10 0-4 13-10 0Z" fill="#fb8189" />
        </g>
      );
    case 'detective':
      return <path d="M32 39c-7-6-9 6-14 2 0 7 10 8 14 3 4 5 14 4 14-3-5 4-7-8-14-2Z" fill="#4b2e2c" strokeWidth="2" />;
    case 'toast':
      return (
        <g transform="rotate(7 32 48)" stroke="#bc6a29" strokeWidth="1.8">
          <path d="M20 58V47q-9-10 5-11h14q14 1 5 11v11Z" fill="#ed9845" />
          <path d="M24 55V45q-7-6 3-6h10q10 0 3 6v10Z" stroke="none" fill="#ffebae" />
          <path d="m29 44 7-1 1 6-7 1Z" stroke="#e7a025" fill="#ffdb38" strokeWidth="1.5" />
        </g>
      );
    case 'crown':
      return <g stroke="#e5911d" strokeWidth="1.6">
        <path d="M15 7l10 6 7-11 7 11 10-6-4 15H19Z" fill="#ffcd29"/>
        <path d="M20 18h24" stroke="#ffe985" strokeWidth="4"/>
        <path d="M32 10l4 6-4 5-4-5Z" fill="#ff4967" stroke="none"/>
      </g>;
    case 'daisy':
      return <g transform="translate(46 15) rotate(15)" stroke="none">
        {[0,60,120,180,240,300].map(a => <ellipse key={a} rx="5" ry="8" cy="-7" transform={`rotate(${a})`} fill="#fff" stroke="#f8c6d0" strokeWidth="1"/>)}
        <circle r="7" fill="#ffab21"/><circle r="5" cy="-1" fill="#ffe15a"/>
      </g>;
    case 'love':
      return <g stroke="none">
        <path d={heart} transform="translate(32 46) scale(1.6)" fill="#e33963"/>
        <path d={heart} transform="translate(32 44) scale(1.5)" fill="#ff5878"/>
        <path d="M20 39q2-5 6-3" stroke="#ffcbd2" strokeWidth="3"/>
        <path d={heart} transform="translate(36 9) rotate(16) scale(.72)" fill="#ff6788"/>
      </g>;
    case 'headphones':
      return <g stroke="#483179" strokeWidth="6">
        <path d="M6 33C4-3 60-3 58 33"/>
        <path d="M11 16Q31-7 53 16" stroke="#a686fc" strokeWidth="4"/>
        {[6,58].map(x => <rect key={x} x={x-5} y="27" width="10" height="20" rx="5" fill="#fd8ccb" strokeWidth="2.5"/>)}
      </g>;
    case 'duck':
      return <g stroke="none">
        <path d="M19 16L15 7Q23 11 28 9L44 8Q49 22 25 21Z" fill="#ffb522"/>
        <circle cx="37" cy="9" r="9" fill="#ffdf43"/><circle cx="39" cy="7" r="2" fill={ink}/>
        <ellipse cx="46" cy="11" rx="5" ry="2.6" fill="#ff742c"/>
        <ellipse cx="26" cy="14" rx="7" ry="4.5" fill="#ffec6f"/>
      </g>;
    case 'moon':
      return <g stroke="none">
        <path d="M33 2C22 15 39 22 46 13Q42 26 27 22C16 18 19 1 33 2" fill="#ffce35"/>
        <path d={star} transform="translate(44 7) scale(.62)" fill="#ffb71b"/>
        <circle cx="12" cy="10" r="3" fill="#ffdd48"/>
      </g>;
    case 'chef':
      return <g fill="#fffefe" stroke="#bfbada" strokeWidth="1.6">
        <path d="M20 23v-6C7 14 15 0 24 6Q32-4 40 6C51 0 57 15 44 17v6Z"/>
        <path d="M22 19H42M28 18l-2-6m10 6 2-6"/>
      </g>;
    case 'pirate':
      return <g>
        <path d="M7 12L55 37" strokeWidth="4"/>
        <circle cx="48" cy="29" r="10" fill="#433857" strokeWidth="1.5"/>
        <path d="M5 22Q29-6 57 17L55 21Q30 14 5 25ZM53 15l9-9-1 12Z" fill="#f75156" stroke="none"/>
        <path d="M21 15l5 1m9-4 4 1" stroke="#ffbf95" strokeWidth="3"/>
      </g>;
    case 'cherry':
      return <g stroke="#519034" strokeWidth="2.6">
        <path d="M21 16 32 3 41 15M32 3Q48-2 48 7Q36 10 32 3" fill="#77c644"/>
        {[22,41].map(x => <g key={x} stroke="none">
          <circle cx={x} cy="15" r="8" fill="#df2353"/><circle cx={x} cy="13" r="6.5" fill="#ff4662"/><circle cx={x-2} cy="12" r="2" fill="#ffbcc8"/>
        </g>)}
      </g>;
    case 'scarf':
      return <g stroke="none">
        <path d="M39 47l8-1 2 15-11 1Z" fill="#d33255"/>
        <path d="M7 43Q32 51 57 43" stroke="#e2314a" strokeWidth="11"/>
        <path d="M7 41Q32 49 57 41" stroke="#ff686e" strokeWidth="7"/>
        <path d="M18 43l-2 5m13-3-1 5m12-5 1 5m9-7 2 5" stroke="#ffead5" strokeWidth="4"/>
      </g>;
    case 'honey':
      return <g transform="translate(32 15) rotate(10)" stroke="#60362b" strokeWidth="1.7">
        <path d="M0 0C-26-6-9-23 0-5C9-23 26-6 0 0" fill="#b9ecff" stroke="#75bce2"/>
        <ellipse rx="12" ry="8" fill="#ffcb32"/>
        <path d="M-6-6v12M1-7V7" strokeWidth="4"/><circle cx="7" cy="-1" r="1" fill="#663b22"/>
      </g>;
    case 'cloud':
      return <g stroke="none">
        <path d="M18 21C3 21 8 5 19 10C23-3 39 0 41 9C55 4 60 21 46 21Z" fill="#fff" stroke="#b8ccec" strokeWidth="1.7"/>
        <path d="M6 9l-2 4M58 6l-2 4" stroke="#44aff0" strokeWidth="4"/>
      </g>;
    case 'bow':
      return <g transform="translate(41 14) rotate(14)" stroke="#cd285e" strokeWidth="1.5">
        <path d="M0 0Q-19-20-18-4Q-21 16 0 4Q21 16 18-4Q19-20 0 0Z" fill="#ff5487"/>
        <path d="M-13-5l6 3M13-5 7-2" stroke="#ffabbc" strokeWidth="3"/>
        <circle r="6" fill="#ff86a3"/>
      </g>;
    case 'sailor':
      return <g stroke="#6081bd" strokeWidth="1.5" fill="white">
        <path d="M17 19L11 6Q34 0 53 6L46 19Z"/>
        <path d="M17 19Q32 15 47 19" stroke="#3869bc" strokeWidth="6"/>
        <path d={star} transform="translate(32 11) scale(.62)" fill="#ffba25" stroke="none"/>
      </g>;
    case 'star':
      return <g stroke="none" fill="#ffce31">
        <path d={star} transform="translate(33 12) rotate(10) scale(1.1)" stroke="#ffac24" strokeWidth="1.4"/>
        <path d="M30 10l2-4" stroke="#fff6af" strokeWidth="3"/>
        <path d={star} transform="translate(54 8) scale(.55)"/>
      </g>;
    case 'strawberry':
      return <g stroke="none">
        <path d="M18 45C14 28 51 28 46 45Q32 74 18 45" fill="#ff4154"/>
        <path d="M32 36L20 30L24 37L18 42L30 39L32 44L36 39L45 42L40 36L43 30Z" fill="#46a533"/>
        <path d="M24 44v1m7 4v2m8-7v1" stroke="#ffe887" strokeWidth="3"/>
      </g>;
    case 'bunny':
      return <g stroke="#ef9ab1" strokeWidth="1.3">
        {[-1,1].map(d => <g key={d} transform={`translate(${32+d*12} 11) rotate(${d*14})`}>
          <ellipse rx="7" ry="11" fill="#fff5f2"/><ellipse rx="3.2" ry="8" fill="#ff99bc" stroke="none"/>
        </g>)}
      </g>;
    case 'mushroom':
      return <g stroke="none">
        <path d="M23 13H41L40 23H24Z" fill="#ffefd0"/>
        <path d="M10 17C14-4 50-4 54 17Q32 21 10 17" fill="#f7524f"/>
        <circle cx="26" cy="10" r="5" fill="white"/><circle cx="43" cy="12" r="3" fill="white"/>
      </g>;
    case 'cocoa':
      return <g strokeWidth="3">
        <path d="M43 42C58 36 56 54 44 52" stroke="#17a6bb"/>
        <path d="M17 39H46Q46 59 37 59H25Q17 59 17 39" stroke="none" fill="#31c6cf"/>
        <ellipse cx="31" cy="39" rx="13" ry="3.5" fill="#854531" stroke="#96f7ff" strokeWidth="2"/>
        <path d="M24 39h4m2-8q5-5 0-9m4 16h3" stroke="white"/>
      </g>;
    case 'ninja':
      return <g stroke="none" fill="#383858">
        <path d="M6 22Q31 14 58 22L56 14Q31 5 8 15ZM6 36Q32 41 58 36V47Q30 60 6 47Z"/>
        <path d="M57 18L63 3L52 11L47 1L43 14Z" fill="#ff516a"/>
      </g>;
    case 'lemon':
      return <g transform="rotate(15 32 12)">
        <path d="M14 17a18 15 0 0 1 36 0Z" fill="#ffe456" stroke="#f1ac14"/>
        <path d="M17 16h30M32 4v12m-10-9 10 9 10-9" stroke="#fff8d4" strokeWidth="2.5"/>
        <path d="M11 16Q1 11 6 4Q17 5 11 16" fill="#60b74b" stroke="none"/>
      </g>;
    case 'rainbow':
      return <g strokeWidth="4.5">
        {['#ff727f','#ffcd44','#75d772','#65bcff'].map((stroke,i) => <path key={stroke} d={`M${10+i*4} 21a${22-i*4} ${18-i*4} 0 0 1 ${44-i*8} 0`} stroke={stroke}/>)}
      </g>;
    case 'cap':
      return <g stroke="none" transform="rotate(-10 32 16)">
        <path d="M13 17C15-3 48-3 50 19Z" fill="#3676de"/>
        <path d="M15 16C22-4 37 1 37 16Z" fill="#5ca4fc"/>
        <path d="M10 20Q32 10 59 20Q60 27 39 22Q26 20 10 20" fill="#3051b8"/>
        <path d={star} transform="translate(28 10) scale(.6)" fill="#ffe357"/>
      </g>;
    case 'chick':
      return <g stroke="none">
        <ellipse cx="32" cy="13" rx="13" ry="11" fill="#ffce36"/>
        <ellipse cx="32" cy="10" rx="11" ry="8" fill="#ffe979"/>
        <circle cx="26" cy="12" r="2" fill={ink}/><circle cx="38" cy="12" r="2" fill={ink}/>
        <path d="M27 16L32 13L37 16L32 20Z" fill="#ff8221"/>
      </g>;
    case 'pearl':
      return <g stroke="#b666bf" strokeWidth="1.4">
        <path d="M28 22C2 13 14 0 23 7Q32-4 41 7C52 0 61 13 36 22Z" fill="#ffa6dc"/>
        <path d="M23 7l6 10m12-10-6 10" stroke="#ffe0fa"/>
        <circle cx="32" cy="18" r="7" fill="#fdf6ff"/>
      </g>;
    case 'panda':
      return <g fill="#39384e" stroke="none">
        <circle cx="16" cy="9" r="8"/><circle cx="48" cy="9" r="8"/>
        <path d="M11 20Q13 2 32 3T53 20Z" fill="white" stroke="#bbbcd5" strokeWidth="1.5"/>
        <ellipse cx="22" cy="13" rx="4.5" ry="5"/><ellipse cx="42" cy="13" rx="4.5" ry="5"/><ellipse cx="32" cy="16" rx="3" ry="2"/>
      </g>;
    case 'butterfly':
      return <g transform="translate(43 12) rotate(22)" stroke="#b83788" strokeWidth="1.6">
        <path d="M0 0C-18-22-21-3-11 1C-23 12-6 16 0 4C6 16 23 12 11 1C21-3 18-22 0 0Z" fill="#ff88c3"/>
        <path d="M0-3V7" strokeWidth="4"/><path d="M-9-3l2 1m16-1-2 1" stroke="#fff3ad" strokeWidth="4"/>
      </g>;
    case 'twins':
      return <path d={heart} transform="translate(32 11)" fill="#fc6387" stroke="none"/>;
  }
}

function Face({ look, skin, shade }: { look: FrogLook; skin: string; shade: string }) {
  return <g>
    <path d="M5 49Q2 43 6 35C-2 18 16 9 26 20Q32 19 38 20C49 8 66 19 58 35Q62 43 59 49C54 62 10 62 5 49" fill={skin} stroke="none"/>
    <path d="M11 52Q17 41 32 41T53 52Q32 63 11 52" fill="#fff9d9" stroke="none"/>
    <path d="M9 23q3-4 8-4m26 2q3-3 8-1" stroke="white" strokeOpacity=".63" strokeWidth="2.8"/>
    <path d="M10 37h4m36 0h4" stroke="#ff9393" strokeWidth="4.2"/>
    <Eyes look={look}/><Mouth look={look}/>
    {look !== 'twins' && <Accessory look={look}/>}
    {[0,1].map(i => <g key={i} transform={i ? 'translate(64 0) scale(-1 1)' : undefined}>
      <path d="M2 54C2 41 18 40 19 53Q19 61 13 59Q10 62 7 59Q2 60 2 54" fill={skin} stroke={shade} strokeWidth="1"/>
      <path d="M6 50Q7 48 10 48" stroke="white" strokeOpacity=".55" strokeWidth="2.5"/>
    </g>)}
  </g>;
}

export function TaskFrog({ look }: { look: FrogLook }) {
  const id = useId();
  const [light, shade] = colors[palette[look]];
  const face = <Face look={look} skin={`url(#${id})`} shade={shade}/>;
  return <svg aria-hidden viewBox="0 0 64 64" className="size-[1.16em] overflow-visible" fill="none"
    stroke={ink} strokeWidth="3.3" strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <radialGradient id={id} cx="39%" cy="18%" r="85%">
        <stop stopColor="#fff" stopOpacity=".96"/><stop offset=".21" stopColor={light}/>
        <stop offset=".59" stopColor={light}/><stop offset="1" stopColor={shade}/>
      </radialGradient>
    </defs>
    {look === 'twins' ? <>
      <Accessory look="twins"/>
      <g transform="translate(24 5) scale(.65) rotate(9 32 40)"><Face look="twins" skin="#ff92b4" shade="#eb739a"/></g>
      <g transform="translate(-2 15) scale(.7) rotate(-9 32 40)">{face}</g>
    </> : face}
  </svg>;
}
