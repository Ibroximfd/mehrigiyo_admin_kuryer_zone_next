import type { ReportDateRange } from "@/features/orders/closed-fix";
import { ApiError, errorCode, errorMessage } from "@/lib/api-client";
import { isEndpointMissing } from "@/lib/api-availability";
import { shiftIsoDay } from "@/lib/iso-day";

import { fieldErrors } from "./order-action-rules";
import type { FieldErrors } from "./order-action-rules";

/**
 * Yopilgan zakazni bosh kuryer tuzatishi (hujjat 164, javob 166): «Yetkazildi»,
 * «Atkaz» yoki «Jarayonda» dagi o'z zakazini «Yo'lda»ga qaytaradi (o'sha kuryerda
 * qoladi, hisobotdan chiqadi) va yetkazilgan/atkaz zakazning hisobot kunini
 * o'zgartiradi. Qoidalar (pul «Oldim» qulfi, 7 kun) — serverda; bu yerda sabablar,
 * forma tekshiruvi va xato kodlarining matni. Sof modul.
 */

// ── Sabablar (166 §1.1, logistdagi `revert_reason` bilan bir xil) ───────────

export const REOPEN_REASONS = ["mistake", "courier_unassigned", "client_rescheduled", "other"] as const;
export type ReopenReason = (typeof REOPEN_REASONS)[number];

export const REOPEN_REASON_LABELS: Record<ReopenReason, string> = {
  mistake: "Xato bosilgan",
  courier_unassigned: "Kuryer biriktirilmagan edi",
  client_rescheduled: "Mijoz boshqa kunga ko'chirdi",
  other: "Boshqa sabab",
};

/** Izoh chegarasi — server ham 200 dan uzunini `400 validation_error` qiladi. */
export const FIX_NOTE_MAX = 200;

export type ReopenField = "reason" | "note";
export const REOPEN_FIELDS: readonly ReopenField[] = ["reason", "note"];

export type ReportDateField = "report_date" | "note";
export const REPORT_DATE_FIELDS: readonly ReportDateField[] = ["report_date", "note"];

function noteError(note: string): string | undefined {
  return note.trim().length > FIX_NOTE_MAX ? `Izoh ${FIX_NOTE_MAX} belgidan oshmasin` : undefined;
}

/** Qaytarish formasi: sabab majburiy, `other` da izoh majburiy. */
export function reopenErrors(input: { reason: ReopenReason | ""; note: string }): FieldErrors<ReopenField> {
  const errors: FieldErrors<ReopenField> = {};
  if (!input.reason) errors.reason = "Sababni tanlang";
  if (input.reason === "other" && !input.note.trim()) errors.note = "«Boshqa sabab» uchun izoh yozing";
  else if (noteError(input.note)) errors.note = noteError(input.note);
  return errors;
}

/** Hisobot kuni formasi: kun server oralig'ida va joriy kundan farqli. */
export function reportDateErrors(
  input: { day: string; note: string },
  range: ReportDateRange,
  current: string | null,
): FieldErrors<ReportDateField> {
  const errors: FieldErrors<ReportDateField> = {};
  if (input.day < range.min || input.day > range.max) errors.report_date = "Ruxsat etilgan kunlardan birini tanlang";
  else if (input.day === current) errors.report_date = "Boshqa kunni tanlang";
  const note = noteError(input.note);
  if (note) errors.note = note;
  return errors;
}

/** Oraliqdagi hamma kun, yangisi birinchi. Chegara — bosh kuryerda 7 kun; himoya uchun 31. */
const MAX_DAY_OPTIONS = 31;

export function reportDayOptions(range: ReportDateRange): string[] {
  const days: string[] = [];
  for (let day = range.max; day >= range.min && days.length < MAX_DAY_OPTIONS; day = shiftIsoDay(day, -1)) days.push(day);
  return days;
}

// ── Qulf sabablari va xato kodlari (166 §1.3, §3, §6) ──────────────────────

const LOCK_TEXT: Readonly<Record<string, string>> = {
  cash_confirmed: "Bu kun uchun pul topshirilgani tasdiqlangan («Oldim»)",
  too_old: "Hisobot kuni 7 kundan eski",
  order_not_closed: "Zakaz yopilmagan — «Yetkazildi», «Atkaz» yoki «Jarayonda» emas",
  order_locked_by_transfer: "Zakaz transfer javobini kutmoqda",
  not_your_order: "Zakaz boshqa bosh kuryerniki",
  order_not_found: "Zakaz topilmadi yoki endi sizda emas",
};

/** Tanilgan qulf kodining matni; notanish yoki bo'sh kod — `null`. */
export function knownLockText(code: string | null): string | null {
  return code && Object.hasOwn(LOCK_TEXT, code) ? (LOCK_TEXT[code] ?? null) : null;
}

/** Qulf kodining matni; notanish kod — umumiy jumla. `null` kod — `null`. */
export function lockedReasonText(code: string | null): string | null {
  if (!code) return null;
  return knownLockText(code) ?? "Hozir o'zgartirib bo'lmaydi";
}

/**
 * Zakaz panelida yopiq tugma sababi bilan ko'rinadimi. `order_not_closed` —
 * zakaz yo'lda (tuzatadigan narsa yo'q): tugma umuman chizilmaydi.
 */
export function shownLockedReason(code: string | null): string | null {
  return code === "order_not_closed" ? null : lockedReasonText(code);
}

/**
 * Server xatosi turi:
 *   • `locked` — qulf kodi (`cash_confirmed`, `too_old`, …). `order_locked_by_transfer`
 *     `400` bilan keladi (166 §6.1) — shuning uchun HTTP raqamiga emas, kodga qaraladi;
 *   • `validation` — `400 validation_error`, maydonlar `fields` da, bo'lmasa server `detail`;
 *   • `missing` — endpoint hali chiqmagan (kodsiz `404`, eski serverda `PATCH` — `405`).
 */
export type ClosedFixFailureKind = "locked" | "validation" | "missing" | "other";

export type ClosedFixFailure<F extends string> = {
  kind: ClosedFixFailureKind;
  message: string;
  fields: FieldErrors<F>;
};

export function closedFixFailure<F extends string>(
  error: unknown,
  known: readonly F[],
  fallback: string,
): ClosedFixFailure<F> {
  const code = errorCode(error);
  const locked = knownLockText(code);
  if (locked) return { kind: "locked", message: locked, fields: {} };
  if (isEndpointMissing(error) || (error instanceof ApiError && error.status === 405)) {
    return { kind: "missing", message: "Bu amal serverda hali yo'q — backend kutilmoqda", fields: {} };
  }
  if (code === "validation_error" || (error instanceof ApiError && error.status === 400)) {
    const fields = fieldErrors(error instanceof ApiError ? error.data : null, known);
    return { kind: "validation", message: errorMessage(error, fallback), fields };
  }
  return { kind: "other", message: errorMessage(error, fallback), fields: {} };
}
