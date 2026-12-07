import { ApiError } from "@/lib/api-client";

/**
 * Bitta yuborish urinishi uchun barqaror `Idempotency-Key` (hujjat 206
 * «Qo'shimcha»: «Oldim» takrorlanmaydi). Tarmoq uzilib yoki server `5xx`
 * qaytarib xuddi shu tana qayta yuborilsa — AYNAN o'sha kalit: server yozuvni
 * ikkinchi marta ochmaydi (`deduplicated: true`). Tana o'zgarsa (summa, izoh)
 * yoki server so'rovni aniq rad etsa (`4xx` — hech narsa yozilmagan) — keyingi
 * urinish yangi kalit bilan: eski javob yangi summa o'rnida qaytib qolmasin.
 * Sof modul.
 */
export type AttemptKey = {
  /** `signature` — yuborilayotgan tananing izi (masalan `summa|izoh`). */
  keyFor: (signature: string) => string;
  /** Urinish natijasi: aniq rad etilgan bo'lsa kalit tashlanadi. */
  settle: (error: unknown) => void;
};

/** Server so'rovni ko'rib, aniq rad etdi — yozuv ochilmagan. */
function isDefiniteRejection(error: unknown): boolean {
  return error instanceof ApiError && error.status !== undefined && error.status >= 400 && error.status < 500;
}

export function createAttemptKey(makeId: () => string = () => crypto.randomUUID()): AttemptKey {
  let current: { signature: string; key: string } | null = null;
  return {
    keyFor(signature) {
      if (current && current.signature === signature) return current.key;
      current = { signature, key: makeId() };
      return current.key;
    },
    settle(error) {
      if (isDefiniteRejection(error)) current = null;
    },
  };
}
