/**
 * `/ws/operator/` soketi bitta (chat soketi — `staff-chat/use-chat-live`).
 * Boshqa bo'limlar o'z hodisalarini shu yerdan tinglaydi — ikkinchi ulanish
 * ochilmaydi (aks holda server har hodisani har ulanishga yana yuboradi).
 * Soket egasi `emit…` ni chaqiradi, tinglovchilar `listenOperatorSocket` bilan
 * yoziladi. Sof modul — React'siz.
 */

export type OperatorSocketListener = {
  /** Har kelgan hodisa (hom JSON) — tinglovchi o'zinikini o'zi ajratadi. */
  onEvent?: (raw: unknown) => void;
  /** Uzilishdan keyin qayta ulandi — uzilish paytidagi hodisalar qaytmaydi. */
  onReconnect?: () => void;
};

const listeners = new Set<OperatorSocketListener>();

/** Tinglovchini yozadi; qaytgan funksiya uni o'chiradi. */
export function listenOperatorSocket(listener: OperatorSocketListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitOperatorSocketEvent(raw: unknown): void {
  for (const listener of listeners) listener.onEvent?.(raw);
}

export function emitOperatorSocketReconnect(): void {
  for (const listener of listeners) listener.onReconnect?.();
}
