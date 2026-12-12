import type { QueryClient } from "@tanstack/react-query";

/** Hodisalar to'lqini (beat bir daqiqada bir nechtasini yopadi) — oxirgisidan keyin bitta qayta so'rov. */
export const LIVE_REFRESH_MS = 400;

export type QueryRefresher = {
  schedule: (queryKey: readonly unknown[]) => void;
  dispose: () => void;
};

/**
 * Soket hodisalaridan qayta so'rov — kalit bo'yicha alohida debounce taymer:
 * bir kalitga ketma-ket kelgan hodisalar bitta `invalidateQueries` bo'ladi.
 */
export function createQueryRefresher(queryClient: QueryClient, delayMs: number = LIVE_REFRESH_MS): QueryRefresher {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  return {
    schedule(queryKey) {
      const id = JSON.stringify(queryKey);
      const current = timers.get(id);
      if (current) clearTimeout(current);
      timers.set(
        id,
        setTimeout(() => {
          timers.delete(id);
          void queryClient.invalidateQueries({ queryKey });
        }, delayMs),
      );
    },
    dispose() {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    },
  };
}
