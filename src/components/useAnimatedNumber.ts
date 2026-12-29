import { useEffect, useRef, useState } from 'react';

/**
 * Smoothly animates numeric values using requestAnimationFrame with expo ease-out.
 * Immediately snaps when `target` is null or when the user prefers reduced motion.
 */
export function useAnimatedNumber(target: number | null, durationMs = 680): number | null {
  const [value, setValue] = useState<number | null>(target);
  const prevRef = useRef<number | null>(target);

  useEffect(() => {
    if (target === null || !Number.isFinite(target)) {
      prevRef.current = target;
      setValue(target);
      return;
    }

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      prevRef.current = target;
      setValue(target);
      return;
    }

    const startVal = prevRef.current !== null && Number.isFinite(prevRef.current) ? prevRef.current : 0;
    if (startVal === target) {
      setValue(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Expo ease-out: snappy start, silky deceleration
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const current = startVal + (target - startVal) * eased;
      setValue(current);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return value;
}
