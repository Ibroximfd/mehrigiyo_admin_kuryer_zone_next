import type { Dictionary } from "../matcher";

/**
 * Chatda rasm va video yuborish (Telegram'dagidek, egasi 2026-12-12):
 * yuborish oynasi, sudrab tashlash, Ctrl+V. Iboralar CRM va logist
 * saytlari bilan bir xil.
 */
export const CHAT_MEDIA: Dictionary = {
  "Fayl yuborish": "Отправка файла",
  "Fayllar": "Файлы",
  "Fayllarni shu yerga tashlang": "Перетащите файлы сюда",
  "Izoh qo'shing…": "Добавьте подпись…",
  "Rasm va videolar": "Фото и видео",
  "Rasm, video yoki fayl biriktirish": "Прикрепить фото, видео или файл",
  "Rasm, video yoki hujjat — yuborishdan oldin ko'rasiz": "Фото, видео или документ — перед отправкой вы их увидите",
  "Yana fayl qo'shish": "Добавить ещё файлы",
  // ── Qoliplar (`{n}` — son, `{s}` — ixtiyoriy bo'lak) ─────────────────────
  "Bir martada ko'pi bilan {n} ta fayl yuboriladi": "За один раз можно отправить не более {n} {n|файла|файлов|файлов}",
  "Ko'pi bilan {n} ta fayl": "Не более {n} {n|файла|файлов|файлов}",
  "{n} ta fayl": "{n} {n|файл|файла|файлов}",
  "{n} ta media": "{n} медиа",
  "{n} ta rasm": "{n} фото",
  "{n} ta video": "{n} видео",
  "{n} tasini yuborish": "Отправить {n}",
  // Oyna ostidagi jami hajm: «Jami 12,4 MB».
  "Jami {s}": "Всего {s}",
};
