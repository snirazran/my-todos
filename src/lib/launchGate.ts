type Listener = () => void;

let done = false;
const listeners = new Set<Listener>();

export function isLaunchDone() {
  return done;
}

export function finishLaunch() {
  if (done) return;
  done = true;
  const pending = Array.from(listeners);
  listeners.clear();
  pending.forEach((listener) => listener());
}

export function onLaunchDone(listener: Listener) {
  if (done) {
    listener();
    return () => {};
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
