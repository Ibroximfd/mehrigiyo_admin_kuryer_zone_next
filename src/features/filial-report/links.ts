import type { QueryValue } from "@/lib/api-client";

/**
 * Son bosilsa — zakazlar ro'yxati (178 A.4, 187 §3 jadvali). Yangi endpoint
 * yo'q: `chief/orders/` aynan shu parametrlar bilan, har son ro'yxat `count`
 * bilan teng (serverda testda qulflangan). Sof modul.
 */
export const DRILL_KINDS = ["received", "incoming", "on_road", "in_review", "delivered", "refused"] as const;
export type DrillKind = (typeof DRILL_KINDS)[number];

export const DRILL_LABELS: Record<DrillKind, string> = {
  received: "Kelgan",
  incoming: "Kuryerga berilmagan",
  on_road: "Yo'lda",
  in_review: "Jarayonda",
  delivered: "Yetkazildi",
  refused: "Atkaz",
};

/** Joriy holat sonlari — davrga bog'liq emas (kun qatorida bosilmaydi). */
const CURRENT_STATE: ReadonlySet<DrillKind> = new Set(["incoming", "on_road", "in_review"]);

export function isCurrentStateKind(kind: DrillKind): boolean {
  return CURRENT_STATE.has(kind);
}

export function isDrillKind(value: string | null): value is DrillKind {
  return value !== null && (DRILL_KINDS as readonly string[]).includes(value);
}

export type DrillRange = { dateFrom: string; dateTo: string };

/**
 * 187 §3 jadvali, so'zma-so'z:
 *   received  — `scope=all&sales_filial&date_field=assigned&date_from&date_to`
 *   incoming  — `scope=incoming&review=false&sales_filial`
 *   on_road   — `scope=active&review=false&sales_filial`
 *   in_review — `scope=all&review=true&sales_filial`
 *   delivered — `scope=all&status=delivered&date_field=delivered&sales_filial&date_from&date_to`
 *   refused   — `scope=all&status=cancelled&date_field=report&sales_filial&date_from&date_to`
 */
export function drillParams(kind: DrillKind, filialId: number, range: DrillRange): Record<string, QueryValue> {
  const period = { date_from: range.dateFrom, date_to: range.dateTo };
  switch (kind) {
    case "received":
      return { scope: "all", sales_filial: filialId, date_field: "assigned", ...period };
    case "incoming":
      return { scope: "incoming", review: "false", sales_filial: filialId };
    case "on_road":
      return { scope: "active", review: "false", sales_filial: filialId };
    case "in_review":
      return { scope: "all", review: "true", sales_filial: filialId };
    case "delivered":
      return { scope: "all", status: "delivered", date_field: "delivered", sales_filial: filialId, ...period };
    case "refused":
      return { scope: "all", status: "cancelled", date_field: "report", sales_filial: filialId, ...period };
  }
}

/**
 * Excel fayl nomi zaxirasi (187 §8) — server `Content-Disposition` bermasa:
 * `filial_{code}_{from}_{to}.xlsx`, bir kun — `filial_{code}_{date}.xlsx`;
 * `code` bo'sh bo'lsa filial id.
 */
export function filialExcelName(filial: { id: number; code: string }, range: DrillRange): string {
  const code = filial.code.trim() || String(filial.id);
  const period = range.dateFrom === range.dateTo ? range.dateFrom : `${range.dateFrom}_${range.dateTo}`;
  return `filial_${code}_${period}.xlsx`;
}
