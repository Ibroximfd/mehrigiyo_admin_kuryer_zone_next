/**
 * Faylni qurilmaning «Ulashish» oynasi orqali yuborish (Web Share, fayl bilan) — Telegram va boshqa
 * ilovalar shu oynada. Chrome (Android, macOS) faqat ruxsat etilgan turlarni o'tkazadi: PDF, rasm,
 * CSV, matn — `.xlsx` yo'q (2026-12-07 tekshirildi). Shuning uchun avval `canShare` so'raladi.
 *
 * - `shared` — yuborildi;
 * - `cancelled` — foydalanuvchi oynani yopdi (xato emas);
 * - `needs-gesture` — brauzer rad etdi: fayl serverdan kech keldi va bosish «eskirdi» — yana bir bosish kerak;
 * - `unsupported` — bu brauzerda fayl ulashish yo'q.
 */
export type ShareOutcome = "shared" | "cancelled" | "needs-gesture" | "unsupported";

export function canShareFile(file: File): boolean {
  if (typeof navigator === "undefined") return false;
  if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function") return false;
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

function errorName(error: unknown): string | null {
  return typeof error === "object" && error !== null && "name" in error && typeof error.name === "string"
    ? error.name
    : null;
}

export async function shareFile(file: File): Promise<ShareOutcome> {
  if (!canShareFile(file)) return "unsupported";
  try {
    await navigator.share({ files: [file] });
    return "shared";
  } catch (error) {
    const name = errorName(error);
    if (name === "AbortError") return "cancelled";
    if (name === "NotAllowedError") return "needs-gesture";
    throw error;
  }
}
