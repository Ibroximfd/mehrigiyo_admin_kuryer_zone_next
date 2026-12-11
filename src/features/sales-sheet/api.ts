import { api } from "@/lib/api-client";
import type { QueryValue } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api-constants";
import { asRecord } from "@/lib/parse";

import { isSingleDay } from "./period";
import type { SheetRange } from "./period";
import { mapIssuePlan, mapSalesSheet, SINCE_SETTLEMENT_MODE } from "./types";
import type { IssuePlan, SalesSheet } from "./types";

/**
 * Kunma-kun qatorlar (`days=1`) faqat oraliqda so'raladi — bitta kunda `days[]` bo'sh (§2.9).
 * `salesFilial` — markaz (136-javob); berilmasa kalit yo'q (umumiy). `sinceSettlement` —
 * «Oldim»dan beri (215 §2): `mode=since_settlement`; berilmasa javob avvalgidek.
 */
export function salesSheetParams(range: SheetRange, salesFilial: string | null = null, sinceSettlement = false): Record<string, QueryValue> {
  return {
    date_from: range.dateFrom,
    date_to: range.dateTo,
    days: isSingleDay(range) ? null : 1,
    ...(salesFilial ? { sales_filial: salesFilial } : {}),
    ...(sinceSettlement ? { mode: SINCE_SETTLEMENT_MODE } : {}),
  };
}

/** Sotuv jadvali (hujjat 83 §2) — bosh kuryerning o'z kuryerlari, kun yoki oraliq. */
export async function fetchSalesSheet(
  range: SheetRange,
  salesFilial: string | null,
  signal?: AbortSignal,
  sinceSettlement = false,
): Promise<SalesSheet> {
  return mapSalesSheet(
    await api.get<unknown>(ENDPOINTS.chiefSalesSheet, {
      searchParams: salesSheetParams(range, salesFilial, sinceSettlement),
      signal,
      fallbackError: "Sotuv jadvalini yuklashda xatolik",
    }),
  );
}

export type CourierFeeInput = {
  courierId: number;
  /** `YYYY-MM-DD` — bir kuryer + bir kun (+ filial, 234-A) = bitta yozuv. */
  date: string;
  /** Butun so'm; `null` — yozuvni o'chirish. */
  amount: number | null;
  note: string;
  /**
   * Xizmat qaysi filialniki (234-A §2.1). `null` — kalit yuborilmaydi: kuryer bitta filialda
   * ishlagan bo'lsa server o'zi tanlaydi, bir nechtasida `400` va ro'yxat (`logisticsChoiceOf`).
   */
  logisticsId: number | null;
};

/**
 * Xizmat so'rovi tanasi. Filial bilan o'chirish — `amount: 0` (234-A §2.1: faqat shu filialniki
 * o'chadi); filialsiz — avvalgidek `null`.
 */
export function courierFeeBody(input: CourierFeeInput) {
  const base = { courier_id: input.courierId, date: input.date, note: input.note.trim() };
  if (input.logisticsId === null) return { ...base, amount: input.amount };
  return { ...base, amount: input.amount ?? 0, logistics_id: input.logisticsId };
}

/**
 * Kuryer xizmati (§3) — upsert. Javobdagi `fee` va `handover_due` o'qilmaydi:
 * jadval qayta so'raladi, shunda jami qatori ham serverdan keladi.
 */
export async function saveCourierFee(input: CourierFeeInput): Promise<void> {
  await api.put<unknown>(ENDPOINTS.chiefSalesSheetFee, {
    json: courierFeeBody(input),
    fallbackError: "Kuryer xizmatini saqlab bo'lmadi",
  });
}

/** Bir kuryer + bir kun (hujjat 85 §2): skidka yoki «Oldim» summasi, butun so'm. */
export type CourierCashInput = {
  courierId: number;
  /** `YYYY-MM-DD` — jadvalda ochiq kun. */
  date: string;
  amount: number;
  note: string;
};

function cashBody(input: CourierCashInput) {
  const note = input.note.trim();
  return { courier_id: input.courierId, date: input.date, amount: input.amount, ...(note ? { note } : {}) };
}

/**
 * Skidka va qo'lda Click yozuvi (206 §5): `logisticsId` — yozuv qaysi
 * logistikaniki. `null` — kalit yuborilmaydi: kuryer o'sha kuni bitta logistika
 * zakazini yetkazgan bo'lsa server o'zi tanlaydi, bir nechta bo'lsa `400` va
 * tanlov ro'yxati (`logisticsChoiceOf`). `0` — faqat o'sha logistika yozuvini o'chiradi.
 */
export type CourierCashEntryInput = CourierCashInput & { logisticsId: number | null };

export function cashEntryBody(input: CourierCashEntryInput) {
  return { ...cashBody(input), ...(input.logisticsId !== null ? { logistics_id: input.logisticsId } : {}) };
}

/**
 * Skidka — bosh kuryer o'zi yozadi (§2): bir kuryer + kun (+ logistika, 206) =
 * bitta yozuv, `0` — o'chirish. Javobdagi yangi `cash` o'qilmaydi: jadval qayta
 * so'raladi, shunda jami qatori va tenglama ham serverdan keladi.
 */
export async function saveCourierDiscount(input: CourierCashEntryInput): Promise<void> {
  await api.put<unknown>(ENDPOINTS.chiefSalesSheetDiscount, { json: cashEntryBody(input), fallbackError: "Skidkani saqlab bo'lmadi" });
}

/**
 * Click/onlayn — bosh kuryer qo'lda yozadi (egasi, 2026-11-20; hujjat 101 §1):
 * skidka bilan bir xil qoida — bir kuryer + kun (+ logistika) = bitta yozuv, `0` —
 * o'chirish. «Topshirishi kerak» serverda qayta hisoblanadi, jadval qayta so'raladi.
 */
export async function saveCourierOnline(input: CourierCashEntryInput): Promise<void> {
  await api.put<unknown>(ENDPOINTS.chiefSalesSheetOnline, { json: cashEntryBody(input), fallbackError: "Click summasini saqlab bo'lmadi" });
}

/**
 * «Oldim» — `Idempotency-Key` bilan (`lib/attempt-key.ts`, 206 «Qo'shimcha») va filial bilan
 * (234-A §2.2, `logisticsId`; `null` — kalit yo'q, server o'zi tanlaydi yoki `400` va ro'yxat).
 */
export type CashReceiptInput = CourierCashEntryInput & { idempotencyKey: string };

/**
 * Takror kaliti izi: summa, izoh va filial. Filial boshqa — boshqa iz, demak YANGI kalit
 * (234-A §4.1: eski kalit bilan boshqa filialga yuborilsa server birinchi yozuvni qaytaradi).
 */
export function receiptSignature(input: Pick<CashReceiptInput, "amount" | "note" | "logisticsId">): string {
  return `${input.amount}|${input.note.trim()}|${input.logisticsId ?? ""}`;
}

/**
 * `deduplicated: true` — so'rov takror keldi, server o'sha yozuvni qaytardi
 * (ikkinchisi ochilmadi): bu muvaffaqiyat, xato emas.
 */
export type CashReceiptResult = { deduplicated: boolean };

export function mapCashReceiptResult(raw: unknown): CashReceiptResult {
  return { deduplicated: asRecord(raw).deduplicated === true };
}

/** «Oldim» (§2): kuryerdan olingan summa; bir kunda bir nechta yozuv yig'iladi. */
export async function addCashReceipt(input: CashReceiptInput): Promise<CashReceiptResult> {
  return mapCashReceiptResult(
    await api.post<unknown>(ENDPOINTS.chiefSalesSheetReceipts, {
      json: cashEntryBody(input),
      headers: { "Idempotency-Key": input.idempotencyKey },
      fallbackError: "Pulni yozib bo'lmadi",
    }),
  );
}

/** «Oldim» ni bekor qilish (§2) — server faqat o'sha kuni va o'zi yozganiga ruxsat beradi. */
export async function cancelCashReceipt(receiptId: number): Promise<void> {
  await api.delete<unknown>(ENDPOINTS.chiefSalesSheetReceipt(receiptId), { fallbackError: "Yozuvni bekor qilib bo'lmadi" });
}

/** Berish rejasi (§4): `date` — reja kuni (Sotuv jadvalida — bugun). */
export async function fetchIssuePlan(date: string, signal?: AbortSignal): Promise<IssuePlan> {
  return mapIssuePlan(
    await api.get<unknown>(ENDPOINTS.chiefIssuePlan, {
      searchParams: { date },
      signal,
      fallbackError: "Berish rejasini yuklashda xatolik",
    }),
  );
}

/** Server nom bermasa (§5): `sotuv_2026-11-16.xlsx` / `sotuv_2026-11-10_2026-11-16.xlsx`. */
export function salesSheetFileName(range: SheetRange): string {
  return `sotuv_${isSingleDay(range) ? range.dateFrom : `${range.dateFrom}_${range.dateTo}`}.xlsx`;
}

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Excel so'rovi — ekrandagi filtrlarning o'zi: davr va (tanlangan bo'lsa) filial; filialsiz kalit yo'q. */
export function salesSheetExportParams(range: SheetRange, salesFilial: string | null = null): Record<string, QueryValue> {
  return { date_from: range.dateFrom, date_to: range.dateTo, ...(salesFilial ? { sales_filial: salesFilial } : {}) };
}

/** Excel (§5) — fayl serverda yasaladi, sayt o'zi yig'maydi. Davr va filial — jadvaldagi bilan bir xil. Qaytaradi: fayl nomi. */
export async function downloadSalesSheetExcel(range: SheetRange, salesFilial: string | null = null): Promise<string> {
  const file = await api.download(ENDPOINTS.chiefSalesSheetExport, {
    searchParams: salesSheetExportParams(range, salesFilial),
    fallbackError: "Excel faylini yuklab bo'lmadi",
  });
  const name = file.fileName ?? salesSheetFileName(range);
  saveBlob(file.blob, name);
  return name;
}
