import { CANCEL_REASON_NEEDS_NOTE, cancelReasonLabel, isCancelReason } from "@/features/orders/cancel-reasons";
import type { CancelReason } from "@/features/orders/cancel-reasons";
import type { LogistOrder } from "@/features/orders/types";
import { isAutoConfirmCenter } from "@/features/sales-centers/types";
import type { SalesCenter } from "@/features/sales-centers/types";
import { ApiError, errorCode } from "@/lib/api-client";
import { asArray, asRecord, asString } from "@/lib/parse";

import { FIX_NOTE_MAX, closedFixFailure } from "./closed-fix";
import type { ClosedFixFailure } from "./closed-fix";
import type { FieldErrors } from "./order-action-rules";

/**
 * Atkaz sababini bosh kuryer tuzatishi (hujjat 187 §7): faqat `auto_confirm`
 * filial zakazida (logistsiz — kuryer bosgan zahoti yopiladi). Qulflar hisobot
 * kuni bilan bir xil, shuning uchun tugma `report_date_editable` ga ham
 * qaraydi. Manzil sonini bosh kuryer o'zgartirmaydi (egasi qarori). Sof modul.
 */

export type CancelFixField = "cancel_reason" | "cancel_note";
export const CANCEL_FIX_FIELDS: readonly CancelFixField[] = ["cancel_reason", "cancel_note"];

/**
 * «O'zgartirish» tugmasi ko'rinadimi: zakaz atkaz, markazi `auto_confirm` va
 * server kunni tahrirlashga ruxsat bergan (bir xil qulflar). Markaz noma'lum
 * bo'lsa — tugma yo'q (server baribir `403` beradi, taxmin qilinmaydi).
 */
export function canEditCancelReason(order: LogistOrder, centers: readonly SalesCenter[] | null): boolean {
  if (order.status !== "cancelled" || order.reportDateRange === null) return false;
  return isAutoConfirmCenter(order.salesFilial?.id, centers);
}

/** Joriy sabab server ro'yxatida bo'lsa — o'sha, aks holda (eski xodimlar kodi) — bo'sh. */
export function initialCancelReason(current: string | null | undefined): CancelReason | "" {
  return isCancelReason(current) ? current : "";
}

/** Forma: sabab majburiy va joriydan farqli (izoh o'zgarsa ham bo'ladi), `other` da izoh majburiy. */
export function cancelFixErrors(
  input: { reason: CancelReason | ""; note: string },
  current: { reason: string | null; note: string | null },
): FieldErrors<CancelFixField> {
  const errors: FieldErrors<CancelFixField> = {};
  const note = input.note.trim();
  if (!input.reason) errors.cancel_reason = "Sababni tanlang";
  else if (input.reason === current.reason && note === (current.note ?? "").trim()) {
    errors.cancel_reason = "Boshqa sababni tanlang yoki izohni o'zgartiring";
  }
  if (input.reason === CANCEL_REASON_NEEDS_NOTE && !note) errors.cancel_note = "«Boshqa sabab» uchun izoh yozing";
  else if (note.length > FIX_NOTE_MAX) errors.cancel_note = `Izoh ${FIX_NOTE_MAX} belgidan oshmasin`;
  return errors;
}

export type CancelFixFailureKind = ClosedFixFailure<CancelFixField>["kind"] | "not_auto_confirm" | "denied";

export type CancelFixFailure = {
  kind: CancelFixFailureKind;
  message: string;
  fields: FieldErrors<CancelFixField>;
};

/** `fields.<key>` ichida shu kod bormi (`["not_auto_confirm"]` yoki matn). */
function fieldHasCode(error: unknown, key: string, code: string): boolean {
  if (!(error instanceof ApiError)) return false;
  const value = asRecord(asRecord(error.data).fields)[key];
  const list = Array.isArray(value) ? asArray(value).map((item) => asString(item)) : [asString(value)];
  return list.some((item) => item.trim() === code);
}

/** `403 forbidden` + `fields.reason: not_auto_confirm` — filialda logist bor, amalni logist qiladi. */
export function isNotAutoConfirmError(error: unknown): boolean {
  return fieldHasCode(error, "reason", "not_auto_confirm");
}

/**
 * Server xatosi → matn. `403 forbidden` + `not_auto_confirm` — filialda logist
 * bor (sozlama o'zgargan): tuzatishni logist qiladi. `permission_denied` —
 * ruxsat etilmagan maydon. Qolgani — hisobot kuni bilan bir xil qulf kodlari.
 */
export function cancelFixFailure(error: unknown, fallback: string): CancelFixFailure {
  const code = errorCode(error);
  if (isNotAutoConfirmError(error)) {
    return {
      kind: "not_auto_confirm",
      message: "Bu filialda zakazni logist tasdiqlaydi — atkaz sababini logist tuzatadi",
      fields: {},
    };
  }
  if (code === "permission_denied" || code === "forbidden") {
    return { kind: "denied", message: "Bu tuzatish sizga ochilmagan", fields: {} };
  }
  // 192 §3.2: sabab faqat atkaz zakazda tuzatiladi (`409 order_not_closed`).
  if (code === "order_not_closed") {
    return { kind: "locked", message: "Zakaz atkaz emas — sababni faqat atkaz zakazda tuzatsa bo'ladi", fields: {} };
  }
  const failure = closedFixFailure(error, CANCEL_FIX_FIELDS, fallback);
  const allowed = allowedReasonsText(error);
  if (failure.kind === "validation" && allowed) {
    return { ...failure, fields: { ...failure.fields, cancel_reason: `Bu sabab qabul qilinmaydi. Mumkin: ${allowed}` } };
  }
  return failure;
}

/** `400` dagi `fields.allowed` (server ro'yxati, 192 §3.2) → «Mijoz olmadi, …»; yo'q — `null`. */
function allowedReasonsText(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  const fields = asRecord(asRecord(error.data).fields);
  if (!fields.cancel_reason) return null;
  const codes = asArray(fields.allowed)
    .map((item) => asString(item).trim())
    .filter(Boolean);
  return codes.length > 0 ? codes.map(cancelReasonLabel).join(", ") : null;
}
