import { mapAvatarUrl } from "@/lib/avatar";
import { asArray, asBool, asInt, asString, isRecord } from "@/lib/parse";

/**
 * Xabar reaksiyalari (157 §5; bosh kuryer lichkasiga 185 §3 ochiq). Bir xodim bir
 * xabarga BITTA reaksiya qo'yadi — yangisi eskisini almashtiradi, o'sha
 * reaksiya yana bosilsa olib tashlanadi.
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
  /** Kim qo'ygani — server ko'pi bilan 10 kishini beradi. */
  users: ReactionUser[];
};

const KNOWN: ReadonlySet<string> = new Set(REACTIONS);

export function isReactionKind(value: unknown): value is ReactionKind {
  return typeof value === "string" && KNOWN.has(value);
}

function mapReactionUser(raw: unknown): ReactionUser | null {
  if (!isRecord(raw)) return null;
  const seatId = asInt(raw.seat_id);
  if (!seatId) return null;
  return { seatId, fullName: asString(raw.full_name), avatarUrl: mapAvatarUrl(raw.avatar_url) };
}

/**
 * Notanish tur, takror va bo'sh (`count <= 0`) reaksiya tashlanadi. Tartib —
 * serverniki: ko'pi birinchi (158 §5); sayt qayta saralamaydi.
 */
export function mapReactions(raw: unknown): MessageReaction[] {
  const byKind = new Map<ReactionKind, MessageReaction>();
  for (const item of asArray(raw)) {
    if (!isRecord(item) || !isReactionKind(item.reaction) || byKind.has(item.reaction)) continue;
    const users = asArray(item.users)
      .map(mapReactionUser)
      .filter((user): user is ReactionUser => user !== null);
    const count = Math.max(asInt(item.count), users.length);
    if (count <= 0) continue;
    byKind.set(item.reaction, { reaction: item.reaction, count, mine: asBool(item.mine), users });
  }
  return [...byKind.values()];
}

export function myReaction(reactions: readonly MessageReaction[]): ReactionKind | null {
  return reactions.find((item) => item.mine)?.reaction ?? null;
}

function withoutMe(reactions: readonly MessageReaction[], me: ReactionUser): MessageReaction[] {
  return reactions.flatMap((item) => {
    if (!item.mine) return [item];
    const count = item.count - 1;
    if (count <= 0) return [];
    return [{ ...item, count, mine: false, users: item.users.filter((user) => user.seatId !== me.seatId) }];
  });
}

/**
 * Optimistik o'zgartirish: o'sha reaksiya bosilsa — olib tashlanadi,
 * boshqasi bosilsa — almashadi. Joyida turganlar siljimaydi, yangisi
 * oxiriga qo'shiladi. Server javobi (yoki `staff_reaction`) kelgach ro'yxat
 * to'liq almashtiriladi (158 §5).
 */
export function toggleReaction(
  reactions: readonly MessageReaction[],
  kind: ReactionKind,
  me: ReactionUser,
): MessageReaction[] {
  const cleared = withoutMe(reactions, me);
  if (myReaction(reactions) === kind) return cleared;
  if (!cleared.some((item) => item.reaction === kind)) {
    return [...cleared, { reaction: kind, count: 1, mine: true, users: [me] }];
  }
  return cleared.map((item) =>
    item.reaction === kind ? { ...item, count: item.count + 1, mine: true, users: [me, ...item.users] } : item,
  );
}
