"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { acceptBatchFiles, isVisualKind, MEDIA_BATCH_LIMIT } from "./media-batch";
import type { MediaBatchItem, OutgoingFile } from "./media-batch";
import { staffKindForFile } from "./types";

let itemCounter = 0;
function nextItemId(): string {
  itemCounter += 1;
  return `media-${itemCounter}`;
}

function release(item: MediaBatchItem): void {
  if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
}

/**
 * Yuborish oynasidagi fayllar to'plami.
 *
 * Rasm/video uchun `blob:` manzil qo'shilganda ochiladi va element olib
 * tashlanganda, oyna yopilganda yoki komponent yo'qolganda bo'shatiladi —
 * xotira oqmaydi. Yuborilayotgan xabar o'z manzilini alohida oladi.
 */
export function useMediaBatch() {
  const [items, setItems] = useState<MediaBatchItem[]>([]);
  const itemsRef = useRef<MediaBatchItem[]>([]);

  const commit = useCallback((next: MediaBatchItem[]) => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  const add = useCallback(
    (files: readonly File[]) => {
      const { accepted, rejected, overflow } = acceptBatchFiles(itemsRef.current.length, files);
      for (const reason of rejected) toast.error(reason);
      if (overflow > 0) toast.warning(`Bir martada ko'pi bilan ${MEDIA_BATCH_LIMIT} ta fayl yuboriladi`);
      if (accepted.length === 0) return;
      commit([
        ...itemsRef.current,
        ...accepted.map((file) => {
          const kind = staffKindForFile(file);
          return {
            id: nextItemId(),
            file,
            kind,
            previewUrl: isVisualKind(kind) ? URL.createObjectURL(file) : null,
            duration: null,
          };
        }),
      ]);
    },
    [commit],
  );

  const remove = useCallback(
    (id: string) => {
      const target = itemsRef.current.find((item) => item.id === id);
      if (!target) return;
      release(target);
      commit(itemsRef.current.filter((item) => item.id !== id));
    },
    [commit],
  );

  /** Video metama'lumoti yuklandi — davomiylik soniyada. */
  const setDuration = useCallback(
    (id: string, seconds: number) => {
      if (!Number.isFinite(seconds) || seconds <= 0) return;
      const rounded = Math.round(seconds);
      if (!itemsRef.current.some((item) => item.id === id && item.duration !== rounded)) return;
      commit(itemsRef.current.map((item) => (item.id === id ? { ...item, duration: rounded } : item)));
    },
    [commit],
  );

  const clear = useCallback(() => {
    if (itemsRef.current.length === 0) return;
    itemsRef.current.forEach(release);
    commit([]);
  }, [commit]);

  /** Yuboriladigan fayllar (tartib saqlanadi); to'plam bo'shatiladi. */
  const take = useCallback((): OutgoingFile[] => {
    const outgoing = itemsRef.current.map((item) => ({ file: item.file, duration: item.duration }));
    itemsRef.current.forEach(release);
    commit([]);
    return outgoing;
  }, [commit]);

  useEffect(() => () => itemsRef.current.forEach(release), []);

  return { items, add, remove, setDuration, clear, take };
}
