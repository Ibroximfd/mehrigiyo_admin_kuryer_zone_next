import { api } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api-constants";
import { asInt, asRecord, isRecord } from "@/lib/parse";

import { mapChatLookup, mapChatPeers } from "./chief-chat";
import type { ChatLookupQuery, ChatLookupResult, ChatPeer } from "./chief-chat";
import { mapReactions } from "./reactions";
import type { MessageReaction, ReactionKind } from "./reactions";
import { currentChatSelf } from "./self";
import { mapStaffChannel, mapStaffMessage, mapStaffMessagesPage } from "./types";
import type { StaffChannel, StaffMessage, StaffMessagesPage, StaffPeerKind } from "./types";

/**
 * Logistlar bilan chat — tarmoq (hujjat 185 §3). Yo'llar logist saytidagi
 * `staff-chat` bilan bir xil; bosh kuryerga faqat o'z lichkalari ochiq.
 */

export const STAFF_PAGE_SIZE = 40;

/** Suhbatdoshlar — bosh kuryerga hamma filialning faol logistlari (§3.3). Tartib serverda. */
export async function fetchChatPeers(q: string | null, signal?: AbortSignal): Promise<ChatPeer[]> {
  const raw = await api.get<unknown>(ENDPOINTS.staffChatPeers, {
    searchParams: { q: q?.trim() || undefined },
    signal,
    fallbackError: "Logistlar ro'yxatini yuklab bo'lmadi",
  });
  return mapChatPeers(raw);
}

/** Lichka ochish yoki topish (§3.1) — server idempotent, ikki so'rov ikki kanal ochmaydi. */
export async function openDirectChannel(peer: { kind: StaffPeerKind; id: number }): Promise<StaffChannel> {
  const raw = await api.post<unknown>(ENDPOINTS.staffDirectChannel, {
    json: { peer_kind: peer.kind, peer_id: peer.id },
    fallbackError: "Chatni ochib bo'lmadi",
  });
  return { ...mapStaffChannel(raw), kind: "direct" };
}

export async function fetchStaffChannel(channelId: number, signal?: AbortSignal): Promise<StaffChannel> {
  const raw = await api.get<unknown>(ENDPOINTS.staffChannel(channelId), {
    signal,
    fallbackError: "Chatni yuklab bo'lmadi",
  });
  return mapStaffChannel(raw);
}

export async function fetchStaffMessages(
  channelId: number,
  options: { beforeId?: number | null; signal?: AbortSignal } = {},
): Promise<StaffMessagesPage> {
  const raw = await api.get<unknown>(ENDPOINTS.staffChannelMessages(channelId), {
    searchParams: { limit: STAFF_PAGE_SIZE, before_id: options.beforeId ?? undefined },
    signal: options.signal,
    fallbackError: "Xabarlarni yuklashda xatolik",
  });
  return mapStaffMessagesPage(raw, currentChatSelf());
}

/** Matnli xabar; `client_id` bilan takror yuborish yangi xabar yaratmaydi (§3.7). */
export async function sendStaffMessage(input: {
  channelId: number;
  text: string;
  clientId: string;
  replyToId?: number | null;
  orderId?: string | null;
}): Promise<StaffMessage> {
  const raw = await api.post<unknown>(ENDPOINTS.staffChannelMessages(input.channelId), {
    json: {
      text: input.text,
      client_id: input.clientId,
      ...(input.replyToId ? { reply_to: input.replyToId } : {}),
      ...(input.orderId ? { order_id: input.orderId } : {}),
    },
    fallbackError: "Xabar yuborilmadi",
  });
  return mapStaffMessage(raw, currentChatSelf());
}

/** Fayl, rasm, video yoki ovozli xabar (multipart). */
export async function sendStaffFile(input: {
  channelId: number;
  file: File | Blob;
  fileName: string;
  clientId: string;
  text?: string | null;
  duration?: number | null;
  replyToId?: number | null;
  orderId?: string | null;
}): Promise<StaffMessage> {
  const body = new FormData();
  body.append("file", input.file, input.fileName);
  body.append("client_id", input.clientId);
  if (input.text?.trim()) body.append("text", input.text.trim());
  if (input.duration) body.append("duration", String(Math.round(input.duration)));
  if (input.replyToId) body.append("reply_to", String(input.replyToId));
  if (input.orderId) body.append("order_id", input.orderId);
  const raw = await api.post<unknown>(ENDPOINTS.staffChannelMessages(input.channelId), {
    body,
    // Katta video sekin yuklanadi — sukutdagi 30 soniya yetmaydi.
    timeout: 300_000,
    fallbackError: "Fayl yuborishda xatolik",
  });
  return mapStaffMessage(raw, currentChatSelf());
}

/** Tahrir — matn yoki fayl ostidagi izoh (juftlikda 48 soat, §3.6). */
export async function editStaffMessage(messageId: number, text: string): Promise<StaffMessage> {
  const raw = await api.patch<unknown>(ENDPOINTS.staffMessage(messageId), {
    json: { text },
    fallbackError: "Xabarni tahrirlashda xatolik",
  });
  return mapStaffMessage(raw, currentChatSelf());
}

/** O'chirish — xabar lentada «o'chirildi» bo'lib qoladi. */
export async function deleteStaffMessage(messageId: number): Promise<void> {
  await api.delete(ENDPOINTS.staffMessage(messageId), { fallbackError: "Xabarni o'chirishda xatolik" });
}

/**
 * Javobdagi yangi reaksiyalar ro'yxati; server bermasa `null` — optimistik
 * holat qoladi va WS `staff_reaction` uni to'g'rilaydi.
 */
function toReactions(raw: unknown): MessageReaction[] | null {
  const json = asRecord(raw);
  const source = isRecord(json.message) ? json.message : json;
  return Array.isArray(source.reactions) ? mapReactions(source.reactions) : null;
}

/** Reaksiya qo'yadi; bir xodim — bir xabarga bitta (yangisi eskisini almashtiradi). */
export async function setStaffReaction(messageId: number, reaction: ReactionKind): Promise<MessageReaction[] | null> {
  const raw = await api.post<unknown>(ENDPOINTS.staffMessageReactions(messageId), {
    json: { reaction },
    fallbackError: "Reaksiya qo'yishda xatolik",
  });
  return toReactions(raw);
}

export async function clearStaffReaction(messageId: number): Promise<MessageReaction[] | null> {
  const raw = await api.delete<unknown>(ENDPOINTS.staffMessageReactions(messageId), {
    fallbackError: "Reaksiyani olib tashlashda xatolik",
  });
  return toReactions(raw);
}

/** O'qildi kursori — faqat oldinga suriladi. */
export async function markStaffChannelRead(channelId: number, lastMessageId: number): Promise<void> {
  await api.post(ENDPOINTS.staffChannelRead(channelId), {
    json: { message_id: lastMessageId },
    fallbackError: "O'qilgan deb belgilashda xatolik",
  });
}

/** Lichkaning shaxsiy holati: qadash, ovozsiz (185 §3.2). */
export async function patchChannelMe(
  channelId: number,
  patch: { pinned?: boolean; muted?: boolean; marked_unread?: boolean },
): Promise<void> {
  await api.patch(ENDPOINTS.staffChannelMe(channelId), { json: patch, fallbackError: "Saqlab bo'lmadi" });
}

/** Yo'naltirish — faqat boshqa juftlik lichkasiga (§3.7a). */
export async function forwardStaffMessage(messageId: number, channelIds: number[]): Promise<void> {
  await api.post(ENDPOINTS.staffMessageForward(messageId), {
    json: { channel_ids: channelIds },
    fallbackError: "Xabarni yo'naltirishda xatolik",
  });
}

/** Menyudagi son — ovozi o'chirilmagan lichkalar (§3.11). */
export async function fetchStaffUnread(signal?: AbortSignal): Promise<number> {
  const raw = asRecord(
    await api.get<unknown>(ENDPOINTS.staffUnreadCount, { signal, fallbackError: "O'qilmaganlar soni yuklanmadi" }),
  );
  return Math.max(0, asInt(raw.unread));
}

/** Xabardagi zakaz raqami yoki telefon (§3.9). */
export async function lookupOrders(query: ChatLookupQuery, signal?: AbortSignal): Promise<ChatLookupResult> {
  const raw = await api.get<unknown>(ENDPOINTS.staffChatLookup, {
    searchParams: { [query.type]: query.value },
    signal,
    fallbackError: "Zakazni qidirib bo'lmadi",
  });
  return mapChatLookup(raw);
}
