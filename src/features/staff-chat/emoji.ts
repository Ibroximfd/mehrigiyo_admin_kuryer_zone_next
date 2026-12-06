/**
 * Emoji paneli (hujjat 179 L3) — kutubxonasiz: emoji oddiy Unicode matn,
 * backendda ish yo'q. Oxirgi ishlatilganlar brauzer xotirasida turadi.
 * Bu modul sof: tarmoq va xotira yo'q.
 */

/** Ish chatida ko'p kerak bo'ladiganlar — tartib ataylab shunday. */
export const STAFF_EMOJIS: readonly string[] = [
  "👍", "👌", "🙏", "✅", "❌", "⚠️", "❗", "❓",
  "😊", "😂", "🙂", "😉", "😍", "🤔", "😅", "😔",
  "😡", "😢", "😮", "🤝", "👏", "💪", "🔥", "🎉",
  "📦", "🚚", "🏠", "📍", "📞", "💰", "💳", "🧾",
  "⏰", "📅", "✍️", "📝", "📷", "🎥", "🔁", "➡️",
];

export const RECENT_EMOJI_LIMIT = 8;

export const RECENT_EMOJI_KEY = "staff-chat:recent-emoji";

/** Xotiradagi satr → ro'yxat; buzuq qiymat — bo'sh. */
export function parseRecentEmojis(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const unique = new Set(value.filter((item): item is string => typeof item === "string" && item.length > 0));
    return [...unique].slice(0, RECENT_EMOJI_LIMIT);
  } catch {
    return [];
  }
}

export function serializeRecentEmojis(list: readonly string[]): string {
  return JSON.stringify(list);
}

/** Tanlangan emoji boshiga chiqadi, takror olib tashlanadi, ro'yxat chegaralanadi. */
export function pushRecentEmoji(
  list: readonly string[],
  emoji: string,
  limit: number = RECENT_EMOJI_LIMIT,
): string[] {
  return [emoji, ...list.filter((item) => item !== emoji)].slice(0, limit);
}

/** Emoji kursor joyiga (belgilangan bo'lak o'rniga) qo'yiladi. */
export function insertAtCaret(
  text: string,
  start: number,
  end: number,
  insert: string,
): { text: string; caret: number } {
  const from = Math.max(0, Math.min(start, text.length));
  const to = Math.max(from, Math.min(end, text.length));
  return { text: text.slice(0, from) + insert + text.slice(to), caret: from + insert.length };
}
