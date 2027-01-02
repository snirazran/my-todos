export const HOME_TODAY_EVENT = 'frogress:home-today';

export function showHomeToday() {
  window.dispatchEvent(new Event(HOME_TODAY_EVENT));
}
