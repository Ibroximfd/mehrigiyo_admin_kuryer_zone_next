import { fieldErrors } from "@/features/chief/order-action-rules";
import type { FieldErrors } from "@/features/chief/order-action-rules";
import { ApiError, errorCode, errorMessage } from "@/lib/api-client";
import { isEndpointMissing } from "@/lib/api-availability";
import { dayTitle } from "@/lib/iso-day";
import { asArray, asOptionalInt, asOptionalNumber, asRecord, asString, isRecord } from "@/lib/parse";

/**
 * «Topshirdim» (187 §5): bosh kuryer `own` filialga pul topshirganini o'zi
 * yozadi. Forma tekshiruvi va server xato kodlarining matni — sof funksiyalar.
 * Yakuniy hukm serverniki (sana, `since`, dopusk, bekor qilish qoidasi).
 */

/** Izoh chegarasi — server ham 255 dan uzunini `400 validation_error` qiladi. */
export const HANDOVER_NOTE_MAX = 255;

export type HandoverField = "date" | "amount" | "note";
export const HANDOVER_FIELDS: readonly HandoverField[] = ["date", "amount", "note"];

export type HandoverInput = { date: string; amount: number; note: string };

/** Mijozdagi tekshiruv: sana bugundan keyin emas va `since` dan oldin emas, summa > 0, izoh ≤ 255. */
export function handoverErrors(
  input: HandoverInput,
  context: { today: string; since: string | null },
): FieldErrors<HandoverField> {
  const errors: FieldErrors<HandoverField> = {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) errors.date = "Sanani tanlang";
  else if (input.date > context.today) errors.date = "Kelajakdagi sanani tanlab bo'lmaydi";
  else if (context.since && input.date < context.since) errors.date = `Sana pul zanjiri boshlangan kundan (${dayTitle(context.since)}) oldin bo'lmasin`;
  if (!Number.isFinite(input.amount) || input.amount <= 0) errors.amount = "Summani kiriting";
  if (input.note.trim().length > HANDOVER_NOTE_MAX) errors.note = `Izoh ${HANDOVER_NOTE_MAX} belgidan oshmasin`;
  return errors;
}

/** Xato kodlari (187 §5) — odam tilida. */
const CODE_TEXT: Readonly<Record<string, string>> = {
  date_in_future: "Kelajakdagi sanani tanlab bo'lmaydi",
  before_since: "Sana pul zanjiri boshlangan kundan oldin — yoki bu filialda zanjir hali boshlanmagan",
  settlement_hub: "Bu filial puli logist Kassasi orqali topshiriladi — bu yerda yozilmaydi",
  filial_not_found: "Filial topilmadi — sahifani yangilang",
  not_found: "Yozuv topilmadi yoki boshqa bosh kuryerniki — ro'yxatni yangilang",
  already_cancelled: "Yozuv allaqachon bekor qilingan",
  forbidden: "Faqat o'zingiz yozgan yozuvni va faqat yozilgan kuni bekor qilish mumkin",
  permission_denied: "«Topshirdim» uchun dopusk yo'q — uni asosiy filialning bosh logisti beradi",
};

/** Kod bo'yicha qaysi maydon ostida ko'rsatiladi. */
const CODE_FIELD: Readonly<Record<string, HandoverField>> = {
  date_in_future: "date",
  before_since: "date",
};

/** `filial_required` tanlovi (206 §2): logistika va unga topshirilishi kerak bo'lgan summa (server soni). */
export type HandoverChoice = { id: number; name: string; toHandOver: number | null };

export type HandoverFailure = {
  message: string | null;
  fields: FieldErrors<HandoverField>;
  /** Ro'yxat eskirgan (yozuv yo'q / bekor qilingan / filial yo'q) — qayta so'rash kerak. */
  stale: boolean;
  /**
   * `400 filial_required` (206 §2, «Qo'shimcha»): qarz bir nechta logistikada —
   * qaysi biriga topshirilgani tanlanib, `filial_id` bilan qayta yuboriladi.
   * Boshqa xatoda — `null`.
   */
  choices: HandoverChoice[] | null;
};

/** `fields.filials = [{id, name, to_hand_over}]`; id siz element tashlanadi. */
export function handoverChoices(data: unknown): HandoverChoice[] {
  const json = asRecord(data);
  const source = asRecord(json.fields).filials ?? json.filials;
  const seen = new Set<number>();
  return asArray(source).flatMap((item) => {
    if (!isRecord(item)) return [];
    const id = asOptionalInt(item.id);
    if (id === null || id <= 0 || seen.has(id)) return [];
    seen.add(id);
    return [{ id, name: asString(item.name).trim() || `#${id}`, toHandOver: asOptionalNumber(item.to_hand_over) }];
  });
}

export function handoverFailure(error: unknown, fallback: string): HandoverFailure {
  if (isEndpointMissing(error)) {
    return { message: "Bu amal serverda hali yo'q — backend kutilmoqda", fields: {}, stale: false, choices: null };
  }
  const code = errorCode(error);
  if (code === "filial_required") {
    const choices = handoverChoices(error instanceof ApiError ? error.data : null);
    return {
      message: choices.length > 0 ? null : "Qarz bir nechta logistikada — sahifani yangilab qayta urinib ko'ring",
      fields: {},
      stale: choices.length === 0,
      choices: choices.length > 0 ? choices : null,
    };
  }
  const stale = code === "not_found" || code === "already_cancelled" || code === "filial_not_found";
  const text = code ? CODE_TEXT[code] : undefined;
  const field = code ? CODE_FIELD[code] : undefined;
  if (text && field) return { message: null, fields: { [field]: text }, stale, choices: null };
  if (text) return { message: text, fields: {}, stale, choices: null };
  if (code === "validation_error" || (error instanceof ApiError && error.status === 400)) {
    const fields = fieldErrors(error instanceof ApiError ? error.data : null, HANDOVER_FIELDS);
    return Object.keys(fields).length > 0
      ? { message: null, fields, stale, choices: null }
      : { message: errorMessage(error, fallback), fields: {}, stale, choices: null };
  }
  return { message: errorMessage(error, fallback), fields: {}, stale, choices: null };
}

/** Hisobot so'rovi xatolari (187 §3–4); notanish kod — `null` (umumiy holat ko'rinishi). */
const REPORT_TEXT: Readonly<Record<string, string>> = {
  date_in_future: "Kelajakdagi sanani tanlab bo'lmaydi — bugun yoki oldingi kunni tanlang",
  range_too_long: "Oraliq 93 kundan oshmasin — qisqaroq davr tanlang",
  validation_error: "Sana noto'g'ri — davrni qayta tanlang",
  filial_not_found: "Filial topilmadi — u ro'yxatingizda yo'q",
};

export function reportErrorText(error: unknown): string | null {
  const code = errorCode(error);
  return code ? (REPORT_TEXT[code] ?? null) : null;
}
