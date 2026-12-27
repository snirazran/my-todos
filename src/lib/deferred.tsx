'use client';

import { useEffect, useLayoutEffect, useState, type ComponentType } from 'react';
import { BUILD_ID } from '@/lib/generated/buildId';
import { nextIdle, whenSettled } from '@/lib/settled';

type Load = () => Promise<void>;
type Options = {
  host?: boolean;
  priority?: number;
};

const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const RELOAD_GUARD = `chunk-reload:${BUILD_ID}`;

let queue: { load: Load; priority: number }[] = [];
let draining = false;

const signedIn = () => /(?:^|;\s*)session_exp=/.test(document.cookie);

async function drain() {
  await whenSettled();
  if (signedIn()) {
    while (queue.length) {
      queue.sort((a, b) => a.priority - b.priority);
      const next = queue.shift();
      await next?.load().catch(() => {});
      await nextIdle();
    }
  }
  draining = false;
}

function enqueue(load: Load, priority: number) {
  if (typeof window === 'undefined') return;
  queue.push({ load, priority });
  if (draining) return;
  draining = true;
  window.setTimeout(() => void drain(), 0);
}

function reloadForFreshBuild() {
  if (navigator.onLine === false) return;
  try {
    if (sessionStorage.getItem(RELOAD_GUARD)) return;
    sessionStorage.setItem(RELOAD_GUARD, '1');
  } catch {
    return;
  }
  window.location.reload();
}

export function deferred<P extends object>(
  importer: () => Promise<ComponentType<P>>,
  { host = false, priority = 5 }: Options = {},
): ComponentType<P> {
  let Ready: ComponentType<P> | null = null;
  let pending: Promise<void> | null = null;
  const waiting = new Set<() => void>();

  const load: Load = () => {
    pending ??= importer().then(
      (component) => {
        Ready = component;
        waiting.forEach((notify) => notify());
        waiting.clear();
      },
      (error) => {
        pending = null;
        throw error;
      },
    );
    return pending;
  };
  enqueue(load, priority);

  return function Deferred(props: P) {
    const { open, isOpen } = props as { open?: boolean; isOpen?: boolean };
    const gate = 'open' in props ? 'open' : 'isOpen' in props ? 'isOpen' : null;
    const asked = gate ? !!(open ?? isOpen) : !host;
    const [Component, setComponent] = useState(() => Ready);
    const [armed, setArmed] = useState(false);

    useEffect(() => {
      if (Component) return;
      const show = () => setComponent(() => Ready);
      if (Ready) {
        show();
        return;
      }
      waiting.add(show);
      return () => {
        waiting.delete(show);
      };
    }, [Component]);

    useEffect(() => {
      if (Component) return;
      let live = true;
      if (asked) void load().catch(reloadForFreshBuild);
      else if (host) void whenSettled().then(() => {
        if (live) void load().catch(() => {});
      });
      return () => {
        live = false;
      };
    }, [Component, asked]);

    useBeforePaint(() => {
      if (Component && !armed) setArmed(true);
    }, [Component, armed]);

    if (!Component) return null;
    return <Component {...props} {...(gate && !armed ? { [gate]: false } : null)} />;
  };
}
