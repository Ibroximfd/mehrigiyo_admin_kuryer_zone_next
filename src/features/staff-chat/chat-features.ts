import { asArray } from "@/lib/parse";

/**
 * Chat imkoniyatlari — `GET staff-chat/channels/` javobidagi `features`
 * ro'yxati (logist va CRM saytlaridagi o'sha qoida, hujjat 157 §6). Bosh
 * kuryerga faqat o'zgarishi kerak bo'lganlari o'qiladi; notanish kalit tashlanadi.
 * Kalit kelmasa (eski server) — hammasi avvalgidek.
 */
export const CHAT_FEATURES = [
  /*
   * Javob 235-F §4: o'z xabari muddatsiz tahrirlanadi va o'chiriladi. Bo'lmasa
   * — eski muddat qoidasi (`canEditStaffMessage`). `read_to_author` (§15) bu
   * ro'yxatda yo'q: `staff_read` keshdagi har qanday kanalga qo'llanadi.
   */
  "edit_anytime",
] as const;

export type ChatFeature = (typeof CHAT_FEATURES)[number];

export type ChatFeatures = ReadonlySet<ChatFeature>;

/** Eski server yoki ro'yxat hali yuklanmagan. */
export const NO_CHAT_FEATURES: ChatFeatures = new Set<ChatFeature>();

const KNOWN: ReadonlySet<string> = new Set(CHAT_FEATURES);

function isChatFeature(value: unknown): value is ChatFeature {
  return typeof value === "string" && KNOWN.has(value);
}

export function parseChatFeatures(raw: unknown): ChatFeatures {
  return new Set(asArray(raw).filter(isChatFeature));
}

export function hasChatFeature(features: ChatFeatures | null | undefined, feature: ChatFeature): boolean {
  return features?.has(feature) ?? false;
}
