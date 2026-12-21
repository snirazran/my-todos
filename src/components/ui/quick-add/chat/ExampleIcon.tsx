import { Icon } from '@/components/ui/Icon';

export function ExampleIcon({ kind }: { kind: 'milk' | 'run' | 'alarm' }) {
  if (kind === 'alarm') return <Icon name="clock" size={36} />;

  return (
    <svg width="36" height="36" viewBox="0 0 136 136" aria-hidden fill="white"
      stroke="#6C6C6C" strokeWidth="6.22" strokeLinecap="round" strokeLinejoin="round">
      {kind === 'milk' ? (
        <g transform="rotate(-7 68 68)">
          <path d="M27 52L44 30H98L110 52V110L88 122H34Q27 122 27 115Z" />
          <path d="M27 52H88L98 30M88 52V122" fill="none" />
          <path d="M44 30V20Q44 15 49 15H93Q98 15 98 20V30Z" fill="#70B548" stroke="#1F621C" />
          <path d="M54 69Q57 64 60 69C66 78 72 84 72 91A15 15 0 0 1 42 91C42 84 48 78 54 69Z" fill="#70B548" stroke="none" />
        </g>
      ) : (
        <g transform="rotate(-11 68 68)">
          <path d="M22 87V51Q22 41 31 46Q48 55 60 36Q66 28 72 36C85 56 94 68 111 74Q121 77 121 90V95H22Z" />
          <path d="M39 84L64 57L79 70L63 87Z" fill="#70B548" stroke="none" />
          <path d="M80 46L68 54M91 59L79 67" stroke="#1F621C" fill="none" />
          <path d="M21 85H84Q103 85 115 80Q124 78 124 90V95Q124 106 97 106H24Q17 106 17 99V92Q17 85 21 85Z" />
          <path d="M22 22H49M12 34H32" stroke="#70B548" />
        </g>
      )}
    </svg>
  );
}
