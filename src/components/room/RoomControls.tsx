import { Icon } from '@/components/ui/Icon';
import styles from './RoomControls.module.css';

export const roomButton = styles.button;

export function RoomMenuIcon() {
  return <Icon name="menu" className={styles.art} />;
}

export function RoomJournalIcon() {
  return <Icon name="journal" viewBox="15.5 10.5 110 110" className={styles.art} />;
}

export function RoomPuzzleIcon({ arrived = false }: { arrived?: boolean }) {
  return <Icon name="puzzle" viewBox="19 7.5 114.5 114.5" className={styles.art} data-arrived={arrived} />;
}
