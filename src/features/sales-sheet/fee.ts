import { fieldErrors } from "@/features/chief/order-action-rules";
import { ApiError, errorMessage } from "@/lib/api-client";
import { isEndpointMissing } from "@/lib/api-availability";
import { parseMoneyInput } from "@/lib/format";
import { mergeLogistics } from "@/lib/logistics";
import type { LogisticsRef } from "@/lib/logistics";

import { entryLogistics, logisticsErrorText, splitLogistics } from "./cash";
import type { CashEntry, CourierCash } from "./cash";
import type { CourierFee } from "./types";

/**
 * Kuryer xizmati (hujjat 83 §3): tizim hisoblamaydi — bosh kuryer yozgan
 * summa saqlanadi va «kassaga topshiriladigan naqd»dan serverda ayiriladi.
 * 234-A §2.1 dan har filialda alohida: kuryer + kun + filial = bitta yozuv.
 */

/** Maydon matni → yuboriladigan summa: bo'sh yoki `0` — `null` (yozuv o'chadi). */
export function feeAmountOf(draft: string): number | null {
  const amount = parseMoneyInput(draft);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

/**
 * Xizmat yozuvi filiallar bo'linishi bilan (234-A §2.1) — skidka/Click yozuvi shaklida,
 * maydon o'sha tanlagich va bo'linishni chizadi. Server bo'linishni bermasa — `null`.
 */
export function feeEntry(fee: CourierFee | null): CashEntry | null {
  if (!fee || fee.byLogistics === undefined) return null;
  return { amount: fee.amount, logistics: fee.logistics ?? null, byLogistics: fee.byLogistics };
}

/**
 * Xizmat filial tanlovi (234-A §2.3, «Hammasi»da): kuryerning filiallar bo'yicha pulidagi
 * filiallar (`cash.by_logistics`), avvalgi `400` ro'yxati va xizmati yozilgan filiallar.
 * `logistics_choices` olinmaydi: kesim o'chiq bo'lsa ham keladi, `logistics_id` esa
 * e'tiborga olinmaydi — tanlagich behuda chiqmasin.
 */
export function feeLogistics(cash: Pick<CourierCash, "byLogistics"> | null, fee: CourierFee | null, known: readonly LogisticsRef[]): LogisticsRef[] {
  return mergeLogistics(splitLogistics(cash), known, entryLogistics(feeEntry(fee)));
}

/**
 * Qayta yuboriladigan izoh — izoh bu yerda tahrirlanmaydi, bor izoh yo'qolmasin. Filial
 * tanlangan bo'lsa — o'sha filial yozuvining izohi, yo'q bo'lsa — kuryer-kun izohi.
 */
export function feeNoteOf(fee: CourierFee | null, logistics: LogisticsRef | null): string {
  if (!fee) return "";
  if (!logistics || !fee.byLogistics) return fee.note;
  return fee.byLogistics.find((part) => part.logistics.id === logistics.id)?.note ?? "";
}

/**
 * Saqlash xatosi — maydon ostida chiqadi: `400` da filial tanlovi yoki serverning
 * maydon matni, `403`/`404` da sabab; qolgani umumiy matn.
 */
export function feeErrorText(error: unknown): string {
  if (error instanceof ApiError) {
    const logistics = logisticsErrorText(error);
    if (logistics) return logistics;
    const fields = fieldErrors(error.data, ["amount", "date", "courier_id", "note"] as const);
    const field = fields.amount ?? fields.date ?? fields.courier_id ?? fields.note;
    if (field) return field;
    if (isEndpointMissing(error)) return "Kuryer xizmatini yozish serverda hali yoqilmagan";
    if (error.code === "courier_not_found") return "Kuryer topilmadi — jadvalni yangilang";
    if (error.status === 403) return "Bu kuryer sizga biriktirilmagan";
  }
  return errorMessage(error, "Kuryer xizmatini saqlab bo'lmadi");
}
