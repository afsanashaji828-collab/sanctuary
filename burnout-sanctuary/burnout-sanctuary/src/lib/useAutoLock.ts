'use client';
import { useEffect } from 'react';

const IDLE_MS = 5 * 60_000;
const HIDDEN_LOCK_MS = 2 * 60_000;

/** Locks after idle time or after the tab has been hidden for a while; blurs content when hidden. */
export function useAutoLock(onLock: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    let last = Date.now();
    let hiddenTimer: ReturnType<typeof setTimeout> | undefined;
    const touch = () => { last = Date.now(); };
    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));

    const tick = setInterval(() => {
      if (Date.now() - last > IDLE_MS) onLock();
    }, 15_000);

    const onVis = () => {
      if (document.hidden) {
        document.documentElement.classList.add('privacy-blur');
        hiddenTimer = setTimeout(onLock, HIDDEN_LOCK_MS);
      } else {
        document.documentElement.classList.remove('privacy-blur');
        if (hiddenTimer) clearTimeout(hiddenTimer);
        touch();
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      events.forEach((e) => window.removeEventListener(e, touch));
      document.removeEventListener('visibilitychange', onVis);
      clearInterval(tick);
      if (hiddenTimer) clearTimeout(hiddenTimer);
      document.documentElement.classList.remove('privacy-blur');
    };
  }, [onLock, active]);
}
