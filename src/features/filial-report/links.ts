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
 * Son ostidagi ro'yxat qaysi markazlar bo'yicha (hujjat 216): karta — logistika (hub + markazlari),
 * `chief/orders/` esa markaz kesimida qoldi (`sales_filial=3` faqat Qo'qon 2). Shuning uchun kartaning
 * hamma markazi yuboriladi (`sales_filial=2,3,6`, 136 §1) — ro'yxat soni kartadagi son bilan teng.
 * Eski server `center_ids` bermasa — kartaning o'zi.
 */
export type DrillTarget = { filialId: number; salesFilialIds: number[] };

export function drillTarget(card: { filial: { id: number }; centerIds: readonly number[] }): DrillTarget {
  return {
    filialId: card.filial.id,
    salesFilialIds: card.centerIds.length > 0 ? [...card.centerIds] : [card.filial.id],
  };
}

/**
 * 187 §3 jadvali, so'zma-so'z (`sales_filial` — 216 dan kartaning hamma markazi, vergul bilan):
 *   received  — `scope=all&sales_filial&date_field=assigned&date_from&date_to`
 *   incoming  — `scope=incoming&review=false&sales_filial`
 *   on_road   — `scope=active&review=false&sales_filial`
 *   in_review — `scope=all&review=true&sales_filial`
 *   delivered — `scope=all&status=delivered&date_field=delivered&sales_filial&date_from&date_to`
 *   refused   — `scope=all&status=cancelled&date_field=report&sales_filial&date_from&date_to`
 */
export function drillParams(kind: DrillKind, filialIds: readonly number[], range: DrillRange): Record<string, QueryValue> {
  const period = { date_from: range.dateFrom, date_to: range.dateTo };
  const salesFilial = filialIds.join(",");
  switch (kind) {
    case "received":
      return { scope: "all", sales_filial: salesFilial, date_field: "assigned", ...period };
    case "incoming":
      return { scope: "incoming", review: "false", sales_filial: salesFilial };
    case "on_road":
      return { scope: "active", review: "false", sales_filial: salesFilial };
    case "in_review":
      return { scope: "all", review: "true", sales_filial: salesFilial };
    case "delivered":
      return { scope: "all", status: "delivered", date_field: "delivered", sales_filial: salesFilial, ...period };
    case "refused":
      return { scope: "all", status: "cancelled", date_field: "report", sales_filial: salesFilial, ...period };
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
