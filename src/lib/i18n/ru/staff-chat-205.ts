import type { Dictionary } from "../matcher";

/**
 * Hujjat 205 A (logist ↔ bosh kuryer chati): onlayn holat, birinchi xabar
 * bilan ochiladigan lichka va ovozli xabar pleyeri. Iboralar logist
 * saytidagi bilan bir xil.
 */
export const STAFF_CHAT_205: Dictionary = {
  // ── Onlayn holat (A4) — «Onlayn» o'zi `orders.ts` da («Онлайн») ──
  "Faol edi: {x}": "Был(а) в сети {x}",

  // ── Birinchi xabar (A1.3) ──
  "Server kanalni qaytarmadi": "Сервер не вернул чат",

  // ── Ovozli xabar pleyeri (A3) ──
  "Ovozli xabar joyi": "Позиция голосового сообщения",
  "Ovozli xabarni qayta yuklash": "Загрузить голосовое сообщение снова",
  "Ovozli xabarni yuklash": "Загрузить голосовое сообщение",
  "Tezlik: {x}": "Скорость: {x}",
  "Yuklab bo'lmadi — qayta bosing": "Не удалось загрузить — нажмите ещё раз",
};
