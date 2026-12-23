import { Icon } from '@/components/ui/Icon';
import styles from './RoomControls.module.css';

export const roomButton = styles.button;

export function RoomMenuIcon() {
  return <Icon name="menu" className={styles.art} />;
}

export function RoomJournalIcon() {
  return <Icon name="journal" viewBox="-6 -11 152 152" className={styles.art} />;
}

export function RoomPuzzleIcon({ arrived = false }: { arrived?: boolean }) {
  return <Icon name="puzzle" viewBox="0.5 -11 152 152" className={styles.art} data-arrived={arrived} />;
}
