/**
 * Xabar reaksiyalari — xodimlar chati (hujjat 157 §5) va kuryer chati
 * (hujjat 235 §3) uchun BITTA to'plam. Bitrix'dagidek: bir xodim bir
 * xabarga BITTA reaksiya qo'yadi — yangisi eskisini almashtiradi, o'sha
 * reaksiya yana bosilsa olib tashlanadi.
 *
 * Bu modul sof: tarmoq va server shakli yo'q (mapper'lar o'z chatida).
 */
export const REACTIONS = ["like", "love", "laugh", "wow", "done"] as const;

export type ReactionKind = (typeof REACTIONS)[number];

export type ReactionUser = {
  seatId: number;
  fullName: string;
  /** To'liq URL; rasm yo'q yoki server bermadi — `null`. */
  avatarUrl: string | null;
};

export type MessageReaction = {
  reaction: ReactionKind;
  count: number;
  /** Men ham shuni qo'yganman. */
  mine: boolean;
  /** Kim qo'ygani — server ko'pi bilan 10 kishini beradi (kuryer chatida bo'sh). */
  users: ReactionUser[];
};

const KNOWN: ReadonlySet<string> = new Set(REACTIONS);

export function isReactionKind(value: unknown): value is ReactionKind {
  return typeof value === "string" && KNOWN.has(value);
}

export function myReaction(reactions: readonly MessageReaction[]): ReactionKind | null {
  return reactions.find((item) => item.mine)?.reaction ?? null;
}
