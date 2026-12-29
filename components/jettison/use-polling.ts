"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Runs `task` every `every` ms while the page is visible, and as soon as it's
 * visible again. Runs never overlap, and a failed one is just skipped. Returns
 * a function that runs it now. The first run is the caller's to start.
 */
export function usePolling(task: (signal: AbortSignal) => Promise<void>, every: number): () => void {
  const latest = useRef(task);
  const running = useRef(false);
  const again = useRef(false);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    latest.current = task;
  });

  const run = useCallback(async () => {
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    controller.current = new AbortController();
    try {
      do {
        again.current = false;
        await latest.current(controller.current.signal);
      } while (again.current);
    } catch {
      // Offline, or the page is going away. The next run tries again.
    } finally {
      running.current = false;
    }
  }, []);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void run();
    };
    const timer = setInterval(tick, every);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      controller.current?.abort();
    };
  }, [every, run]);

  return useCallback(() => void run(), [run]);
}
