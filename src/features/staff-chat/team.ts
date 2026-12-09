import { staffAvatarUrl } from "@/lib/avatar";
import { formatRelative, parseDate } from "@/lib/format";
import { asArray, asBool, asOptionalBool, asOptionalInt, asOptionalString, asRecord, asString, isRecord } from "@/lib/parse";
import { MATCH_NONE, makeSearchText, parseSearchQuery, scoreDigits, scoreText } from "@/lib/search";

import { parsePeerKind } from "./types";
import type { StaffPeerKind } from "./types";

/**
 * Kuryerlar guruhi a'zolari (hujjat 228, `channels/team/members/`): bosh kuryer
 * va kuryerlar. Bosh kuryer kuryerga lichka ochmaydi (`can_message: false`) —
 * ro'yxat faqat ko'rish uchun. Tartib serverniki.
 */
export type TeamMember = {
  id: number;
  kind: StaffPeerKind;
  fullName: string;
  phone: string;
  avatarUrl: string | null;
  /** Serverdagi yorliq («Bosh kuryer», «Kuryer»); bo'lmasa turidan. */
  roleLabel: string;
  online: boolean;
  lastSeenAt: string | null;
  /** Faqat kuryerda; noma'lum — `null`. */
  onShift: boolean | null;
};

export function memberKey(member: Pick<TeamMember, "kind" | "id">): string {
  return `${member.kind}:${member.id}`;
}

/** A'zo holati; noma'lum — `null` (noma'lum ≠ oflayn, hech narsa yozilmaydi). */
export function memberStatusText(member: Pick<TeamMember, "online" | "onShift" | "lastSeenAt">): string | null {
  if (member.online) return "onlayn";
  if (member.onShift) return "smenada";
  const lastSeen = parseDate(member.lastSeenAt);
  return lastSeen ? formatRelative(lastSeen) : null;
}

function mapTeamMember(raw: unknown): TeamMember | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id);
  if (id === null) return null;
  const kind = parsePeerKind(raw.kind);
  return {
    id,
    kind,
    fullName: asString(raw.full_name ?? raw.name),
    phone: asString(raw.phone),
    avatarUrl: staffAvatarUrl(raw),
    roleLabel: asOptionalString(raw.role_label)?.trim() || (kind === "courier" ? "Kuryer" : "Bosh kuryer"),
    online: asBool(raw.online ?? raw.is_online),
    lastSeenAt: asOptionalString(raw.last_seen_at),
    onShift: kind === "courier" ? asOptionalBool(raw.on_shift) : null,
  };
}

/** Javob massiv ham, `{members}` / `{results}` ham bo'lishi mumkin; takroriy a'zo bitta qoladi. */
export function mapTeamMembers(raw: unknown): TeamMember[] {
  const json = asRecord(raw);
  const items = Array.isArray(raw) ? raw : asArray(json.members ?? json.results);
  const members = new Map<string, TeamMember>();
  for (const item of items) {
    const member = mapTeamMember(item);
    if (member && !members.has(memberKey(member))) members.set(memberKey(member), member);
  }
  return [...members.values()];
}

/** Ism yoki telefon bo'yicha (kirill/lotin farqi yo'q); tartib — serverniki. */
export function searchTeamMembers(members: readonly TeamMember[], input: string): TeamMember[] {
  const query = parseSearchQuery(input);
  if (!query) return [...members];
  return members.filter(
    (member) =>
      Math.max(scoreText(makeSearchText(member.fullName), query), scoreDigits(member.phone, query)) > MATCH_NONE,
  );
}
