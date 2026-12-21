import type { Sticker } from '@/lib/friends/gifts';

const cream = '#fff7e4';
const gold = '#ffca45';
const rose = '#f65775';
const sky = '#59c5f2';
const ink = '#243433';
const shine = 'M0-9Q1-1 8 0Q1 1 0 9Q-1 1-8 0Q-1-1 0-9';
function Gem({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y})`}>
    <path data-motion="twinkle" style={{ animationDelay: x > 50 ? ".5s" : "0s" }} d={shine} fill={gold} stroke="#fff" strokeWidth="2" />
  </g>;
}

function Specs({ disco }: { disco?: boolean }) {
  return <g strokeWidth="3">
    <path d="M15 39Q50 43 85 39" stroke={ink} fill="none" />
    {[30, 70].map(x => <g key={x} transform={`translate(${x} 42)`}>
      <path stroke={disco ? gold : ink} fill={disco ? '#a437ba' : '#243348'}
        d={disco ? 'M0 -14L5 -6L15 -5L9 3L10 13L0 9L-10 13L-9 3L-15 -5L-5 -6Z' : 'M-13-5Q0-8 13-5Q12 11 0 10Q-12 10-13-5'} />
      <path stroke="#fff" d="M-6 2L-2-3M0 4L4-1" opacity=".7"/>
    </g>)}
  </g>;
}

export function StickerDetails({ id }: { id: Sticker['id'] }) {
  switch (id) {
    case 'coffee': return <>
      <path d="M62 69Q80 65 73 78Q69 83 61 81" fill="none" stroke={cream} strokeWidth="6" />
      <path d="M32 66H65Q64 90 56 90H41Q34 90 32 66" fill={cream} />
      <ellipse cx="48.5" cy="66" rx="16.5" ry="4" fill="#8c4f33" stroke={cream} strokeWidth="3" />
      <path d="M45 61C39 55 47 54 44 47M53 61Q48 57 54 54" stroke="#fff" strokeWidth="3" fill="none" />
      <circle cx="49" cy="79" r="6" fill="#bf7145" /><path d="M47 83l4-8" stroke={cream} strokeWidth="2"/>
    </>;
    case 'berry': return <g transform="rotate(18 51 19)">
      <path d="M33 16Q32 7 50 11Q69 6 67 18C62 41 39 45 33 16" fill={rose} stroke="white" strokeWidth="3"/>
      <path fill="#408954" d="M34 6L45 7L50 0L54 7L65 5L59 14L51 12L43 16Z"/>
      <path stroke="#ffe092" strokeWidth="3" d="M42 20v1M51 23v1M59 17v1M52 30v1"/>
    </g>;
    case 'focus': return <>
      <path d="M18 35C21 0 80 0 82 35" stroke="#254752" fill="none" strokeWidth="7"/>
      {[15,85].map(x => <rect key={x} x={x-7} y="34" width="14" height="26" rx="6" fill={sky} stroke="#254752" strokeWidth="4"/>)}
      <path d="M26 68Q39 66 50 72Q62 66 74 68V88Q63 85 50 91Q39 85 26 88Z" fill={cream} stroke="#935048" strokeWidth="3"/>
      <path d="M50 73V89M32 74l10 1M58 75l10-1" stroke="#d39f72" strokeWidth="2"/>
    </>;
    case 'sleep': return <>
      <path d="M27 22Q50-5 76 19Q61 16 57 34Z" fill="#9b89ed" stroke="white" strokeWidth="3"/>
      <path stroke="#ded5ff" strokeWidth="8" d="M24 23L58 33"/><circle cx="76" cy="19" r="7" fill="white"/>
      <path d="M8 16h10L8 27h10M76 5h7l-7 7h7" stroke="#5374c8" strokeWidth="3" fill="none"/>
    </>;
    case 'sun': return <>
      <circle cx="48" cy="21" r="14" fill={gold} stroke="#fff" strokeWidth="3" />
      {[-90,-45,0,45,90].map(a => <path key={a} transform={`rotate(${a} 48 21)`} d="M48 1v3" stroke="#f59836" strokeWidth="4"/>)}
      <path d="M10 55L3 51M91 25L95 17M15 33L8 28" stroke={gold} strokeWidth="5" />
    </>;
    case 'cool': return <><Specs/><Gem x={86} y={24}/></>;
    case 'clover': return <g transform="translate(65 20) rotate(18)">
      <path d="M-14 20Q-2 16 0 0" stroke="#177043" strokeWidth="4" fill="none"/>
      {[0,90,180,270].map(a => <path key={a} transform={`rotate(${a})`} d="M0 1C-18-7-8-23 0-15C11-23 16-8 0 1" fill="#41c771" stroke="#1e874c" strokeWidth="1.5"/>)}
      <circle r="4" fill="#bdff80"/>
    </g>;
    case 'mail': return <g transform="rotate(-8 50 76)">
      <rect x="27" y="63" width="46" height="28" rx="4" fill="#fff2da" stroke="white" strokeWidth="4"/>
      <path d="M28 64L50 79L72 64M29 89L44 76M71 89L56 76" fill="none" stroke="#d29d73" strokeWidth="2.5"/>
      <path d="M50 84C30 72 46 66 50 73C55 66 70 72 50 84" fill={rose}/>
    </g>;
    case 'chef': return <>
      <g data-motion="toque">
        <path d="M32 29L31 22C12 17 25 0 37 8Q49-5 61 8C76 1 85 21 68 22L67 30Z" fill="white" stroke="#ccd5e3" strokeWidth="2"/>
        <path d="M42 24l-2-8M57 24l2-8" stroke="#ccd5e3" strokeWidth="3"/>
      </g>
      <path d="M26 65L49 71L72 65L65 76L54 78L65 88L49 83L33 89L42 78L31 76Z" fill="#de4158"/>
    </>;
    case 'music': return <>
      <path d="M39 22V9L60 4V18" stroke="#9a4bc4" fill="none" strokeWidth="6"/>
      <ellipse cx="34" cy="22" rx="8" ry="6" fill="#9a4bc4"/><ellipse cx="55" cy="18" rx="8" ry="6" fill="#9a4bc4"/>
      <path d="M85 23V8l8 5" stroke={rose} strokeWidth="4" fill="none"/><ellipse cx="81" cy="23" rx="6" ry="5" fill={rose}/>
      <Gem x={10} y={37}/>
    </>;
    case 'toast': return <g transform="rotate(8 50 76)">
      <path d="M33 90V73Q21 57 50 57Q80 57 67 73V90Z" fill="#ffe2a0" stroke="#bc6f37" strokeWidth="5"/>
      <rect x="42" y="66" width="16" height="14" rx="4" fill={gold} stroke="#fff7ad" strokeWidth="2"/>
    </g>;
    case 'pumpkin': return <>
      <path d="M50 16Q49 5 57 4" fill="none" stroke="#507737" strokeWidth="6"/>
      {[34,50,66].map(x => <ellipse key={x} cx={x} cy="21" rx="13" ry="12" fill="#ff9d2e" stroke="#e36c20" strokeWidth="2"/>)}
      <path d="M35 21l4-7 5 7M65 21l-4-7-5 7M41 25h18q-10 10-18 0" fill="#753c28"/>
    </>;
    case 'sailor': return <>
      <path d="M26 11L50 17L74 11L66 32H34Z" fill="white" stroke="#4f89c1" strokeWidth="3"/>
      <path d="M30 21L50 25L70 21" stroke="#4f89c1" fill="none" strokeWidth="4"/>
      <circle cx="50" cy="21" r="5" fill={gold}/>
      <path d="M24 67L50 78L75 67L68 80L50 84L30 80Z" fill="#3073b9"/>
    </>;
    case 'rain': return <>
      <path d="M54 6V2M52 21L46 36" stroke="#6f4647" strokeWidth="4"/>
      <path d="M13 22Q54-14 87 29Q75 22 63 29Q49 20 37 27Q25 20 13 22" fill="#f96c82" stroke="white" strokeWidth="3"/>
      <path d="M37 26Q43 10 54 7Q64 15 63 28Q50 21 37 26" fill="#ffe284"/>
      <path data-motion="drops" d="M9 35l-3 7M93 42l-3 7M17 12l-3 6" stroke={sky} strokeWidth="5"/>
    </>;
    case 'bunny': return <>{[36,64].map(x => <g key={x} data-motion={x < 50 ? "left-ear" : "right-ear"}><ellipse cx={x} cy="17" rx="7" ry="15" transform={`rotate(${x-50} ${x} 17)`} fill="#ffb1c7" stroke="white" strokeWidth="5"/></g>)}
      <path d="M45 55v6h10v-6" fill="white"/></>;
    case 'bee': return <>
      <g data-motion="antennae">
        <path d="M39 31L30 9M61 31L70 9" stroke={ink} strokeWidth="4"/>
        <circle cx="30" cy="9" r="6" fill={gold} stroke={ink} strokeWidth="3"/><circle cx="70" cy="9" r="6" fill={gold} stroke={ink} strokeWidth="3"/>
      </g>
      <path d="M27 70Q50 78 73 70M32 80Q50 87 68 80" fill="none" stroke="#5c4232" strokeWidth="6"/>
    </>;
    case 'cherry': return <>
      <path d="M34 22L51 6L67 22" fill="none" stroke="#438856" strokeWidth="4"/>
      <path d="M51 6Q64-6 74 7Q64 13 51 6" fill="#7cc251"/>
      {[34,67].map(x => <g key={x}><circle cx={x} cy="21" r="10" fill="#ed3753" stroke="white" strokeWidth="2"/>
        <circle cx={x-3} cy="18" r="3" fill="#ffafb8"/></g>)}
    </>;
    case 'cake': return <>
      <rect x="26" y="69" width="48" height="22" rx="4" fill="#f693b9" stroke="white" strokeWidth="3"/>
      <path d="M27 74H73M30 84H70" stroke={cream} strokeWidth="5"/>
      {[37,50,63].map(x => <g key={x}><path d={`M${x} 70v-7`} stroke={sky} strokeWidth="4"/>
        <g transform={`translate(${x} 58)`}><path data-motion="candle" style={{ animationDelay: `${(x - 37) / 80}s` }} d="M0-5Q-7 4 0 4Q7 4 0-5" fill={gold}/></g></g>)}
    </>;
    case 'bow': return <g transform="rotate(-14 41 24)">
      <path d="M41 20Q11-5 15 21Q12 43 41 23Q70 43 67 21Q72-5 41 20" fill={rose} stroke="white" strokeWidth="3"/>
      <circle cx="41" cy="22" r="8" fill="#ff97ae"/>
    </g>;
    case 'leaf': return <>
      <path d="M50 34Q48 20 51 13" stroke="#4f8f49" strokeWidth="4"/>
      <path d="M50 22Q50 0 77 5Q70 24 50 22" fill="#8bce48" stroke="white" strokeWidth="3"/>
      <path d="M50 22Q41 1 23 9Q30 30 50 22" fill="#42a564" stroke="white" strokeWidth="3"/>
    </>;
    case 'winter': return <>
      <path d="M25 25Q50-8 75 25" fill={rose} stroke="white" strokeWidth="4"/>
      <path d="M24 25H76" stroke="white" strokeWidth="10"/>
      <circle data-motion="pompom" cx="50" cy="8" r="7" fill="white" stroke="#fbdcea" strokeWidth="1.5"/>
      <path d="M22 65Q46 76 78 65" stroke="#d93052" fill="none" strokeWidth="11"/>
      <path d="M33 68l-2 7M51 71v6" stroke={cream} strokeWidth="5"/>
      <g data-motion="scarf-end">
        <path d="M68 69L76 88" stroke="#d93052" strokeWidth="11"/>
        <path d="M72 79l7-3" stroke={cream} strokeWidth="5"/>
      </g>
    </>;
    case 'wizard': return <>
      <path d="M15 31L32 22L52 3L68 6L57 13L67 24L85 31Z" fill="#6444bc" stroke="white" strokeWidth="3"/>
      <Gem x={48} y={19}/>
      <g data-motion="wand"><path d="M68 87L90 49" stroke="#803e39" strokeWidth="5"/><Gem x={90} y={46}/></g>
    </>;
    case 'angel': return <>
      <ellipse data-motion="halo" cx="50" cy="15" rx="26" ry="8" fill="none" stroke={gold} strokeWidth="6"/>
      <path data-motion="wings" d="M23 78Q-1 68 5 45Q27 53 23 78M77 78Q101 68 95 45Q73 53 77 78" fill="white" stroke="#cae5ff" strokeWidth="3"/>
    </>;
    case 'rocket': return <>
      <path data-motion="jets" d="M27 82L16 96L40 85M43 87L50 100L57 87M72 82L84 96L60 85" fill="#ff9741"/>
      <circle cx="50" cy="51" r="40" fill="none" stroke="#bdd6ed" strokeWidth="9"/>
      <path d="M19 36Q29 21 45 21" fill="none" stroke="white" strokeWidth="5"/>
      <path d="M25 81Q50 88 75 81" stroke="#457ebb" strokeWidth="7" fill="none"/>
      <Gem x={86} y={17}/>
    </>;
    case 'disco': return <><g data-motion="shades"><Specs disco/></g><Gem x={24} y={16}/><Gem x={78} y={17}/>
      <path d="M33 65Q50 73 67 65" stroke={gold} strokeWidth="5" fill="none"/><circle cx="50" cy="77" r="8" fill={gold}/></>;
    case 'dragon': return <>
      <path d="M25 30L15 8L40 23M75 30L85 8L60 23" fill={gold} stroke="white" strokeWidth="3"/>
      <g data-motion="flame">
        <path d="M48 58Q55 76 84 67L78 76L96 81Q46 102 48 58" fill="#ff673e" stroke="white" strokeWidth="2"/>
        <path d="M52 65Q59 77 76 77Q55 88 52 65" fill="#ffdb41"/>
      </g>
    </>;
    case 'diamond': return <>
      <g data-motion="jewel">
        <path d="M28 16L38 5H62L72 16L50 38Z" fill="#57d3fc" stroke="white" strokeWidth="4"/>
        <path d="M28 16H72M39 6L50 34L61 6M40 16L50 5L60 16" fill="none" stroke="#c9faff" strokeWidth="3"/>
      </g>
      <Gem x={10} y={50}/><Gem x={84} y={20}/>
    </>;
    case 'unicorn': return <>
      <path d="M27 27Q22 9 41 14T68 16Q83 22 65 28" stroke="#f382c8" strokeWidth="12" fill="none"/>
      <path d="M40 32L50 1L60 32Z" fill={gold} stroke="white" strokeWidth="3"/>
      <path d="M45 22l9-4M43 29l13-5" stroke="#fffcaf" strokeWidth="3"/><Gem x={83} y={20}/>
      <g data-motion="magic-dust" fill="#fff6a1" stroke="#ffb337" strokeWidth="1.5">
        <path d={shine} transform="translate(36 12) scale(.65)"/><circle cx="68" cy="8" r="3"/>
      </g>
    </>;
    case 'ghost': return <>
      <path d="M8 64Q11 91 5 95L24 89L37 96L50 90L65 96L79 88L95 95L92 60Q76 74 50 70Q24 74 8 64" fill="#f4f4ff" stroke="white" strokeWidth="3"/>
      <path d="M14 29L8 18L21 22L26 12L31 23L45 19Q31 36 14 29" fill="#494172"/>
      <Gem x={75} y={14}/>
    </>;
    case 'pirate': return <>
      <path d="M23 28Q35-6 73 19L90 10L84 23L97 28L76 32Z" fill="#c52b47" stroke="white" strokeWidth="3"/>
      <path d="M46 29L84 49" stroke={ink} strokeWidth="5"/><circle cx="69" cy="42" r="12" fill={ink}/>
      <circle data-motion="earring" cx="84" cy="62" r="6" stroke={gold} strokeWidth="4" fill="none"/>
    </>;
    case 'panda': return <>
      {[26,74].map(x => <g key={x}><circle cx={x} cy="22" r="11" stroke="white" strokeWidth="3" fill={ink}/>
        <ellipse cx={x < 50 ? 30 : 70} cy="42" rx="11" ry="12" fill={ink}/><circle cx={x<50?27:67} cy="39" r="4" fill="white"/></g>)}
      <ellipse cx="50" cy="48" rx="4" ry="3" />
    </>;
    case 'apple': return <>
      <path d="M50 18Q53 9 45 4" stroke="#85462e" strokeWidth="5" fill="none"/>
      <path d="M51 12Q51 1 72 3Q67 16 51 12" fill="#459855"/>
      <path d="M50 14C22 2 28 38 50 32C73 38 79 2 50 14" fill="#f5414f" stroke="white" strokeWidth="3"/>
      <path d="M39 21l2-3" stroke="white" strokeWidth="4"/>
    </>;
    case 'book': return <>
      <path d="M29 43H70" stroke="#754431" strokeWidth="3"/>
      {[30,70].map(x => <circle cx={x} cy="42" r="13" key={x} fill="#ebffff" fillOpacity=".19" stroke="#754431" strokeWidth="4"/>)}
      <path d="M22 64Q37 61 50 70Q67 60 78 64V88L50 94L22 88Z" fill="#5689c9" stroke="white" strokeWidth="3"/>
      <path d="M50 71V91M29 71l12 3" stroke="#f6dc94" strokeWidth="3"/>
    </>;
    case 'cocoa': return <>
      <path d="M33 67Q18 60 18 73Q18 83 33 80" stroke="#b5605b" strokeWidth="6" fill="none"/>
      <rect x="30" y="63" width="43" height="30" rx="9" fill="#bd5362" stroke={cream} strokeWidth="3"/>
      <ellipse cx="51" cy="64" rx="21" ry="6" fill="#7c4332" stroke={cream} strokeWidth="3"/>
      <path d="M40 62l2-2M51 62l1-2M61 64l2-3" stroke="white" strokeWidth="7"/>
      <path d="M51 87Q37 76 51 78Q65 76 51 87" fill="#ffecbd"/>
    </>;
    case 'cat': return <>
      <path d="M15 33L15 8L40 23M60 23L85 8L85 33" fill="#ffadbd" stroke="white" strokeWidth="5"/>
      <path d="M20 59L5 54M19 64L5 66M80 59L95 54M81 64L95 66" stroke={ink} strokeWidth="3"/>
      <path d="M45 46H55L50 51Z" fill={rose}/>
    </>;
    case 'melon': return <>
      <path d="M22 64H78A28 28 0 0 1 22 64Z" fill="#f7506b" stroke="#297b54" strokeWidth="6"/>
      <path d="M26 66Q50 109 74 66" stroke="#fff6b6" strokeWidth="3" fill="none"/>
      <path d="M40 70v2M50 76v2M60 70v2" stroke={ink} strokeWidth="3"/>
    </>;
    case 'game': return <>
      <path d="M26 67Q30 59 43 65H57Q71 59 75 68L81 89Q77 101 63 85H37Q22 101 19 88Z" fill="#514e77" stroke="white" strokeWidth="3"/>
      <path d="M29 75H41M35 69V81" stroke={cream} strokeWidth="4"/>
      <circle cx="62" cy="77" r="4" fill={sky}/><circle cx="70" cy="71" r="4" fill={rose}/>
    </>;
    case 'cloud': return <g fill="white" stroke="#bfdbfa" strokeWidth="2">
      <path d="M31 30C7 24 24 5 35 13C39-2 60-4 65 12C83 7 87 29 68 30Z"/>
      <circle cx="77" cy="16" r="5"/><circle cx="89" cy="9" r="3"/>
    </g>;
    case 'medic': return <>
      <rect x="30" y="6" width="40" height="25" rx="8" fill="white" stroke="#d9e4ee" strokeWidth="2"/>
      <path d="M43 18H57M50 11V25" stroke={rose} strokeWidth="6"/>
      <rect x="55" y="71" width="28" height="11" rx="5" fill="#f7b277" stroke="white" strokeWidth="2" transform="rotate(-28 69 76)"/>
    </>;
    case 'lemon': return <g transform="rotate(-15 50 21)">
      <path d="M22 27A28 23 0 0 1 78 27Z" fill="#fff66b" stroke="#eeb926" strokeWidth="4"/>
      <path d="M23 27H77M50 27L32 13M50 27V6M50 27L68 13" stroke="white" strokeWidth="3"/>
      <path d="M68 12Q70-4 91 10Q78 22 68 12" fill="#5cb251"/>
    </g>;
    case 'daisy': return <>
      {[23,50,77].map((x,i) => <g key={x} transform={`translate(${x} ${i===1 ? 16 : 23})`}>
        {[0,60,120,180,240,300].map(a => <circle key={a} transform={`rotate(${a})`} cy="-8" r="5.5" fill={i===1 ? '#ff96be':'white'}/>)}
        <circle r="6" fill={gold}/>
      </g>)}
    </>;
    case 'artist': return <>
      <path d="M22 22C16 3 73 1 79 18L65 31Z" fill="#e84c54" stroke="white" strokeWidth="3"/>
      <path d="M47 11L52 5" stroke="#cc313d" strokeWidth="6"/>
      <path d="M64 91L88 58" stroke="#975536" strokeWidth="6"/>
      <path d="M83 56L94 44Q98 63 85 63" fill="#5853ce"/>
      <path d="M31 76l9-2" stroke={sky} strokeWidth="6"/>
    </>;
    case 'school': return <>
      <path d="M30 17H70V30H30Z" fill="#213750"/><path d="M9 16L50 2L91 16L50 28Z" stroke="white" strokeWidth="3" fill="#344e71"/>
      <path d="M50 15L84 20V35" stroke={gold} fill="none" strokeWidth="3"/>
      <circle cx="84" cy="39" r="5" fill={gold}/>
    </>;
    case 'carrot': return <g transform="rotate(38 50 75)">
      <path d="M42 64Q50 60 60 64L50 98Z" fill="#ff8934" stroke="white" strokeWidth="3"/>
      <path d="M51 61L44 55M51 61L51 51M51 61L58 53" stroke="#419340" strokeWidth="5"/>
      <path d="M44 71h7M54 79h-4" stroke="#cb521f" strokeWidth="2"/>
    </g>;
    case 'scarf': return <>
      <path d="M29 70L21 91M23 65Q50 77 77 65" stroke="#4860bc" strokeWidth="14" fill="none"/>
      <path d="M19 85l9 4M34 65l-3 9M48 68l-1 9M62 67l2 9M74 63l3 7" stroke="#8ef0db" strokeWidth="5"/>
    </>;
    case 'duck': return <>
      <path d="M36 50Q50 44 64 50L66 55Q50 65 34 55Z" fill="#f6972e"/>
      <path d="M39 54H61" stroke="#b95e20" strokeWidth="2"/>
      <path d="M40 31Q24 7 43 21Q43 0 52 19Q68 5 57 30" fill="#ffd34c" stroke="white" strokeWidth="3"/>
    </>;
    case 'balloon': return <>
      <path d="M78 37Q99 50 75 77" fill="none" stroke="#82496b" strokeWidth="2.5"/>
      <path d="M78 39C49 20 68 3 82 3C104 3 100 32 78 39L81 45L72 43Z" fill="#ed5a86" stroke="white" strokeWidth="3"/>
      <path d="M75 12l-3 6" stroke="white" strokeWidth="4"/>
    </>;
    case 'pizza': return <g transform="rotate(12 50 74)">
      <path d="M23 64Q50 52 77 64L50 97Z" fill="#ffcf55" stroke="white" strokeWidth="3"/>
      <path d="M26 63Q50 53 74 63" fill="none" stroke="#b36939" strokeWidth="7"/>
      <circle cx="41" cy="69" r="5" fill="#e44939"/><circle cx="58" cy="67" r="5" fill="#e44939"/><circle cx="51" cy="81" r="5" fill="#e44939"/>
    </g>;
    case 'ninja': return <>
      <path d="M17 29Q50 9 83 29V38Q50 29 17 38Z" fill="#30385c" stroke="white" strokeWidth="2"/>
      <path d="M19 52Q50 65 81 52Q88 88 50 88Q12 88 19 52" fill="#313655"/>
      <path data-motion="ties" d="M17 33L5 16M17 33L2 34" stroke={rose} strokeWidth="7"/>
      <Gem x={50} y={28}/>
    </>;
    case 'mermaid': return <>
      <g data-motion="tail">
        <path d="M37 74Q61 95 74 65Q95 62 89 45Q72 44 73 60Q68 41 57 59L67 67Q57 81 37 68Z" fill="#34ccc0" stroke="#fff" strokeWidth="3"/>
        <path d="M45 69Q49 82 55 71M56 70Q62 76 64 65" stroke="#267994" strokeWidth="2" fill="none"/>
      </g>
      <path d="M25 6l5 8 10 1-8 7 2 10-9-6-9 5 3-10-7-7 9-1Z" fill="#ff805d" stroke="white" strokeWidth="2"/>
    </>;
    case 'volcano': return <>
      <g data-motion="eruption">
        <path d="M24 31Q7 12 30 5Q25 19 43 18L51 0Q74 19 64 22L80 12Q87 23 75 33" fill="#ff6840" stroke="white" strokeWidth="3"/>
        <path d="M31 29L42 22L50 12L60 24L71 31" fill={gold}/>
      </g>
      <path data-motion="embers" d="M15 9l-4 9M89 29l5-9" stroke={rose} strokeWidth="4"/>
    </>;
    case 'sushi': return <g data-motion="nigiri"><g transform="rotate(-8 50 19)">
      <rect x="19" y="11" width="62" height="20" rx="10" stroke="#e0dfd1" strokeWidth="2" fill="white"/>
      <rect x="16" y="4" width="68" height="15" rx="8" fill="#ff7656"/>
      <path d="M26 6l6 11M36 6l6 11M56 6l6 11M66 6l6 11" stroke="#ffccaa" strokeWidth="3"/>
      <rect x="44" y="3" width="12" height="29" rx="2" fill="#254341"/>
    </g></g>;
    case 'alien': return <>
      <path d="M50 32V10" stroke={ink} strokeWidth="4"/><circle cx="50" cy="10" r="8" fill="#ff77ad" stroke="white" strokeWidth="3"/>
      <path d="M12 61C-23 103 123 103 88 61Q50 78 12 61" fill="#7570cd" stroke="white" strokeWidth="3"/>
      <path data-motion="lights" d="M17 75L22 77M37 81h5M58 81h5M78 77l5-2" stroke="#90ffd9" strokeWidth="6"/>
    </>;
    case 'detective': return <>
      <path d="M16 30L29 21Q49-7 70 21L85 30Z" fill="#b87848" stroke="white" strokeWidth="3"/>
      <path d="M32 20H68" stroke="#634433" strokeWidth="6"/>
      <g data-motion="lens">
        <path d="M81 55L94 76" stroke="#633620" strokeWidth="9"/>
        <circle cx="70" cy="42" r="18" stroke="#39414c" strokeWidth="5" fill="#c7edfe" fillOpacity=".3"/>
        <path d="M60 39l6-6" stroke="white" strokeWidth="4"/>
      </g>
    </>;
    case 'rose': return <>
      <g data-motion="flower">
        <path d="M48 55L72 74M68 70L60 58" stroke="#267849" strokeWidth="4"/>
        <circle cx="78" cy="76" r="16" fill="#f94968" stroke="white" strokeWidth="3"/>
        <path d="M75 87Q57 64 84 69Q96 79 78 82Q70 80 77 75" stroke="#be1c50" strokeWidth="4" fill="none"/>
      </g>
    </>;
    case 'knight': return <>
      <path d="M23 29Q27 2 50 7Q73 3 77 29L50 36Z" fill="#8794ad" stroke="white" strokeWidth="3"/>
      <path d="M50 34V13" stroke="#dae7ff" strokeWidth="6"/><path d="M51 11Q63-6 85 12" stroke={rose} fill="none" strokeWidth="8"/>
      <g data-motion="shield">
        <path d="M33 64H67Q69 85 50 95Q31 85 33 64" fill="#4763aa" stroke={gold} strokeWidth="4"/>
        <Gem x={50} y={77}/>
      </g>
    </>;
    case 'butterfly': return <>
      {[0,1].map(i => <g key={i} transform={i?'translate(100 0) scale(-1 1)':undefined}>
        <g data-motion="wing">
          <path d="M22 64C-9 37 4 27 17 43L27 56C29 91 3 97 7 74Z" fill="#bc7ee7" stroke="white" strokeWidth="3"/>
          <circle cx="14" cy="51" r="4" fill="#ffb8de"/><circle cx="16" cy="76" r="4" fill="#fff1ac"/>
        </g>
      </g>)}<Gem x={50} y={22}/>
    </>;
    case 'snow': return <>
      <path d="M27 28L23 9L39 19L50 2L61 19L77 9L73 28Z" stroke="white" strokeWidth="3" fill="#82d6fa"/>
      <g data-motion="snowflake">
        {[0,60,120].map(a => <path key={a} transform={`rotate(${a} 50 21)`} d="M50 9V33" stroke="white" strokeWidth="4"/>)}
        <circle cx="50" cy="21" r="4" fill="#5667ce"/>
      </g>
      <Gem x={12} y={54}/><Gem x={89} y={44}/>
    </>;
    case 'rockstar': return <>
      <path d="M22 24L41 17L43 3L63 12L80 9L67 29L49 26L39 36Z" fill="#ff4993" stroke="white" strokeWidth="3"/>
      <path data-motion="bolt" d="M74 36L62 50H71L65 62L83 44H74L80 36Z" fill={gold} stroke="#fc6e34" strokeWidth="2"/>
    </>;
    case 'medal': return <>
      <g data-motion="champion">
        <path d="M23 62L50 86L77 62" stroke="#4282ce" strokeWidth="10" fill="none"/>
        <circle cx="50" cy="79" r="16" fill={gold} stroke="white" strokeWidth="3"/>
        <path d="M46 76l5-4v14M46 86h10" stroke="#995112" strokeWidth="4" fill="none"/>
      </g>
      <Gem x={16} y={25}/><Gem x={80} y={16}/>
    </>;
    case 'fortune': return <>
      <g data-motion="orb">
        <circle cx="50" cy="74" r="20" fill="#9681eb" stroke="white" strokeWidth="3"/>
        <path d="M37 70l6-8" stroke="#f0e4ff" strokeWidth="5"/><Gem x={55} y={73}/>
      </g>
      <path d="M34 93H66" stroke="#614a98" strokeWidth="8"/><Gem x={21} y={19}/>
    </>;
    case 'robot': return <>
      <path d="M50 27V9" stroke="#596386" strokeWidth="5"/><circle data-motion="signal" cx="50" cy="9" r="6" fill={rose}/>
      <rect x="12" y="23" width="76" height="35" rx="15" fill="#283b55" stroke="#9ab7ce" strokeWidth="5"/>
      <path data-motion="pixels" d="M26 44l5-7 5 7M64 44l5-7 5 7" stroke="#6afadc" strokeWidth="5" fill="none"/>
      <path d="M41 73h18" stroke="#3f5076" strokeWidth="6" strokeDasharray="1 8"/>
    </>;
    case 'icecream': return <>
      <g data-motion="cone">
        <path d="M62 70L76 98L90 70Z" fill="#ffbe66" stroke="white" strokeWidth="3"/>
        <circle cx="76" cy="61" r="15" fill="#f797c8" stroke="white" strokeWidth="3"/>
        <circle data-motion="cherry-top" cx="76" cy="44" r="6" fill="#df2d50"/>
        <path d="M70 56l3 3M82 58l-3 3M73 66l4 1" stroke="#ffefaa" strokeWidth="3"/>
      </g>
    </>;
    case 'shark': return <>
      <path d="M32 30Q33 7 62 3Q54 21 70 31Z" fill="#6388bd" stroke="white" strokeWidth="3"/>
      <g data-motion="chomp">
        <path d="M32 50Q50 81 68 50Q50 57 32 50" fill="#572038"/>
        <path d="M38 52L44 59L47 53L51 61L55 53L58 58L62 52" fill="white"/>
      </g>
    </>;
    case 'pearl': return <>
      <path d="M22 65Q9 83 26 84Q34 95 46 91Q63 96 72 86Q90 83 79 65L50 77Z" fill="#b691e5" stroke="white" strokeWidth="3"/>
      <g data-motion="pearl-rise">
        <circle cx="50" cy="75" r="14" fill="#fff2fa" stroke="#ffc1dd" strokeWidth="3"/>
        <circle cx="46" cy="71" r="5" fill="white"/><Gem x={63} y={66}/>
      </g>
      <Gem x={78} y={19}/>
    </>;
    case 'valentine': return <>
      {[30,70].map(x => <g key={x} transform={`translate(${x} 40)`}><path data-motion="heart" d="M0 13C-29-5-8-17 0-7C9-17 28-5 0 13" fill="#ef3765" stroke="white" strokeWidth="3"/></g>)}
      <path data-motion="rays" d="M20 25L9 19M77 24L84 16M50 24V14" stroke="#fc5994" strokeWidth="5"/>
    </>;
    default: return null;
  }
}
