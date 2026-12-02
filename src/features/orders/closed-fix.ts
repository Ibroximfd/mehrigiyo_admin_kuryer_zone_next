import { asOptionalString } from "@/lib/parse";

/**
 * Yopilgan zakazni bosh kuryer tuzatishi (hujjat 164, javob 166 §3): «Yo'lga
 * qaytarish» va hisobot kunini o'zgartirish. Ruxsatni sayt O'ZI HISOBLAMAYDI —
 * server kalitlariga qaraydi. Kalit kelmasa (eski server) — ruxsat yo'q,
 * tugma chizilmaydi; taxmin qilinmaydi.
 */
export type ReportDateRange = { min: string; max: string };

export type ClosedFixFacts = {
  /** Shu bosh kuryer hozir zakazni «Yo'lda»ga qaytara oladimi (`can_reopen`). */
  canReopen: boolean;
  /**
   * Nega qaytarib bo'lmaydi: `cash_confirmed`, `too_old`, `order_not_closed`,
   * `order_locked_by_transfer`, `not_your_order`; ruxsat bor yoki sabab yo'q — `null`.
   */
  reopenLockedReason: string | null;
  /** Joriy hisobot kuni `YYYY-MM-DD`; ochiq zakazda `null`. */
  reportDate: string | null;
  /** Kunni o'zgartirish oralig'i (`report_date_editable` + `min`/`max`); `null` — tahrir yo'q. */
  reportDateRange: ReportDateRange | null;
  /** Nega kunni o'zgartirib bo'lmaydi — `reopenLockedReason` bilan bir xil kodlar. */
  reportDateLockedReason: string | null;
};

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function isoDay(value: unknown): string | null {
  const text = asOptionalString(value);
  return text !== null && ISO_DAY.test(text) ? text : null;
}

function editableRange(json: Record<string, unknown>): ReportDateRange | null {
  const min = isoDay(json.report_date_min);
  const max = isoDay(json.report_date_max);
  if (json.report_date_editable !== true || min === null || max === null || min > max) return null;
  return { min, max };
}

export function mapClosedFixFacts(json: Record<string, unknown>): ClosedFixFacts {
  const canReopen = json.can_reopen === true;
  const reportDateRange = editableRange(json);
  return {
    canReopen,
    reopenLockedReason: canReopen ? null : asOptionalString(json.reopen_locked_reason),
    reportDate: isoDay(json.report_date),
    reportDateRange,
    reportDateLockedReason: reportDateRange ? null : asOptionalString(json.report_date_locked_reason),
  };
}
