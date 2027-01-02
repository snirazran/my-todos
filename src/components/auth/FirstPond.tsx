import type { CSSProperties } from 'react';
import { PondLotus } from '@/components/ui/PondLotus';
import { PondWordmark as Wordmark } from '@/components/ui/PondWordmark';
import styles from './FirstPond.module.css';

export function PondWater() {
  return (
    <>
      <path className={styles.water} d="M32 121C-3 104 42 85 124 88Q147 75 228 78Q302 65 355 83C441 79 510 106 470 126C518 145 477 165 418 165Q417 184 341 184C307 211 192 210 155 191Q76 193 70 169C-2 163-6 138 32 121Z" />
      <path className={styles.shade} d="M62 132Q10 111 87 105L398 102Q487 122 415 139C442 168 327 187 228 182C152 181 57 169 62 132Z" />
      <g fill="none" stroke="var(--ripple)" strokeWidth="4">
        <path className={styles.wake} d="M46 143C68 186 300 206 401 167M416 162Q451 149 448 134" />
        <path className={styles.wave} d="M26 126H61M22 140h9m377-12h42m9 0h7M97 173h35m11 0h4m29 20h28m178-14h10" />
      </g>
      <path fill="none" stroke="var(--water)" strokeWidth="6" d="M50 162h26m-44-2h4m394 9h18m-224 42h37" />
    </>
  );
}

export function PondGarden({ bloom, secondBloom }: { bloom: boolean; secondBloom: boolean }) {
  return (
    <g stroke="#224735" strokeWidth="3.5">
      <g transform="translate(66 100)">
        <g className={styles.drift}>
          <path fill="#88ce5c" d="M-13 12C-77 9-68-17-4-16C68-16 76 11 5 13L-3 6Z" />
          <g className={styles.sway}>
            <PondLotus open={bloom} />
          </g>
        </g>
      </g>
      <g transform="translate(427 105)">
        <path fill="#87cd5b" d="M-16 12C-82 8-64-18 7-16C72-15 72 11 1 13L-5 6Z" />
        <g className={styles.stems}>
          <path fill="#66b953" d="M-9 1Q-12-44-39-65Q-5-60-2-15Q2-46 22-51Q6-30 4 1Z" />
          <path fill="none" d="M16 0Q17-16 26-32" strokeWidth="5" />
          <path fill="#a1db64" d="M17-4Q29-29 51-22Q45-3 17-4Z" />
          <g transform="translate(26 -30) rotate(14) scale(.69)">
            <PondLotus open={secondBloom} />
          </g>
        </g>
      </g>
    </g>
  );
}

function Dew({ x, y, small = false }: { x: number; y: number; small?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${small ? .56 : 1})`}>
      <ellipse cx="1" cy="3" rx="10" ry="5" fill="#659d3f" />
      <path fill="#adf4e8" stroke="#316357" strokeWidth="2.5" d="M-9 0C-9-11 9-11 9 0C9 8-9 8-9 0Z" />
      <circle className={styles.shine} cx="-3" cy="-3" r="3" fill="white" />
    </g>
  );
}

export function PondLilyPad({ shaded = true }: { shaded?: boolean }) {
  return (
    <>
      <g stroke="#203b26" strokeWidth="4.5">
        <path fill="#65ae47" d="M76 121H424V131C424 148 393 164 345 171L284 150L309 175C202 188 76 163 76 131Z" />
        <path fill="#b1e764" d="M309 165C199 178 76 154 76 121C76 89 167 75 250 75C338 75 424 93 424 121Q424 145 345 161L284 140Z" />
        <path fill="none" strokeWidth="3" d="M345 161v10m-36-6v10" />
      </g>
      <path fill="#87ca50" d="M250 118L117 144L123 147ZM250 118L179 160L190 162ZM250 118L383 148L393 144Z" />
      {shaded && <ellipse cx="250" cy="127" rx="121" ry="22" fill="#528a30" fillOpacity=".32" />}
      <path fill="none" stroke="#efffa8" strokeWidth="6" d="M90 118Q95 110 116 105M97 129l-3-2M354 150Q381 145 396 136" />
      <Dew x={110} y={134} />
      <Dew x={124} y={141} small />
      <Dew x={397} y={121} />
    </>
  );
}

type FirstPondProps = {
  style?: CSSProperties;
  scene: 'welcome' | 'login' | 'onboarding' | 'profile';
  progress?: number;
};

export function FirstPond({ style, scene, progress = 0 }: FirstPondProps) {
  const onboarding = scene === 'onboarding';
  return (
    <span aria-hidden className={styles.scene} data-scene={scene} style={style}>
      <svg className={styles.illustration} viewBox="0 0 500 224" strokeLinecap="round" strokeLinejoin="round">
        <PondWater />
        <PondGarden
          bloom={!onboarding || progress >= .25}
          secondBloom={scene === 'login' || scene === 'profile' || (onboarding && progress >= .65)}
        />
        <PondLilyPad />
      </svg>
    </span>
  );
}

export function PondWordmark() {
  return <Wordmark className={styles.wordmark} />;
}
