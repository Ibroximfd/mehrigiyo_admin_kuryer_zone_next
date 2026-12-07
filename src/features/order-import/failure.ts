import { fieldErrors } from "@/features/chief/order-action-rules";
import type { FieldErrors } from "@/features/chief/order-action-rules";
import { ApiError, errorCode, errorMessage } from "@/lib/api-client";
import { isEndpointMissing } from "@/lib/api-availability";

/**
 * Fayldan yuklash xato kodlari → odam tili (javob 189 §1.1–1.7). Kod bo'yicha
 * shoxlanadi, matnga qaralmaydi. Maydonli `400 validation_error` — maydon
 * ostida; qolgani forma ostida bitta matn. Sof modul.
 */

const CODE_TEXT: Readonly<Record<string, string>> = {
  endpoint_missing: "Fayldan yuklash serverda hali yo'q — backend yangilanishi kutilmoqda",
  file_too_large: "Fayl 10 MB dan katta — server qabul qilmadi. Faylni bo'lib yuklang.",
  unsupported_file:
    "Bu fayl turi qabul qilinmaydi. Faqat .xlsx yoki .csv. Eski .xls faylni Excel'da «.xlsx» qilib saqlab qayta yuklang.",
  filial_not_found: "Bu filial sizga bog'lanmagan yoki faol emas — ro'yxatdan boshqasini tanlang",
  logistics_without_logist:
    "Bu filial logistikasida faol logist yo'q — zakazlar hech qaysi logist doskasiga tushmaydi. Logist biriktirilgach qayta yuklang.",
  permission_denied: "Fayldan yuklash sizga ochilmagan — dopuskni bosh logist beradi",
  import_not_found: "Yuklash topilmadi — u boshqa bosh kuryerniki yoki o'chirilgan",
  import_not_editable: "Yuklash allaqachon tasdiqlangan yoki yopilgan — endi o'zgartirib bo'lmaydi",
  row_not_found: "Qator topilmadi — ko'rib chiqishni yangilang",
  idempotency_key_required: "So'rov kalitsiz ketdi — sahifani yangilab qayta urinib ko'ring",
  unconfirmed_rows: "Tasdiqlanmagan qatorlar bor — avval ularni tasdiqlang",
  import_duplicate_in_progress:
    "Shu fayl boshqa yuklash bilan hozir zakazga aylantirilmoqda. U tugagach qayta urinib ko'ring.",
  undo_window_closed: "Bekor qilish muddati (24 soat) tugagan — zakazlarni endi alohida boshqarasiz",
};

/** Holat eskirgan — ko'rib chiqishni qayta so'rash kerak. */
const STALE_CODES: ReadonlySet<string> = new Set([
  "import_not_editable",
  "row_not_found",
  "undo_window_closed",
  "import_duplicate_in_progress",
]);

export type ImportFailure<F extends string> = {
  message: string | null;
  fields: FieldErrors<F>;
  code: string | null;
  stale: boolean;
};

export function importFailure<F extends string>(error: unknown, known: readonly F[], fallback: string): ImportFailure<F> {
  if (isEndpointMissing(error)) {
    return { message: CODE_TEXT.endpoint_missing ?? fallback, fields: {}, code: "endpoint_missing", stale: false };
  }
  const code = errorCode(error);
  const stale = code !== null && STALE_CODES.has(code);
  // `413` ko'pincha nginx'dan kodsiz keladi — holat bo'yicha.
  if (error instanceof ApiError && error.status === 413) {
    return { message: CODE_TEXT.file_too_large ?? fallback, fields: {}, code: code ?? "file_too_large", stale };
  }
  if (code === "validation_error" || (error instanceof ApiError && error.status === 400 && !code)) {
    const fields = fieldErrors(error instanceof ApiError ? error.data : null, known);
    if (Object.keys(fields).length > 0) return { message: null, fields, code, stale };
    return { message: errorMessage(error, fallback), fields: {}, code, stale };
  }
  const text = code ? CODE_TEXT[code] : undefined;
  if (text) return { message: text, fields: {}, code, stale };
  return { message: errorMessage(error, fallback), fields: {}, code, stale };
}

/** Faqat matn kerak bo'lgan joylar (toast, banner). */
export function importErrorText(error: unknown, fallback: string): string {
  return importFailure<string>(error, [], fallback).message ?? fallback;
}
