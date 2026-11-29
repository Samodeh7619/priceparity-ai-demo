import { useEffect, useRef } from 'react';

// Sign users out after 5 minutes without activity.
export const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keypress', 'scroll', 'touchstart'];

// While active, calls onIdle once the user has done nothing for timeoutMs. Any mouse, key,
// scroll or touch activity restarts the countdown.
export function useIdleSignOut(active: boolean, onIdle: () => void, timeoutMs = IDLE_TIMEOUT_MS) {
  // Keep the latest callback without restarting the countdown when it changes.
  const onIdleRef = useRef(onIdle);
  useEffect(() => {
    onIdleRef.current = onIdle;
  });

  useEffect(() => {
    if (!active) return;
    let timer: number | undefined;
    const restart = () => {
      if (timer) clearTimeout(timer);
      timer = window.setTimeout(() => onIdleRef.current(), timeoutMs);
    };
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, restart));
    restart();
    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, restart));
      if (timer) clearTimeout(timer);
    };
  }, [active, timeoutMs]);
}
