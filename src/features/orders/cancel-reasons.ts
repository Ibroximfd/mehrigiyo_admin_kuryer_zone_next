/**
 * Atkaz sababini bosh kuryer tuzatganda server qabul qiladigan kodlar
 * (`PATCH chief/orders/{id}/ {cancel_reason}`, javob 192 §3.2; boshqasi —
 * `400 validation_error` + `fields.allowed`). Faqat `auto_confirm` filial
 * zakazida (hujjat 187 §7). `other` — izoh majburiy. Matnlar CRM bilan bir
 * xil. Sof modul.
 */
export const CANCEL_REASONS = [
  { value: "not_taken", label: "Mijoz olmadi" },
  { value: "changed_mind", label: "Mijoz fikridan qaytdi" },
  { value: "found_cheaper", label: "Mijoz arzonroq topdi" },
  { value: "wrong_item", label: "Noto'g'ri mahsulot" },
  { value: "too_slow", label: "Yetkazish juda uzoq" },
  { value: "mistake", label: "Xato buyurtma" },
  { value: "product_issue", label: "Mahsulot bilan muammo" },
  { value: "staff_issue", label: "Xodimlar bilan muammo" },
  { value: "other", label: "Boshqa sabab" },
] as const;

export type CancelReason = (typeof CANCEL_REASONS)[number]["value"];

export const CANCEL_REASON_NEEDS_NOTE: CancelReason = "other";

/**
 * Tanlab bo'lmaydigan, lekin eski zakazlarda uchraydigan kodlar (xodimlar
 * to'plami, `02_DOMAIN_MODEL` §2.5) — faqat ko'rsatish uchun.
 */
const EXTRA_LABELS: Readonly<Record<string, string>> = {
  client_refused: "Mijoz rad etdi",
  no_answer: "Javob bermadi",
  wrong_address: "Manzil xato",
  duplicate: "Dublikat",
  out_of_stock: "Mahsulot yo'q",
  payment_failed: "To'lov o'tmadi",
  client_request: "Mijoz so'radi",
};

export function isCancelReason(value: string | null | undefined): value is CancelReason {
  return CANCEL_REASONS.some((item) => item.value === value);
}

/** Kod → matn; notanish kod yashirilmaydi — o'z holicha. Bo'sh — `""`. */
export function cancelReasonLabel(reason: string | null | undefined): string {
  const key = (reason ?? "").trim();
  if (!key) return "";
  return CANCEL_REASONS.find((item) => item.value === key)?.label ?? EXTRA_LABELS[key] ?? key;
}

/** Kim bekor qilgani — rol so'zi (`cancel.by_kind`, 201 B1); notanish yoki bo'sh — `""`. */
const CANCEL_ACTOR_LABELS: Readonly<Record<string, string>> = {
  logist: "Logist",
  chief_courier: "Bosh kuryer",
  operator: "Operator",
  system: "Tizim",
  client: "Mijoz",
};

export function cancelActorLabel(kind: string | null | undefined): string {
  return CANCEL_ACTOR_LABELS[(kind ?? "").trim()] ?? "";
}
