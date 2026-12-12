import { api } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api-constants";
import { asInt, asRecord, isRecord } from "@/lib/parse";

import { parseChatFeatures } from "./chat-features";
import type { ChatFeature } from "./chat-features";
import { mapChatLookup, mapChatPeers } from "./chief-chat";
import type { ChatLookupQuery, ChatLookupResult, ChatPeer } from "./chief-chat";
import { deliverFirstMessage, directTargetBody } from "./direct-draft";
import type { DirectTarget, FirstMessageInput, FirstMessageOutcome, FirstMessageResult } from "./direct-draft";
import { mapReactions } from "./reactions";
import type { MessageReaction, ReactionKind } from "./reactions";
import { currentChatSelf } from "./self";
import { mapTeamMembers } from "./team";
import type { TeamMember } from "./team";
import { mapStaffChannel, mapStaffMessage, mapStaffMessagesPage } from "./types";
import type { StaffChannel, StaffMessage, StaffMessagesPage, StaffPeerKind } from "./types";

/**
 * Logistlar bilan chat — tarmoq (hujjat 185 §3). Yo'llar logist saytidagi
 * `staff-chat` bilan bir xil; bosh kuryerga o'z lichkalari va kuryerlar guruhi ochiq.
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

/** Lichka ochish — suhbatdosh yoki o'rin bo'yicha (eski server zaxirasi, 205 A1.3). */
async function openDirectByTarget(target: DirectTarget): Promise<StaffChannel> {
  const raw = await api.post<unknown>(ENDPOINTS.staffDirectChannel, {
    json: directTargetBody(target),
    fallbackError: "Chatni ochib bo'lmadi",
  });
  return { ...mapStaffChannel(raw), kind: "direct" };
}

/**
 * `201 {success, message, channel}`; `client_id` takrori — `200`, o'sha xabar.
 * Kanal javobda bo'lmasa — xabardagi id (sarlavha suhbatdoshdan).
 */
export function toFirstMessageResult(raw: unknown): FirstMessageResult {
  const json = asRecord(raw);
  const message = { ...mapStaffMessage(isRecord(json.message) ? json.message : raw, currentChatSelf()), isMine: true };
  const channel = mapStaffChannel(isRecord(json.channel) ? json.channel : {});
  const id = channel.id > 0 ? channel.id : message.channelId;
  if (id <= 0) throw new Error("Server kanalni qaytarmadi");
  return {
    channel: { ...channel, id, kind: "direct" },
    message: message.channelId > 0 ? message : { ...message, channelId: id },
  };
}

/** Hujjat 205 A1.3: `POST channels/direct/messages/` — xabar o'tmasa kanal ham yaratilmaydi. */
export async function postFirstDirectMessage(target: DirectTarget, input: FirstMessageInput): Promise<FirstMessageResult> {
  const fields = directTargetBody(target);
  if (!input.file) {
    const raw = await api.post<unknown>(ENDPOINTS.staffDirectMessages, {
      json: {
        ...fields,
        text: input.text,
        client_id: input.clientId,
        ...(input.orderId ? { order_id: input.orderId } : {}),
      },
      fallbackError: "Xabar yuborilmadi",
    });
    return toFirstMessageResult(raw);
  }
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.append(key, String(value));
  body.append("file", input.file, input.fileName || "fayl");
  body.append("client_id", input.clientId);
  if (input.text.trim()) body.append("text", input.text.trim());
  if (input.duration) body.append("duration", String(Math.round(input.duration)));
  if (input.orderId) body.append("order_id", input.orderId);
  const raw = await api.post<unknown>(ENDPOINTS.staffDirectMessages, {
    body,
    // Katta video sekin yuklanadi — sukutdagi 30 soniya yetmaydi.
    timeout: 300_000,
    fallbackError: "Fayl yuborishda xatolik",
  });
  return toFirstMessageResult(raw);
}

/** Yangi yo'l bu sessiyada «yo'q» chiqdimi — har xabarda qayta urilmasin. */
let firstMessageRouteMissing = false;

/** Testlar uchun. */
export function _resetFirstMessageRouteForTests(): void {
  firstMessageRouteMissing = false;
}

/**
 * Birinchi xabar (205 A1.3) — yangi yo'l, eski serverda `channels/direct/`
 * + oddiy xabar. Tanlov qoidasi `deliverFirstMessage` da.
 */
export function sendFirstDirectMessage(target: DirectTarget, input: FirstMessageInput): Promise<FirstMessageOutcome> {
  return deliverFirstMessage(target, input, {
    routeMissing: () => firstMessageRouteMissing,
    markRouteMissing: () => {
      firstMessageRouteMissing = true;
    },
    postFirst: postFirstDirectMessage,
    openDirect: openDirectByTarget,
    sendToChannel: sendDirectInput,
  });
}

/** Kanal ma'lum — oddiy yo'l (birinchidan keyingi xabarlar ham shu). */
export async function sendDirectInput(channelId: number, input: FirstMessageInput): Promise<StaffMessage> {
  const sent = input.file
    ? await sendStaffFile({
        channelId,
        file: input.file,
        fileName: input.fileName || "fayl",
        clientId: input.clientId,
        text: input.text || null,
        duration: input.duration,
        orderId: input.orderId,
      })
    : await sendStaffMessage({ channelId, text: input.text, clientId: input.clientId, orderId: input.orderId });
  const message = { ...sent, isMine: true };
  return message.channelId > 0 ? message : { ...message, channelId };
}

/**
 * Chat imkoniyatlari (`features`, 235-F §4.4) — lichkalar ro'yxatining yuqori
 * darajasida (185 §3.2: bosh kuryerga `kind=direct` ochiq). Bitta kanal
 * so'raladi: `features` kanallar soniga bog'liq emas.
 */
export async function fetchChatFeatures(signal?: AbortSignal): Promise<ChatFeature[]> {
  const raw = await api.get<unknown>(ENDPOINTS.staffChannels, {
    searchParams: { kind: "direct", limit: 1 },
    signal,
    fallbackError: "Chatni yuklab bo'lmadi",
  });
  return [...parseChatFeatures(asRecord(raw).features)];
}

export async function fetchStaffChannel(channelId: number, signal?: AbortSignal): Promise<StaffChannel> {
  const raw = await api.get<unknown>(ENDPOINTS.staffChannel(channelId), {
    signal,
    fallbackError: "Chatni yuklab bo'lmadi",
  });
  return mapStaffChannel(raw);
}

/** Kuryerlar guruhi (hujjat 228) — bitta, server beradi; id saqlab qo'yilmaydi. */
export async function fetchTeamChannel(signal?: AbortSignal): Promise<StaffChannel> {
  const raw = await api.get<unknown>(ENDPOINTS.staffTeamChannel, {
    signal,
    fallbackError: "Kuryerlar chatini yuklab bo'lmadi",
  });
  return { ...mapStaffChannel(raw), kind: "team" };
}

/** Guruh a'zolari: bosh kuryer va kuryerlar. Tartib serverda. */
export async function fetchTeamMembers(signal?: AbortSignal): Promise<TeamMember[]> {
  const raw = await api.get<unknown>(ENDPOINTS.staffTeamMembers, {
    signal,
    fallbackError: "A'zolarni yuklab bo'lmadi",
  });
  return mapTeamMembers(raw);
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

/** Tahrir — matn yoki fayl ostidagi izoh; muddatni server hal qiladi (eski serverda `edit_window_closed`, 235 §4 dan keyin muddatsiz). */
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

/**
 * Menyudagi son: ovozi o'chirilmagan lichkalar (`unread`, §3.11) va kuryerlar
 * guruhi (`team_unread`, 228 — server ularni alohida beradi).
 */
export async function fetchStaffUnread(signal?: AbortSignal): Promise<number> {
  const raw = asRecord(
    await api.get<unknown>(ENDPOINTS.staffUnreadCount, { signal, fallbackError: "O'qilmaganlar soni yuklanmadi" }),
  );
  return Math.max(0, asInt(raw.unread)) + Math.max(0, asInt(raw.team_unread));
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
