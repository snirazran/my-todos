import type { FlyGameKind } from '@/lib/flyGame';
import styles from './FlyCatchGame.module.css';

export const flyLabels = { normal: 'Fly', gold: 'Gold', trap: 'Trap' };

export function FlySprite({ kind }: { kind: FlyGameKind }) {
  const gold = kind === 'gold';
  const trap = kind === 'trap';
  const ink = trap ? '#58172d' : gold ? '#683512' : '#172136';
  const fill = trap ? '#ff5554' : gold ? '#ffcb31' : '#464f67';
  return (
    <svg viewBox="0 0 100 92" aria-hidden="true" className={styles.sprite}
      fill={fill} stroke={ink} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <g className={styles.wings}>
        <path fill="#c8f5ff" d="M39 55C14 55 0 38 4 23S32 10 39 55ZM61 55C86 55 100 38 96 23S68 10 61 55Z" />
        <path stroke="white" strokeWidth="5" fill="none" d="M11 31Q10 21 18 22M89 31Q90 21 82 22" />
      </g>
      <path d="M37 67Q29 69 28 78M63 67Q71 69 72 78" fill="none" />
      <ellipse cx="50" cy="65" rx="18" ry="19" />
      <path d="M35 70Q50 78 65 70" stroke={gold ? '#a95616' : trap ? '#8f203a' : '#949bb0'} />
      {trap && <path d="M28 36Q15 30 22 11L41 28M72 36Q85 30 78 11L59 28" />}
      <rect x="18" y="26" width="64" height="44" rx="22" />
      <path stroke={gold ? '#fff4ac' : trap ? '#ffaba6' : '#939eb7'} d="M26 41Q30 33 40 33" fill="none" />
      {trap ? (
        <path d="M31 43L42 49M69 43L58 49M44 59Q50 53 56 59" fill="none" strokeWidth="5" />
      ) : (
        <>
          <g fill="#12172a" stroke="none">
            <ellipse cx="35" cy="47" rx="6" ry="8" /><ellipse cx="65" cy="47" rx="6" ry="8" />
            <circle cx="33" cy="44" r="2.7" fill="white" /><circle cx="63" cy="44" r="2.7" fill="white" />
            <ellipse cx="29" cy="56" rx="5" ry="3" fill="#ff9aab" /><ellipse cx="71" cy="56" rx="5" ry="3" fill="#ff9aab" />
          </g>
          <path d="M45 54Q50 60 55 54" stroke="#141725" strokeWidth="3.4" fill="none" />
        </>
      )}
      {gold && (
        <g strokeWidth="3">
          <path d="M36 26L32 7L43 14L50 3L57 14L68 7L64 26Q50 23 36 26Z" fill="#fff078" />
          <path d="M50 12L54 17L50 21L46 17Z" stroke="none" fill="#fa6741" />
          <path fill="#fff69e" stroke="#f2a329" d="M86 61L89 69L96 72L89 75L86 83L83 75L76 72L83 69Z" />
        </g>
      )}
    </svg>
  );
}
