import type { ImportStatus, ItemMatch, LeadOutcome, ParserKind, PaymentMethod, ReadMode, RejectedGuess, ResolvedBy, Verdict } from "./types";

/**
 * Fayldan yuklash kodlari → o'zbekcha matn (javob 189 §1.3–1.7). Kod — mashina
 * qiymati, matn faqat shu yerda. Notanish kod o'z holicha qaytadi — server yangi
 * kod qo'shsa ham ekranda yo'qolmaydi. Sof modul.
 */

export const STATUS_LABEL: Record<ImportStatus, string> = {
  parsing: "O'qilmoqda",
  ready: "Ko'rib chiqish",
  committing: "Zakazlar yaratilmoqda",
  committed: "Zakazlar yaratildi",
  failed: "O'qib bo'lmadi",
  cancelled: "Yopilgan",
};

export const STATUS_COLOR: Record<ImportStatus, string> = {
  parsing: "var(--info)",
  ready: "var(--warn)",
  committing: "var(--info)",
  committed: "var(--ok)",
  failed: "var(--danger)",
  cancelled: "var(--ink-faint)",
};

export const VERDICT_LABEL: Record<Verdict, string> = {
  ok: "Tayyor",
  warning: "Ogohlantirish",
  error: "Xato",
};

export const VERDICT_COLOR: Record<Verdict, string> = {
  ok: "var(--ok)",
  warning: "var(--warn)",
  error: "var(--danger)",
};

/** Qator kodlari (178 B.2 jadvali + 189 qo'shimchalari). */
const ROW_CODE_TEXT: Record<string, string> = {
  missing_phone: "Telefon yo'q",
  invalid_phone: "Telefon noto'g'ri",
  no_items: "Mahsulot aniqlanmadi",
  product_unknown: "Mahsulot katalogda topilmadi",
  unreadable_row: "Qator o'qilmadi",
  unit_not_allowed: "Bu mahsulot donalab sotilmaydi",
  product_guess: "Mahsulot taxminiy — tasdiqlang",
  product_not_granted: "Mahsulot shu filial ro'yxatida yo'q",
  product_untracked: "Mahsulot sklad nazoratida emas",
  district_unknown: "Tuman aniqlanmadi — zona yo'q",
  out_of_region: "Viloyatlaringizdan tashqarida",
  amount_mismatch: "Summa katalog narxidan farq qiladi",
  amount_missing: "Faylda summa yo'q — katalog narxi olindi",
  amount_suspicious: "Summa shubhali — alohida tasdiqlang",
  duplicate: "Takror: shu mijozga shu mahsulotlar bilan zakaz bor",
  duplicate_in_file: "Fayl ichida takror qator",
  same_client_open: "Mijozning boshqa ochiq zakazi bor",
};

/** Kod jiddiyligi — chip rangi uchun (178 B.2: error / warning / info). */
const ERROR_CODES: ReadonlySet<string> = new Set([
  "missing_phone",
  "invalid_phone",
  "no_items",
  "product_unknown",
  "unreadable_row",
  "unit_not_allowed",
]);

export function rowCodeText(code: string): string {
  return ROW_CODE_TEXT[code] ?? code;
}

export function rowCodeColor(code: string): string {
  if (ERROR_CODES.has(code)) return "var(--danger)";
  if (code === "same_client_open") return "var(--info)";
  return "var(--warn)";
}

/** `failed` sababi va keyingi qadam (189 §1.3). `detail` — AI holati (`quota|error|disabled`). */
export type FailureHelp = { title: string; text: string; suggestTemplate: boolean };

const AI_DETAIL: Record<string, string> = {
  quota: "AI limiti tugagan.",
  error: "AI xato qaytardi.",
  disabled: "Serverda AI yoqilmagan.",
};

function aiReason(detail: string | null): string | null {
  return detail ? (AI_DETAIL[detail] ?? null) : null;
}

export function failureHelp(code: string | null, detail: string | null): FailureHelp {
  switch (code) {
    case "ai_unavailable":
      return {
        title: "AI hozir ishlamayapti",
        text: aiReason(detail)
          ? `${aiReason(detail)} Faylni shablonga keltirib qayta yuklang — shablon AI'siz o'qiladi.`
          : "Faylni shablonga keltirib qayta yuklang — shablon AI'siz o'qiladi.",
        suggestTemplate: true,
      };
    case "template_mismatch":
      return {
        title: "Fayl shablonga mos emas",
        text: "Ustunlar nomi va tartibi shablondagidek bo'lishi kerak. Shablonni yuklab oling yoki «Avto» bilan qayta yuklang.",
        suggestTemplate: true,
      };
    case "unreadable_file":
      return {
        title: "Faylni o'qib bo'lmadi",
        text: "Fayl buzilgan yoki bo'sh. Excel'da ochib, «.xlsx» qilib qayta saqlang va yuklang.",
        suggestTemplate: false,
      };
    case "unsupported_file":
      return {
        title: "Fayl turi qabul qilinmaydi",
        text: "Faqat .xlsx yoki .csv. Eski .xls faylni Excel'da «.xlsx» qilib saqlab qayta yuklang.",
        suggestTemplate: false,
      };
    case "parse_timeout":
      return {
        title: "O'qish juda uzoq davom etdi",
        text: "Server o'qishni to'xtatdi. Faylni kichikroq qismlarga bo'lib yuklang yoki shablon bilan yuklang.",
        suggestTemplate: true,
      };
    case "rows_mismatch":
      return {
        title: "Qatorlar to'liq o'qilmadi",
        text: "Fayldagi hamma qator ko'rib chiqishga tushmadi — natija ishonchsiz. Qayta yuklang yoki shablon bilan yuklang.",
        suggestTemplate: true,
      };
    case "parse_failed":
      return {
        title: "Serverda kutilmagan xato",
        text: "Faylni qayta yuklab ko'ring. Takrorlansa — fayl bilan backendga xabar bering.",
        suggestTemplate: false,
      };
    default:
      return {
        title: "Faylni o'qib bo'lmadi",
        text: code ? `Sabab: ${code}. Qayta yuklab ko'ring.` : "Qayta yuklab ko'ring.",
        suggestTemplate: false,
      };
  }
}

/** Commitda o'tkazilgan qator sababi (`skipped[].code`, 189 §1.6). */
const SKIP_TEXT: Record<string, string> = {
  excluded: "Siz chiqarib tashlagansiz",
  lead_status_missing: "CRM'da lid holati topilmadi",
  create_failed: "Zakaz yaratilmadi (server xatosi)",
};

export function skipCodeText(code: string): string {
  return SKIP_TEXT[code] ?? ROW_CODE_TEXT[code] ?? (code || "Sabab ko'rsatilmagan");
}

/** Undo da qolgan zakaz sababi (189 §1.7). */
const KEPT_TEXT: Record<string, string> = {
  courier_assigned: "Kuryerga berilgan — qoldi",
  not_open: "Yopilgan yoki natijasi bor — qoldi",
};

export function keptReasonText(reason: string): string {
  return KEPT_TEXT[reason] ?? (reason || "Qoldi");
}

const LEAD_TEXT: Record<LeadOutcome, string> = {
  deleted: "Lid o'chirildi (tarixi yo'q edi)",
  kept: "Lid qoldi",
  restored: "Lid avvalgi joyiga qaytdi",
};

export function leadOutcomeText(outcome: string | null): string | null {
  if (!outcome) return null;
  return outcome in LEAD_TEXT ? LEAD_TEXT[outcome as LeadOutcome] : outcome;
}

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cash: "Naqd",
  card: "Karta",
  online: "Onlayn",
};

export const MATCH_LABEL: Record<ItemMatch, string> = {
  memory: "Saqlangan moslik",
  exact: "Katalog bo'yicha aniq",
  ai: "AI taklifi",
  manual: "Siz tanlagansiz",
  sheet: "Sklad nomi bo'yicha",
};

/** Qatorni kim hal qildi (201 A) — qisqa belgi va rangi. */
export const RESOLVED_BY_LABEL: Record<ResolvedBy, string> = {
  code: "Dastur o'qidi",
  ai: "AI aniqladi",
  manual_needed: "Ko'rib chiqing",
};

export const RESOLVED_BY_COLOR: Record<ResolvedBy, string> = {
  code: "var(--ok)",
  ai: "var(--info)",
  manual_needed: "var(--warn)",
};

/** AI hal qilgan maydon (`ai_fields`) nomi; notanish — xom kalit. */
const AI_FIELD_TEXT: Record<string, string> = {
  district: "tuman",
  region: "viloyat",
  product: "mahsulot",
  products: "mahsulot",
  items: "mahsulot",
};

/** «AI aniqladi: tuman, mahsulot» — AI bo'lmasa yoki maydon kelmasa faqat belgi. */
export function resolvedByText(resolvedBy: ResolvedBy, aiFields: readonly string[]): string {
  if (resolvedBy !== "ai" || aiFields.length === 0) return RESOLVED_BY_LABEL[resolvedBy];
  const fields = [...new Set(aiFields.map((field) => AI_FIELD_TEXT[field] ?? field))];
  return `${RESOLVED_BY_LABEL.ai}: ${fields.join(", ")}`;
}

/** Rad etilgan AI taklifi sababi (201 R2). */
export function rejectedGuessText(guess: RejectedGuess): string {
  if (guess.reason === "price_mismatch" || !guess.reason) return "AI taklif qildi, lekin narx mos emas";
  return `AI taklif qildi, lekin qabul qilinmadi (${guess.reason})`;
}

const READ_MODE_TEXT: Record<ReadMode, string> = {
  template: "Shablon bo'yicha o'qildi",
  columns: "AI ustunlarni aniqladi, qatorlarni dastur o'qidi",
  rows: "AI o'qidi",
  chief_sheet: "Logistlarning kunlik Excel formati — dastur o'qidi",
};

/** Qanday o'qilgani: `read_mode` (197 §2) bo'lsa — u, eski serverda `parser` bo'yicha; ikkalasi yo'q — `null`. */
export function readModeText(parser: ParserKind | null, readMode: ReadMode | null): string | null {
  if (readMode) return READ_MODE_TEXT[readMode];
  if (parser === "ai") return READ_MODE_TEXT.rows;
  if (parser === "template") return READ_MODE_TEXT.template;
  return null;
}

/** Tashlab yuborilgan qator sababi (`dropped_rows[].reason`, 197 §2). */
const DROP_REASON_TEXT: Record<string, string> = {
  title: "Sarlavha",
  header: "Ustun nomlari",
  total: "Jami qatori",
  empty: "Bo'sh qator",
};

export function dropReasonText(reason: string): string {
  return DROP_REASON_TEXT[reason] ?? (reason || "Sabab ko'rsatilmagan");
}

/** AI holati izohi (`parser-status`, 189 §1.2) — `null`: AI ishlayapti yoki holat noma'lum. */
export function parserStatusNote(status: { aiAvailable: boolean; reason: string | null } | null): string | null {
  if (!status || status.aiAvailable) return null;
  const reason = aiReason(status.reason) ?? "AI hozir ishlamayapti.";
  return `${reason} Faqat shablon bo'yicha o'qiladi — faylni shablonga keltirib yuklang.`;
}
