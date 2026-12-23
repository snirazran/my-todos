import { useId } from 'react';
import styles from './FireflyLight.module.css';

export function FireflyGlow() {
  const id = useId();
  return (
    <g className={styles.light}>
      <defs>
        <radialGradient id={`${id}halo`}>
          <stop stopColor="#ffec82" stopOpacity=".8" />
          <stop offset=".42" stopColor="#ffce50" stopOpacity=".32" />
          <stop offset="1" stopColor="#ffce50" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}core`}>
          <stop offset=".46" stopColor="#fffbd2" />
          <stop offset=".54" stopColor="#ffe45c" stopOpacity=".95" />
          <stop offset="1" stopColor="#ffe45c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className={styles.halo} r="78" fill={`url(#${id}halo)`} />
      <g transform="translate(-2 -7)"><path className={styles.left} d="M0 0C-9 2-26 1-27-9-27-18-13-20-6-15-1-11 1-5 0 0Z" /></g>
      <g transform="translate(2 -7)"><path className={styles.right} d="M0 0C9 2 26 1 27-9 27-18 13-20 6-15 1-11-1-5 0 0Z" /></g>
      <circle r="24" fill={`url(#${id}core)`} />
    </g>
  );
}

export function FireflyLight() {
  return (
    <span aria-hidden className={styles.box}>
      <svg viewBox="-96 -96 192 192"><FireflyGlow /></svg>
    </span>
  );
}
