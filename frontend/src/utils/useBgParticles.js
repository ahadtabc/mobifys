import { useCallback, useEffect, useRef } from 'react';

let workletLoaded = false;

function ensurePaintWorklet() {
  if (workletLoaded) return;
  if (typeof window === 'undefined' || typeof CSS === 'undefined') return;
  if (!('paintWorklet' in CSS)) return;

  workletLoaded = true;
  CSS.paintWorklet.addModule('/worklets/bg-particles.js').catch(() => {
    workletLoaded = false;
  });
}

/**
 * Registers the CSS Houdini PaintWorklet and returns pointer event handlers
 * that drive `--pointer-x`, `--pointer-y`, `--pointer-active`, and `--particle-time`
 * custom properties on the target element.
 */
export function useBgParticles(externalRef) {
  const internalRef = useRef(null);
  const targetRef = externalRef || internalRef;
  const moveRafRef = useRef(0);
  const timeRafRef = useRef(0);
  const isHoveringRef = useRef(false);
  const startTimeRef = useRef(0);

  useEffect(() => {
    ensurePaintWorklet();

    return () => {
      if (moveRafRef.current) cancelAnimationFrame(moveRafRef.current);
      if (timeRafRef.current) cancelAnimationFrame(timeRafRef.current);
    };
  }, []);

  const stopTimeLoop = useCallback(() => {
    isHoveringRef.current = false;
    if (timeRafRef.current) {
      cancelAnimationFrame(timeRafRef.current);
      timeRafRef.current = 0;
    }
  }, []);

  const startTimeLoop = useCallback(() => {
    if (isHoveringRef.current) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    isHoveringRef.current = true;
    startTimeRef.current = performance.now();

    const tick = (now) => {
      const el = targetRef.current;
      if (!el || !isHoveringRef.current) return;
      const elapsed = (now - startTimeRef.current) / 1000;
      el.style.setProperty('--particle-time', elapsed.toFixed(3));
      timeRafRef.current = requestAnimationFrame(tick);
    };

    timeRafRef.current = requestAnimationFrame(tick);
  }, [targetRef]);

  const handlePointerMove = useCallback(
    (event) => {
      const el = targetRef.current;
      if (!el) return;

      const clientX = event.clientX;
      const clientY = event.clientY;

      if (moveRafRef.current) cancelAnimationFrame(moveRafRef.current);

      moveRafRef.current = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        el.style.setProperty('--pointer-x', x.toFixed(1));
        el.style.setProperty('--pointer-y', y.toFixed(1));
        el.style.setProperty('--pointer-active', '1');
      });

      startTimeLoop();
    },
    [startTimeLoop, targetRef]
  );

  const handlePointerLeave = useCallback(() => {
    const el = targetRef.current;
    stopTimeLoop();
    if (!el) return;
    el.style.setProperty('--pointer-active', '0');
  }, [stopTimeLoop, targetRef]);

  return {
    ref: targetRef,
    particleHandlers: {
      onPointerMove: handlePointerMove,
      onPointerLeave: handlePointerLeave,
    },
  };
}
