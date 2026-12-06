import { ApiError } from "@/lib/api-client";

/**
 * Commit `Idempotency-Key` (javob 189 §1.6). Bitta yuklash uchun bitta kalit:
 * tarmoq uzilib, vaqt tugab yoki server `5xx` qaytarib qayta yuborilsa — AYNAN
 * o'sha kalit, server zakazlarni ikkinchi marta yaratmaydi (va «qotib qolgan»
 * commitni fonga qayta beradi). Server so'rovni aniq rad etgan bo'lsa (`4xx` —
 * masalan `unconfirmed_rows`), hech narsa yaratilmagan: keyingi urinish yangi
 * kalit bilan ketadi, eski javob takrorlanib qolmasin. Sof modul.
 */
export type CommitKeys = {
  keyFor: (importId: number) => string;
  /** Urinish natijasiga qarab kalitni saqlash yoki tashlash. */
  settle: (importId: number, error: unknown) => void;
};

/** Server so'rovni ko'rib, aniq rad etdi — commit bo'lmagan. */
export function isDefiniteRejection(error: unknown): boolean {
  return error instanceof ApiError && error.status !== undefined && error.status >= 400 && error.status < 500;
}

export function createCommitKeys(makeId: () => string = () => crypto.randomUUID()): CommitKeys {
  const keys = new Map<number, string>();
  return {
    keyFor(importId) {
      const existing = keys.get(importId);
      if (existing) return existing;
      const key = makeId();
      keys.set(importId, key);
      return key;
    },
    settle(importId, error) {
      if (isDefiniteRejection(error)) keys.delete(importId);
    },
  };
}

/** Sessiya bo'yi yagona saqlovchi — oyna qayta ochilsa ham o'sha kalit. */
export const commitKeys = createCommitKeys();
