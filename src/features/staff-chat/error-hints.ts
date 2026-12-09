/**
 * Chat xato kodlari (hujjat 185) — logist saytidagi `error-hints.ts` bilan
 * bir xil matnlar. Shoxlanish **kodga** qarab: matn o'zgarishi mumkin, kod — yo'q.
 */

import { ApiError, errorCode, errorMessage } from "@/lib/api-client";
import { asOptionalInt, asRecord } from "@/lib/parse";

import { isBlockedStaffFile, STAFF_TEXT_LIMIT, staffKindForFile, staffSizeLimit } from "./types";
import type { StaffChannel } from "./types";

export const PEER_INACTIVE_TEXT = "Bu foydalanuvchi faol emas";

/** Bu juftlikda yozib bo'lmaydi (eski lichka) — arxiv o'qiladi. */
export const DIRECT_NOT_ALLOWED_TEXT = "Bu suhbatda yozish yopilgan — yozishma faqat o'qish uchun";

export const TEXT_TOO_LONG_TEXT = `Xabar juda uzun — ko'pi bilan ${STAFF_TEXT_LIMIT} belgi`;

const FILE_TOO_LARGE_TEXT = "Fayl hajmi chegaradan katta";

const UNSUPPORTED_FILE_TEXT = "Bu turdagi faylni yuborib bo'lmaydi — dastur va sahifa fayllari taqiqlangan";

const HINTS: Record<string, string> = {
  file_too_large: FILE_TOO_LARGE_TEXT,
  edit_window_closed: "Tahrir muddati tugagan — bu xabarni endi tuzatib bo'lmaydi",
  message_not_found: "Xabar topilmadi — suhbat eskirgan",
  channel_not_found: "Kanal topilmadi",
  permission_denied: "Bu kanalga kirish huquqingiz yo'q",
  text_required: "Xabar bo'sh — matn yozing yoki fayl biriktiring",
  peer_inactive: PEER_INACTIVE_TEXT,
  direct_not_allowed: DIRECT_NOT_ALLOWED_TEXT,
  peer_not_found: "Suhbatdosh topilmadi — ro'yxatni yangilang",
  role_forbidden: "Bu bo'lim sizning rolingizga ochiq emas",
  unsupported_file: UNSUPPORTED_FILE_TEXT,
  text_too_long: TEXT_TOO_LONG_TEXT,
  forward_not_allowed: "Bu yozishma shaxsiy — uni faqat boshqa logist va bosh kuryer chatiga yuborish mumkin",
  order_not_visible: "Bu zakaz sizda ko'rinmaydi",
  order_not_found: "Zakaz topilmadi",
  not_your_message: "Bu xabar sizniki emas",
};

/** Yozish yopiq lichka (185 §3.1): sabab matni; yozish ochiq — `null`. */
export function writeBlockText(
  channel: Pick<StaffChannel, "canWrite" | "writeBlock">,
  peerInactive = false,
): string | null {
  if (peerInactive || channel.writeBlock === "peer_inactive") return PEER_INACTIVE_TEXT;
  if (channel.writeBlock === "direct_not_allowed" || channel.canWrite === false) return DIRECT_NOT_ALLOWED_TEXT;
  return null;
}

/** Nginx'ning o'zi qaytargan `413` (tanasi HTML, kod yo'q) ham — hajm xatosi (185 §6). */
export function isFileTooLargeError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 413 || errorCode(error) === "file_too_large");
}

/** Endpoint yo'q (eski server) yoki rolga yopiq — qayta urinish foydasiz. */
export function isChatUnavailable(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 403);
}

export function isPeerInactiveError(error: unknown): boolean {
  return errorCode(error) === "peer_inactive";
}

function fileTooLargeText(error: unknown): string {
  const limit = error instanceof ApiError ? asOptionalInt(asRecord(error.data).limit_bytes) : null;
  return limit && limit > 0 ? `Fayl hajmi chegaradan katta — chegara ${formatSize(limit)}` : FILE_TOO_LARGE_TEXT;
}

export function staffChatErrorMessage(error: unknown, fallback: string): string {
  if (isFileTooLargeError(error)) return fileTooLargeText(error);
  const code = errorCode(error);
  return (code && HINTS[code]) || errorMessage(error, fallback);
}

/** `10485760` → `10 MB`. */
export function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

/**
 * Yuborishdan oldingi tekshiruv: bo'sh fayl, taqiqlangan tur yoki chegaradan
 * katta (185 §3.7). `null` — fayl o'tadi.
 */
export function staffFileProblem(file: File | Blob): string | null {
  if (file.size === 0) return "Fayl bo'sh — boshqasini tanlang";
  const name = file instanceof File ? file.name : "";
  if (isBlockedStaffFile(name, file.type)) return UNSUPPORTED_FILE_TEXT;
  const limit = staffSizeLimit(staffKindForFile(file));
  if (file.size <= limit) return null;
  return `Fayl juda katta — ${formatSize(file.size)}. Bu tur uchun chegara: ${formatSize(limit)}.`;
}
