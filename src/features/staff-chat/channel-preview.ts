import { parseDate } from "@/lib/format";
import { asOptionalInt, asOptionalString, asString, isRecord } from "@/lib/parse";

import type { ChatPeer, PeerLastMessage } from "./chief-chat";
import { isDeletedPreview } from "./types";
import type { StaffChannel, StaffChannelPreview } from "./types";

/**
 * Ro'yxatdagi «oxirgi xabar» — tahrir va o'chirishda ham to'g'ri tursin (egasi,
 * 2026-12-11 §16d: «Test» → «Test test» tahrirlansa chap ro'yxatda eski matn
 * qolardi). Logist va CRM saytlaridagi qoida; bosh kuryerda ikki qator turi bor:
 * lichka (`peers/`) va kuryerlar guruhi. Sof modul: kesh bilan ishlash `realtime.ts` da.
 */

/** Tahrirlangan/o'chirilgan xabardan ro'yxat uchun kerakli qism (o'chirish hodisasida vaqt noma'lum bo'lishi mumkin). */
export type PreviewTarget = {
  id: number;
  text: string;
  isDeleted: boolean;
  createdAt: string | null;
  sender?: { fullName?: string | null } | null;
};

/** Hodisadagi tayyor `last_message` (235 §4) — lichka va guruh qatoriga bir xil o'qiladi. */
export type ServerPreview = {
  id: number | null;
  text: string;
  kind: string;
  by: string | null;
  at: string | null;
  deleted: boolean;
  /** Qabul qiluvchiga qarab; hodisa bermasa — `null`. */
  isMine: boolean | null;
  isRead: boolean | null;
};

function knownBool(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

/** `{id?, text, kind?, by?, at | created_at, deleted?}` → model; yo'q — `null`. */
export function mapServerPreview(raw: unknown): ServerPreview | null {
  if (!isRecord(raw)) return null;
  return {
    id: asOptionalInt(raw.id),
    text: asString(raw.text),
    kind: asString(raw.kind) || "text",
    by: asOptionalString(raw.by),
    at: asOptionalString(raw.at ?? raw.created_at),
    deleted: isDeletedPreview(raw),
    isMine: knownBool(raw.is_mine),
    isRead: knownBool(raw.is_read),
  };
}

/**
 * Hodisadagi tayyor `last_message` (235 §4): kalit bor — server aytganicha
 * (`null` ham — kanalda xabar qolmadi); kalit yo'q (eski server) — `undefined`,
 * sayt o'zi hisoblaydi.
 */
export function eventPreview(event: Record<string, unknown>): ServerPreview | null | undefined {
  if (!("last_message" in event)) return undefined;
  return mapServerPreview(event.last_message);
}

/** Qatorni tanish kaliti: id, yuborilgan vaqt va (guruhda) muallif. */
type PreviewKey = { id?: number | null; at: string | null; by?: string | null };

/**
 * Xabar ro'yxatdagi oxirgi xabarmi: server `id` bergan bo'lsa — id bo'yicha;
 * bermasa — yuborilgan vaqt (soniyagacha) va muallif ismi bo'yicha. Aniqlab
 * bo'lmasa — `false` (begona qatorni buzgandan ko'ra eski matn afzal).
 */
export function isPreviewOf(
  preview: PreviewKey | null,
  message: Pick<PreviewTarget, "id" | "createdAt" | "sender">,
): boolean {
  if (!preview) return false;
  if (typeof preview.id === "number" && preview.id > 0) return preview.id === message.id;
  const shown = parseDate(preview.at)?.getTime();
  const sent = parseDate(message.createdAt)?.getTime();
  if (shown === undefined || sent === undefined) return false;
  if (Math.floor(shown / 1000) !== Math.floor(sent / 1000)) return false;
  const author = message.sender?.fullName?.trim();
  return !preview.by || !author || preview.by.trim() === author;
}

/** Lichka qatori (`peers/`): tahrirlangan (o'chirilgan) xabar — vaqt va turi o'zgarmaydi. */
export function peerPreviewAfter(
  last: PeerLastMessage | null,
  message: PreviewTarget,
  fromServer?: ServerPreview | null,
): PeerLastMessage | null {
  if (fromServer !== undefined) {
    if (!fromServer) return null;
    const same = last !== null && last.id !== null && last.id === fromServer.id;
    return {
      id: fromServer.id,
      text: fromServer.deleted ? "" : fromServer.text,
      kind: fromServer.kind,
      createdAt: fromServer.at,
      isMine: fromServer.isMine ?? (same ? last.isMine : false),
      isRead: fromServer.isRead ?? (same ? last.isRead : false),
      deleted: fromServer.deleted,
    };
  }
  if (!last || !isPreviewOf({ id: last.id, at: last.createdAt }, message)) return last;
  return {
    ...last,
    id: last.id ?? message.id,
    text: message.isDeleted ? "" : message.text,
    deleted: message.isDeleted,
  };
}

/** Kuryerlar guruhi qatori: muallif va vaqt o'zgarmaydi. */
export function teamPreviewAfter(
  last: StaffChannelPreview | null,
  message: PreviewTarget,
  fromServer?: ServerPreview | null,
): StaffChannelPreview | null {
  if (fromServer !== undefined) {
    if (!fromServer) return null;
    return {
      id: fromServer.id,
      text: fromServer.deleted ? "" : fromServer.text,
      at: fromServer.at,
      by: fromServer.by,
      deleted: fromServer.deleted,
    };
  }
  if (!last || !isPreviewOf(last, message)) return last;
  return {
    ...last,
    id: last.id ?? message.id,
    text: message.isDeleted ? "" : message.text,
    deleted: message.isDeleted,
  };
}

/** Suhbatdoshlar ro'yxati: o'sha kanal qatori yangilanadi; o'zgarmasa — o'sha massiv. */
export function withPeerPreview(
  peers: ChatPeer[],
  channelId: number,
  message: PreviewTarget,
  fromServer?: ServerPreview | null,
): ChatPeer[] {
  let changed = false;
  const next = peers.map((peer) => {
    const channel = peer.channel;
    if (channel?.id !== channelId) return peer;
    const lastMessage = peerPreviewAfter(channel.lastMessage, message, fromServer);
    if (lastMessage === channel.lastMessage) return peer;
    changed = true;
    return { ...peer, channel: { ...channel, lastMessage } };
  });
  return changed ? next : peers;
}

/** Kuryerlar guruhi: boshqa kanal yoki o'zgarish yo'q — o'sha obyekt. */
export function withTeamPreview(
  team: StaffChannel,
  channelId: number,
  message: PreviewTarget,
  fromServer?: ServerPreview | null,
): StaffChannel {
  if (team.id !== channelId) return team;
  const lastMessage = teamPreviewAfter(team.lastMessage, message, fromServer);
  return lastMessage === team.lastMessage ? team : { ...team, lastMessage };
}
