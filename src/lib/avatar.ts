import { resolveMediaUrl } from "@/lib/api-constants";
import { asOptionalString, isRecord } from "@/lib/parse";
import type { Json } from "@/lib/parse";

/**
 * Avatar yordamchilari — kuryer va xodim rasmlari uchun umumiy.
 *
 * Rasm yo'q yoki yuklanmasa — ism bosh harflari va `id` dan hisoblangan
 * barqaror rang: bir odam hamma joyda bir xil rangda chiqadi.
 */

/** Palitradagi ranglar soni — `globals.css` `[data-avatar-hue]` bilan bir xil. */
export const AVATAR_HUE_COUNT = 8;

/** `id` → palitra indeksi (0…7): bir odam har doim bir rangda. */
export function avatarHue(id: number): number {
  // Knuth multiplikativ xeshi — ketma-ket id lar qo'shni ranglarga tushmaydi.
  const hash = Math.imul(Math.trunc(Math.abs(id)), 2654435761) >>> 0;
  return hash % AVATAR_HUE_COUNT;
}

/** `id` noma'lum bo'lsa rang ismdan olinadi — baribir har safar bir xil. */
export function avatarHueOf(id: number | null, name: string): number {
  if (id !== null && Number.isFinite(id)) return avatarHue(id);
  let hash = 0;
  for (const char of (name ?? "").trim().toLowerCase()) {
    hash = (Math.imul(hash, 31) + (char.codePointAt(0) ?? 0)) | 0;
  }
  return avatarHue(hash);
}

/** `Aziz Karimov` → `AK`; ism bo'lmasa — `fallback` (sukut `K`, kuryer). */
export function avatarInitials(fullName: string, fallback = "K"): string {
  const letters = (fullName ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return letters || fallback;
}

/** `{url, thumb_url}` ham, oddiy satr ham — `javascript:` kabi sxemalar o'tkazilmaydi. */
export function mapAvatarUrl(raw: unknown): string | null {
  const value = isRecord(raw)
    ? asOptionalString(raw.thumb_url) ?? asOptionalString(raw.url)
    : asOptionalString(raw);
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:/i.test(trimmed)) return null;
  return resolveMediaUrl(trimmed);
}

/**
 * Xodim havolasidagi rasm (hujjat 157 §7): `avatar_url` — kichik rasm manzili
 * yoki `null`. Eski javoblarda `avatar` (`{url, thumb_url}` yoki satr) — u ham
 * o'qiladi. Kalit umuman kelmasa — `null` (bosh harflar).
 */
export function staffAvatarUrl(json: Json): string | null {
  return mapAvatarUrl(json.avatar_url) ?? mapAvatarUrl(json.avatar);
}

/**
 * Ixtiyoriy `avatarUrl` maydoni uchun: rasm bo'lsa `{avatarUrl}`, bo'lmasa
 * hech narsa — rasmsiz havola eski shaklida qoladi (keng ishlatiladigan
 * tiplar: zakaz mas'uli, «Oldi:» belgisi, lid operatori).
 */
export function optionalAvatar(json: Json): { avatarUrl?: string } {
  const avatarUrl = staffAvatarUrl(json);
  return avatarUrl ? { avatarUrl } : {};
}

/**
 * Server `avatar_url` kalitini beradimi. Eski backend bermaydi — o'shanda
 * rasm bloki chizilmaydi va ekran bugungi ko'rinishda qoladi.
 */
export function hasAvatarKey(json: Json): boolean {
  return Object.prototype.hasOwnProperty.call(json, "avatar_url");
}
