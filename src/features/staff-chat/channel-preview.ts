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

/**
 * Kanalda xabar qolmadi (235-F §4.3): server `message_id: null` va bo'sh matn
 * beradi. Eski shaklda `message_id` kaliti yo'q — media xabar ham matnsiz
 * keladi, shuning uchun faqat kalit aniq `null` bo'lsa.
 */
function isEmptyChannelPreview(raw: Record<string, unknown>): boolean {
  return "message_id" in raw && raw.message_id === null && asString(raw.text) === "";
}

/**
 * Server shakli → model; yo'q — `null`. 235-F §4.3: `{text, kind, by, at,
 * message_id}`; eski shakl — `id`, `created_at`, `deleted`. Xabar qolmagan
 * kanal qatori «Xabar o'chirildi» bo'lib turadi.
 */
export function mapServerPreview(raw: unknown): ServerPreview | null {
  if (!isRecord(raw)) return null;
  return {
    id: asOptionalInt(raw.message_id ?? raw.id),
    text: asString(raw.text),
    kind: asString(raw.kind) || "text",
    by: asOptionalString(raw.by),
    at: asOptionalString(raw.at ?? raw.created_at),
    deleted: isDeletedPreview(raw) || isEmptyChannelPreview(raw),
    isMine: knownBool(raw.is_mine),
    isRead: knownBool(raw.is_read),
  };
}

/**
 * Hodisadagi tayyor `last_message` (235-F §4.3): kalit bor — server aytganicha;
 * kalit yo'q (eski server) — `undefined`, sayt o'zi hisoblaydi.
 */
export function eventPreview(event: Record<string, unknown>): ServerPreview | null | undefined {
  if (!("last_message" in event)) return undefined;
  return mapServerPreview(event.last_message);
}

/**
 * Hodisa `last_message: null` bersa (eski shakl) — xabar qolmagan qator.
 * 235-F §4.3 da server bo'sh kanalni ham obyekt bilan beradi.
 */
const EMPTY_SERVER_PREVIEW: ServerPreview = {
  id: null,
  text: "",
  kind: "text",
  by: null,
  at: null,
  deleted: true,
  isMine: null,
  isRead: null,
};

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
    if (!fromServer && !last) return null;
    const next = fromServer ?? EMPTY_SERVER_PREVIEW;
    const same = last !== null && last.id !== null && last.id === next.id;
    return {
      id: next.id,
      text: next.deleted ? "" : next.text,
      kind: next.kind,
      // Kanal tartibi vaqti tahrir/o'chirishda o'zgarmaydi (235-F §4.3); hodisada bo'lmasa — bizdagisi.
      createdAt: next.at ?? last?.createdAt ?? null,
      isMine: next.isMine ?? (same ? last.isMine : false),
      isRead: next.isRead ?? (same ? last.isRead : false),
      deleted: next.deleted,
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
    if (!fromServer && !last) return null;
    const next = fromServer ?? EMPTY_SERVER_PREVIEW;
    return {
      id: next.id,
      text: next.deleted ? "" : next.text,
      at: next.at ?? last?.at ?? null,
      by: next.by,
      deleted: next.deleted,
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
