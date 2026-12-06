import type { FieldErrors } from "@/features/chief/order-action-rules";
import { shiftIsoDay } from "@/lib/iso-day";

import type { ParserChoice } from "./types";

/**
 * Yuklash formasi (javob 189 §1.1): fayl (.xlsx/.csv, ≤ 10 MB), filial, izoh
 * (≤ 500), parser. Yetkazish sanasi so'ralmaydi (egasi, 2026-12-06): u fayldagi
 * zakaz qatorida bo'ladi, bo'lmasa server bugunni oladi; qator sanasi ko'rib
 * chiqishda tuzatiladi (`deliveryDateBounds`). Fayl turini server mazmuni
 * bo'yicha baribir tekshiradi — bu yerda faqat aniq rad etiladigani
 * to'xtatiladi (eski .xls, makrosli .xlsm, katta fayl). Sof modul.
 */

export const UPLOAD_FIELDS = ["file", "filial_id", "parser", "note"] as const;
export type UploadField = (typeof UPLOAD_FIELDS)[number];

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const UPLOAD_NOTE_MAX = 500;
export const DATE_BACK_DAYS = 7;
export const DATE_AHEAD_DAYS = 60;
/** Fayl tanlash oynasi uchun. */
export const ACCEPTED_FILES = ".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv";

export type UploadInput = {
  file: { name: string; size: number } | null;
  filialId: number | null;
  note: string;
  parser: ParserChoice;
};

/** Ko'rib chiqishda qator sanasi oralig'i: bugundan 7 kun oldin … 60 kun keyin. */
export function deliveryDateBounds(today: string): { min: string; max: string } {
  return { min: shiftIsoDay(today, -DATE_BACK_DAYS), max: shiftIsoDay(today, DATE_AHEAD_DAYS) };
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
}

export function uploadErrors(input: UploadInput): FieldErrors<UploadField> {
  const errors: FieldErrors<UploadField> = {};
  if (!input.file) errors.file = "Faylni tanlang";
  else {
    const extension = extensionOf(input.file.name);
    if (extension === "xls") errors.file = "Eski .xls o'qilmaydi — Excel'da «.xlsx» qilib saqlab qayta tanlang";
    else if (extension === "xlsm") errors.file = "Makrosli fayl qabul qilinmaydi — «.xlsx» qilib saqlang";
    else if (extension !== "xlsx" && extension !== "csv") errors.file = "Faqat .xlsx yoki .csv fayl";
    else if (input.file.size > MAX_FILE_BYTES) errors.file = "Fayl 10 MB dan katta — bo'lib yuklang";
    else if (input.file.size === 0) errors.file = "Fayl bo'sh";
  }
  if (input.filialId === null) errors.filial_id = "Filialni tanlang";
  if (input.note.trim().length > UPLOAD_NOTE_MAX) errors.note = `Izoh ${UPLOAD_NOTE_MAX} belgidan oshmasin`;
  return errors;
}
