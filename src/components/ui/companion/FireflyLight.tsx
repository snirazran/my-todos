import styles from './FireflyLight.module.css';

export function FireflyLight() {
  return <span aria-hidden className={styles.light}><i /><i /><b /></span>;
}
