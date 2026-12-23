import { Icon } from '@/components/ui/Icon';
import styles from './RoomControls.module.css';

export const roomButton = styles.button;

export function RoomMenuIcon() {
  return <Icon name="menu" className={styles.art} />;
}

export function RoomJournalIcon() {
  return <Icon name="journal" className={styles.art} />;
}

export function RoomPuzzleIcon({ arrived = false }: { arrived?: boolean }) {
  return <Icon name="puzzle" className={styles.art} data-arrived={arrived} />;
}
