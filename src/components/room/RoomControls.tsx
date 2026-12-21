import styles from './RoomControls.module.css';

export const roomButton = styles.button;

export function RoomMenuIcon() {
  return (
    <svg aria-hidden className={styles.art} viewBox="0 0 48 48" fill="none" strokeLinecap="round">
      {[12, 24, 36].map(y => (
        <g key={y} transform={`translate(0 ${y})`}>
          <rect x="6" y="-4" width="36" height="8" rx="4" stroke="#533c36" strokeWidth="2.1" fill="#ffe1a6" />
          <g className={styles.depth}>
            <path d="M7.2 0q.6 3 3 3h27.6q2.5 0 3-3Z" fill="#dda269" />
            <path d="M11-1.6h24" stroke="#fff7db" strokeWidth="1.8" />
          </g>
        </g>
      ))}
    </svg>
  );
}

export function RoomJournalIcon() {
  return (
    <svg aria-hidden className={styles.art} viewBox="0 0 48 48" fill="none" strokeLinejoin="round" strokeLinecap="round">
      <g transform="rotate(-7 24 24)">
        <path d="M8 11q0-6 6-6h23q3 0 3 3v32q0 2-3 2H14q-6 0-6-5Z" fill="#85ca58" stroke="#304931" strokeWidth="2.2" />
        <path d="M39 33H14c-7 0-7 9 0 9h25z" fill="#fff2c8" stroke="#304931" strokeWidth="2.2" />
        <g className={styles.depth}>
          <path d="M9.2 32.6V11Q9.2 6 15 6v26q-4 0-5.8 2Z" fill="#55a34d" />
          <path d="M15 6v26" stroke="#41773c" strokeWidth="1.6" />
          <path d="M18 8h17" stroke="#cff19a" strokeWidth="2.5" />
          <path d="M16 30h17q4 0 5.8-3v5H16Z" fill="#61ae4d" />
          <path d="M14 38h23" stroke="#e3bc80" strokeWidth="1.4" />
        </g>
        <path d="M27.5 27C25 25 19 21.5 19 17a4.7 4.7 0 0 1 8.5-2.7A4.7 4.7 0 0 1 36 17c0 4.5-6 8-8.5 10Z" stroke="#fff7dd" strokeWidth="1.8" fill="#fb7386" />
        <path d="M27 37v8l3.5-2.4L34 45v-8Z" stroke="#9a4850" strokeWidth="1.4" fill="#ff8490" />
      </g>
    </svg>
  );
}

export function RoomPuzzleIcon({ arrived = false }: { arrived?: boolean }) {
  return (
    <svg aria-hidden className={styles.art} data-arrived={arrived} viewBox="0 0 40 40">
      <g transform="rotate(9 20 20)" strokeLinejoin="round" strokeLinecap="round">
        <path d="M5 13Q5 10 8 10H15C11 1 25 1 22 10H28Q31 10 31 13V18C40 14 40 29 31 25V31Q31 34 28 34H22C25 25 12 25 15 34H8Q5 34 5 31V25C14 28 14 15 5 18Z" fill="#b18afc" stroke="#49346d" strokeWidth="1.95" />
        <g className={styles.depth}>
          <path d="M6 28v3q0 2 2 2h5.7v-3H9q-2 0-3-2ZM23 30h4q2 0 3-2v3q0 2-2 2h-5Z" fill="#8054d1" />
          <path d="M8.4 15v-.6q0-1.3 1.4-1.3h5.5m1.5-5.6q0-1.1 1.5-1.1" fill="none" stroke="#eee2ff" strokeWidth="2.1" />
          <path d="M32.5 23.5q3 .8 4-1.8" fill="none" stroke="#8054d1" strokeWidth="1.5" />
        </g>
        <path d="m22 13 2.2 4.8L29 20l-4.8 2.2L22 27l-2.2-4.8L15 20l4.8-2.2Z" fill="#fff1a0" />
      </g>
    </svg>
  );
}
