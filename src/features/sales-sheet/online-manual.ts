import { groupThousands } from "@/lib/format";

import type { CourierCash } from "./cash";

/**
 * Qo'lda Click (`online_manual`) va eshikdagi QR — javob 193 §7.3.
 *
 * Endi eshikdagi QR (Payme ham, Click ham) tizimga o'zi tushadi
 * (`online_system`). Bosh kuryer o'sha pulni qo'lda Click qilib yana yozsa,
 * kuryer qarzi ikki marta kamayadi. Backend bloklamaydi (eski holatlar uchun
 * qo'lda yozish kerak) — sayt ogohlantiradi va katta summada tasdiq so'raydi.
 * Son serverdan; sayt qo'shmaydi.
 */

type OnlineFacts = Pick<CourierCash, "onlineSystem">;

/** Shu kuryer va kun uchun tizimdagi onlayn summa; yo'q yoki `0` — `null`. */
export function systemOnlineAmount(cash: OnlineFacts): number | null {
  return cash.onlineSystem !== null && cash.onlineSystem > 0 ? cash.onlineSystem : null;
}

/** Tahrir paytidagi ogohlantirish; tizimda onlayn bo'lmasa — `null`. */
export function onlineManualWarning(cash: OnlineFacts): string | null {
  const system = systemOnlineAmount(cash);
  if (system === null) return null;
  return `Tizimda shu kun QR orqali ${groupThousands(system)} so'm bor. Qo'lda Click faqat tizimdan o'tmagan to'lov uchun`;
}

/**
 * Kiritilgan summa tizimdagi QR summasiga teng yoki katta — ehtimol o'sha pul
 * qayta yozilyapti: saqlashdan oldin tasdiq. O'chirish (`null`) va tizimda
 * onlayn yo'q kun — tasdiqsiz.
 */
export function needsOnlineManualConfirm(amount: number | null, cash: OnlineFacts): boolean {
  const system = systemOnlineAmount(cash);
  return system !== null && amount !== null && amount > 0 && amount >= system;
}
