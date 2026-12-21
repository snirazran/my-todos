import { FirstPond } from '@/components/auth/FirstPond';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { FrogSnapshot } from './FrogSnapshot';

const sizes = {
  compact: { pond: 76, frog: 64 },
  menu: { pond: 104, frog: 80 },
  profile: { pond: 192, frog: 136 },
};

export function ProfileFrog({ size }: { size: keyof typeof sizes }) {
  const { indices } = useWardrobeIndices(true);
  const { pond, frog } = sizes[size];
  return (
    <span aria-hidden className="pointer-events-none relative block shrink-0 select-none" style={{ width: pond, height: frog }}>
      <FirstPond scene="profile" />
      <span className="absolute bottom-[27%] left-1/2 -translate-x-1/2">
        <FrogSnapshot indices={indices} width={frog} height={frog * 9 / 8} />
      </span>
    </span>
  );
}
