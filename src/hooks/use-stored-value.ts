"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

/**
 * `localStorage` dagi qiymat — React holati sifatida.
 *
 * `useSyncExternalStore` ustida: bir nechta komponent bitta kalitni o'qisa,
 * yozuv hammasiga bir zumda yetadi (shu tab ichida maxsus hodisa, boshqa
 * tablarda — `storage`). Serverda va xususiy rejimda sukut qaytadi.
 *
 * `parse` xom satrni (yoki `null`) tipli qiymatga aylantiradi va buzuq
 * qiymatni o'zi sukutga tushiradi — shuning uchun bu yerda `try` yo'q.
 */
const LOCAL_EVENT = "mehrigiyo:stored-value";

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Hook tashqarisidan yozish (mutatsiya callbacki) — o'qiyotgan har bir
 * `useStoredValue` darhol yangilanadi.
 */
export function writeStoredValue(key: string, raw: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (raw === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, raw);
  } catch {
    // Xususiy rejim yoki to'lgan xotira — e'tiborsiz.
  }
  window.dispatchEvent(new CustomEvent(LOCAL_EVENT, { detail: key }));
}

export function useStoredValue<T>(
  key: string,
  parse: (raw: string | null) => T,
  serialize: (value: T) => string,
): [T, (next: T) => void] {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const handler = (event: Event) => {
        if (event instanceof StorageEvent && event.key !== key) return;
        if (event instanceof CustomEvent && event.detail !== key) return;
        onChange();
      };
      window.addEventListener("storage", handler);
      window.addEventListener(LOCAL_EVENT, handler);
      return () => {
        window.removeEventListener("storage", handler);
        window.removeEventListener(LOCAL_EVENT, handler);
      };
    },
    [key],
  );

  // Xom satr solishtiriladi — har renderda yangi obyekt qaytmasin.
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );

  const setValue = useCallback(
    (next: T) => {
      try {
        window.localStorage.setItem(key, serialize(next));
      } catch {
        // Xususiy rejim yoki to'lgan xotira — tanlov shu sessiya bilan qoladi.
      }
      window.dispatchEvent(new CustomEvent(LOCAL_EVENT, { detail: key }));
    },
    [key, serialize],
  );

  const value = useMemo(() => parse(raw), [parse, raw]);
  return [value, setValue];
}
