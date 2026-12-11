import { mapAvatarUrl } from "@/lib/avatar";
import { isReactionKind, myReaction } from "@/lib/chat-reactions";
import type { MessageReaction, ReactionKind, ReactionUser } from "@/lib/chat-reactions";
import { asArray, asBool, asInt, asString, isRecord } from "@/lib/parse";

/**
 * Lichka va kuryerlar guruhidagi reaksiyalar (157 §5; bosh kuryer lichkasiga
 * 185 §3 ochiq) — server shakli va optimistik o'zgartirish. Turlar va umumiy
 * qoidalar `@/lib/chat-reactions` da (logist va CRM saytlari bilan bitta to'plam).
 */
export { isReactionKind, myReaction, REACTIONS } from "@/lib/chat-reactions";
export type { MessageReaction, ReactionKind, ReactionUser } from "@/lib/chat-reactions";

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
