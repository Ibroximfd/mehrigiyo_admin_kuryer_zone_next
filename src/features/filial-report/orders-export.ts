import type { QueryValue } from "@/lib/api-client";
import { errorCode } from "@/lib/api-client";

import type { DrillRange } from "./links";

/**
 * Filial zakazlari Excel'i (hujjat 190 §3): filialga yuboriladigan ro'yxat.
 *   `received`    — davrda sizga kelgan zakazlar (qatorlar soni = kartadagi «Kelgan»);
 *   `undelivered` — hozir yopilmaganlar (soni = «Yo'lda qolganlar»). Faqat
 *                   «hozir»: `date` umuman yuborilmaydi (190 S-5).
 * Fayl serverda yasaladi, nomi `Content-Disposition` dan. Sof modul.
 */
export const ORDERS_EXPORT_KINDS = ["received", "undelivered"] as const;
export type OrdersExportKind = (typeof ORDERS_EXPORT_KINDS)[number];

export const ORDERS_EXPORT_LABELS: Record<OrdersExportKind, string> = {
  received: "Tushgan zakazlar",
  undelivered: "Yo'lda qolganlar",
};

export type ExportFilial = { id: number; code: string };

/**
 * So'rov parametrlari. `everyCard` — tanlov hisobotdagi HAMMA karta filiali:
 * unda `sales_filial` yuborilmaydi (server o'zi hammasini oladi). Filial
 * sahifasidan (bitta filial) — doim aniq id lar.
 */
export function ordersExportParams(
  kind: OrdersExportKind,
  selected: readonly ExportFilial[],
  everyCard: boolean,
  range: DrillRange,
): Record<string, QueryValue> {
  const params: Record<string, QueryValue> = {
    kind,
    sales_filial: everyCard ? null : selected.map((filial) => filial.id).join(","),
  };
  if (kind === "received") {
    params.date_from = range.dateFrom;
    params.date_to = range.dateTo;
  }
  return params;
}

/**
 * Fayl nomi zaxirasi — server `Content-Disposition` bermasa (190 §3):
 * `tushgan_{kodlar}_{sana}.xlsx` / `tushgan_{kodlar}_{from}_{to}.xlsx`,
 * `yolda_{kodlar}_{bugun}.xlsx`; kodsiz filial — id.
 */
export function ordersExportName(
  kind: OrdersExportKind,
  selected: readonly ExportFilial[],
  range: DrillRange,
  today: string,
): string {
  const codes = selected.map((filial) => filial.code.trim() || String(filial.id)).join("-") || "hammasi";
  if (kind === "undelivered") return `yolda_${codes}_${today}.xlsx`;
  const period = range.dateFrom === range.dateTo ? range.dateFrom : `${range.dateFrom}_${range.dateTo}`;
  return `tushgan_${codes}_${period}.xlsx`;
}

const ERROR_TEXT: Readonly<Record<string, string>> = {
  bad_kind: "Ro'yxat turi noto'g'ri — «Tushgan zakazlar» yoki «Yo'lda qolganlar» ni tanlang",
  date_in_future: "Kelajakdagi sanani tanlab bo'lmaydi — bugun yoki oldingi kunni tanlang",
  range_too_long: "Oraliq 93 kundan oshmasin — qisqaroq davr tanlang",
  validation_error: "Sana noto'g'ri — davrni qayta tanlang",
  filial_not_found: "Tanlangan filial ro'yxatingizda yo'q — sahifani yangilang",
  permission_denied: "Filial hisobotlari uchun dopusk yo'q — uni asosiy filialning bosh logisti beradi",
  endpoint_missing: "Zakazlar Excel'i serverda hali yo'q — backend kutilmoqda",
};

/** Server xato kodi → matn; notanish — `null` (chaqiruvchi server matnini ko'rsatadi). */
export function ordersExportErrorText(error: unknown): string | null {
  const code = errorCode(error);
  return code && Object.hasOwn(ERROR_TEXT, code) ? (ERROR_TEXT[code] ?? null) : null;
}
