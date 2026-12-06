import { districtName } from "@/features/zones/types";
import type { RegionDistricts } from "@/features/zones/types";
import type { Locale } from "@/lib/i18n/locale";
import { formatPhone, formatSom } from "@/lib/format";

import type { ImportRow, ImportSummary } from "./types";

/**
 * Ko'rib chiqish ekranining ko'rinish yordamchilari — faqat formatlash va
 * filtrlash (qaysi qator ko'rinadi). Hech qanday son qo'shilmaydi: xulosa
 * raqamlari `summary` dan. Sof modul.
 */

export function money(value: number | null): string {
  return value === null ? "—" : formatSom(value);
}

export function count(value: number | null): string {
  return value === null ? "—" : String(value);
}

export function phoneText(phone: string | null): string {
  return phone ? formatPhone(phone) : "—";
}

/** Viloyat va tuman nomi lug'atdan; topilmasa — kodning o'zi (yo'qolmasin). */
export function placeText(dictionary: RegionDistricts[] | undefined, row: Pick<ImportRow, "region" | "district">, locale: Locale): string {
  const region = row.region ? dictionary?.find((item) => item.region === row.region) : undefined;
  const district = row.district ? region?.districts.find((item) => item.code === row.district) : undefined;
  const regionText = region?.name ?? row.region;
  const districtText = district ? districtName(district, locale) : row.district;
  return [regionText, districtText].filter(Boolean).join(", ") || "—";
}

// ── Filtr (ekranda qaysi qator) ─────────────────────────────────────────────

export const ROW_FILTERS = ["all", "error", "warning", "included", "unconfirmed"] as const;
export type RowFilter = (typeof ROW_FILTERS)[number];

export function matchesFilter(row: ImportRow, filter: RowFilter, unconfirmed: ReadonlySet<number>): boolean {
  switch (filter) {
    case "all":
      return true;
    case "error":
      return row.verdict === "error";
    case "warning":
      return row.verdict === "warning";
    case "included":
      return row.include && row.verdict !== "error";
    case "unconfirmed":
      return unconfirmed.has(row.row);
  }
}

/** Chip sonlari — `summary` dan (server); `unconfirmed` — `409` javobidagi ro'yxat uzunligi. */
export function filterCount(summary: ImportSummary | null, filter: RowFilter, unconfirmedCount: number): number | undefined {
  if (filter === "unconfirmed") return unconfirmedCount;
  if (!summary) return undefined;
  const value = filter === "all" ? summary.total : filter === "included" ? summary.included : summary[filter];
  return value ?? undefined;
}

export const ROW_FILTER_LABEL: Record<RowFilter, string> = {
  all: "Hammasi",
  error: "Xato",
  warning: "Ogohlantirish",
  included: "Zakaz bo'ladi",
  unconfirmed: "Tasdiqlanmagan",
};

export const ROW_FILTER_COLOR: Partial<Record<RowFilter, string>> = {
  error: "var(--danger)",
  warning: "var(--warn)",
  included: "var(--ok)",
  unconfirmed: "var(--danger)",
};

/** Taxminiy mahsulot hali tasdiqlanmagan — `product_guess` kodi turibdi. */
export function hasGuess(row: ImportRow): boolean {
  return row.codes.includes("product_guess");
}

/** `duplicate` belgili va hali «ko'rdim» deyilmagan qator (`duplicate_in_file` ga ack yo'q, 192 §4.4). */
export function needsDuplicateAck(row: Pick<ImportRow, "codes" | "duplicateAck">): boolean {
  return row.codes.includes("duplicate") && !row.duplicateAck;
}

/**
 * Ommaviy «Kiritish»/«Chiqarish» rejasi. Server `include: true` da `duplicate`
 * qatorlarga `duplicate_ack` ni o'zi qo'yadi (192 §4.4) — takrorlar ham
 * kiritiladi, faqat ular soni bitta tasdiq oynasida aytiladi.
 */
export function bulkIncludePlan(
  rows: readonly Pick<ImportRow, "row" | "codes" | "duplicateAck">[],
  include: boolean,
): { rows: number[]; duplicates: number } {
  return {
    rows: rows.map((row) => row.row),
    duplicates: include ? rows.filter(needsDuplicateAck).length : 0,
  };
}

/** Qator hali tasdiq kutadimi (`409 unconfirmed_rows` sabablari): taxminiy mahsulot yoki shubhali summa. */
export function needsConfirmation(row: ImportRow): boolean {
  return hasGuess(row) || row.amountConfirmRequired;
}

/**
 * `409` ro'yxatidan tasdiqlangan qatorlar chiqariladi — server qaytargan
 * yangi qator holatiga qarab (o'zimiz hisoblamaymiz, flaglarga qaraymiz).
 */
export function pruneUnconfirmed(unconfirmed: ReadonlySet<number>, updated: readonly ImportRow[]): Set<number> {
  const next = new Set(unconfirmed);
  for (const row of updated) {
    if (next.has(row.row) && !needsConfirmation(row)) next.delete(row.row);
  }
  return next;
}

/** «7-qator» yoki ko'p qatorli zakazda «7–9-qatorlar». */
export function rowsLabel(row: Pick<ImportRow, "row" | "fileRows">): string {
  const rows = row.fileRows.length > 0 ? row.fileRows : [row.row];
  const first = rows[0] ?? row.row;
  const last = rows[rows.length - 1] ?? row.row;
  return first === last ? `${first}-qator` : `${first}–${last}-qatorlar`;
}

export const UNIT_LABEL: Record<"box" | "piece", string> = {
  box: "karobka",
  piece: "dona",
};

/** Ishonch foizi (AI taklifi): `0.74` → «74%». */
export function confidenceText(confidence: number | null): string | null {
  if (confidence === null || !Number.isFinite(confidence)) return null;
  return `${Math.round(Math.min(1, Math.max(0, confidence)) * 100)}%`;
}
