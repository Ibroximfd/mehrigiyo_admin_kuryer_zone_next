import type { QueryClient } from "@tanstack/react-query";

import { asOptionalInt, asOptionalString, asRecord, asString, isRecord } from "@/lib/parse";
import { queryKeys } from "@/lib/query-keys";
import type { SocketEvent } from "@/lib/reconnecting-socket";

import {
  clearChannelUnread,
  findMessage,
  markDeletedIn,
  markReadUpTo,
  patchMessage,
  updateMessages,
  upsertServerMessage,
} from "./cache";
import { eventPreview, withPeerPreview, withTeamPreview } from "./channel-preview";
import type { PreviewTarget, ServerPreview } from "./channel-preview";
import { applyPresenceEvent, readPresenceEvent } from "./chief-chat";
import type { ChatPeer } from "./chief-chat";
import { getOpenChannelId } from "./live";
import { mapReactions } from "./reactions";
import { currentChatSelf } from "./self";
import { mapStaffMessage, withServerVoiceData } from "./types";
import type { StaffChannel, StaffMessage } from "./types";

/**
 * Chat hodisalari (`/ws/operator/`, 185 §3.4) → TanStack kesh. Bosh kuryerga
 * faqat `staff_*` va `channel_updated` keladi; qolgani bu yerda e'tiborsiz.
 *
 * Sonlar o'zimizda qo'shilmaydi — ro'yxat (`peers/`) va menyudagi son serverdan
 * qayta so'raladi (bir xabarga `staff_message` va `staff_badge` ikkalasi kelishi
 * mumkin, mahalliy qo'shish ikki marta sanardi). Lenta esa darhol yangilanadi.
 */

/** Hodisalar to'lqini — oxirgisidan keyin bitta qayta so'rov. */
const REFRESH_MS = 400;

const timers = new Map<string, ReturnType<typeof setTimeout>>();

function scheduleRefresh(queryClient: QueryClient, queryKey: readonly unknown[]): void {
  const id = JSON.stringify(queryKey);
  const current = timers.get(id);
  if (current) clearTimeout(current);
  timers.set(
    id,
    setTimeout(() => {
      timers.delete(id);
      void queryClient.invalidateQueries({ queryKey });
    }, REFRESH_MS),
  );
}

/** Suhbatdoshlar va kuryerlar guruhi qatorlari — serverdan. */
function refreshChatRows(queryClient: QueryClient): void {
  scheduleRefresh(queryClient, queryKeys.staffChatPeers);
  // Guruh yo'q serverda (403/404) har xabarda bekorga so'ralmaydi.
  if (queryClient.getQueryData(queryKeys.staffChatTeam)) scheduleRefresh(queryClient, queryKeys.staffChatTeam);
}

/** Ro'yxat va menyudagi son — hammasi serverdan. */
export function refreshChatCounts(queryClient: QueryClient): void {
  refreshChatRows(queryClient);
  scheduleRefresh(queryClient, queryKeys.staffChatUnread);
}

/** `{type, channel_id, message}` yoki xabarning o'zi; kanal id si tashqarida bo'lishi mumkin. */
export function readEventMessage(event: SocketEvent): StaffMessage | null {
  const raw = isRecord(event.message) ? event.message : event;
  if (!isRecord(raw) || raw.id === undefined) return null;
  const message = mapStaffMessage(raw, currentChatSelf());
  if (message.id <= 0) return null;
  const outer = asOptionalInt(event.channel_id);
  const withChannel = message.channelId <= 0 && outer !== null ? { ...message, channelId: outer } : message;
  return withChannel.channelId > 0 ? withChannel : null;
}

/**
 * O'qigan kim: lichkada ikki kishi — bosh kuryer (men) va logist; kuryerlar
 * guruhida ham bosh kuryer bitta (har biriga o'z guruhi). `kind: chief` —
 * boshqa oynam; turi kelmagan eski hodisada login bilan solishtiriladi.
 */
export function isOwnRead(event: SocketEvent, username: string | null): boolean {
  const by = asRecord(event.by ?? event.user ?? event.reader);
  const kind = asString(by.kind).toLowerCase();
  if (kind === "chief") return true;
  if (kind) return false;
  const login = asOptionalString(by.username);
  return Boolean(login && username && login === username);
}

/**
 * Tahrir hodisasida ✓✓ belgisi bizdagi nusxadan qoladi (u kamaymaydi).
 * Reaksiyalar ham bizdagidan: hodisa hammaga bitta yuk bilan ketadi, undagi
 * `mine` qabul qiluvchi uchun hisoblanmagan — reaksiya faqat `staff_reaction`
 * bilan yangilanadi (logist sayti bilan bir xil). O'chirilgan xabarda — yo'q.
 * Huquqlar (`can_edit`/`can_delete`/`editable_until`) ham bizdagidan, bo'lsa:
 * tahrir ularni o'zgartirmaydi, deploy paytida esa soket eski nusxadan
 * `can_edit: false` olib kelishi mumkin — REST to'g'ri (235-F §16.3).
 */
function withKnownRead(data: { pages: { messages: StaffMessage[] }[] }, message: StaffMessage): StaffMessage {
  for (const page of data.pages) {
    const known = page.messages.find((item) => item.id === message.id);
    if (known) {
      return {
        ...message,
        ...(known.canEdit !== null ? { canEdit: known.canEdit, editableUntil: known.editableUntil } : {}),
        ...(known.canDelete !== null ? { canDelete: known.canDelete } : {}),
        isRead: known.isRead || message.isRead,
        reactions: message.isDeleted ? [] : known.reactions,
        // 205 A3: fayl hodisadan (server to'lqinni shu bilan beradi); bo'sh kelsa bizdagisi qoladi.
        file: withServerVoiceData(message.file, known.file),
      };
    }
  }
  return message;
}

/**
 * Ro'yxatdagi «oxirgi xabar» tahrir yoki o'chirishdan keyin (egasi,
 * 2026-12-11 §16d) — lichka qatori (`peers/`) va kuryerlar guruhi. Hodisada
 * tayyor `last_message` kelsa (235 §4) — o'sha; kelmasa — shu xabar ro'yxatdagi
 * oxirgisi bo'lsa matni almashtiriladi (vaqt va muallif o'zgarmaydi). O'zim
 * tahrirlaganda ham shu yo'l — xona chaqiradi. Tarmoqqa chiqilmaydi.
 */
export function syncChannelPreview(
  queryClient: QueryClient,
  channelId: number,
  message: PreviewTarget,
  fromServer?: ServerPreview | null,
): void {
  const peers = queryClient.getQueryData<ChatPeer[]>(queryKeys.staffChatPeers);
  if (peers) {
    const next = withPeerPreview(peers, channelId, message, fromServer);
    if (next !== peers) queryClient.setQueryData<ChatPeer[]>(queryKeys.staffChatPeers, next);
  }
  const team = queryClient.getQueryData<StaffChannel>(queryKeys.staffChatTeam);
  if (team) {
    const next = withTeamPreview(team, channelId, message, fromServer);
    if (next !== team) queryClient.setQueryData<StaffChannel>(queryKeys.staffChatTeam, next);
  }
}

/**
 * Yopiq kanalga `staff_badge` (§15): xabarning o'zi lentaga kelmadi (soket faqat
 * ochiq kanalga obuna). Keshdagi tarix eskirdi — ochilganda albatta qayta
 * so'ralsin, aks holda «o'qildi» eski id bilan ketadi va logistda ✓✓ chiqmaydi.
 * Hozir so'rov yuborilmaydi.
 */
export function markMessagesStale(queryClient: QueryClient, channelId: number): void {
  void queryClient.invalidateQueries({ queryKey: queryKeys.staffChatMessages(channelId), refetchType: "none" });
}

/**
 * `staff_presence` (205 A4) — logist onlayn bo'ldi yoki chiqdi. Faqat `peers/`
 * keshi yangilanadi (tarmoqqa chiqilmaydi); kesh hali yo'q — hech narsa.
 */
export function applyStaffPresence(queryClient: QueryClient, event: SocketEvent): boolean {
  const presence = readPresenceEvent(event);
  if (!presence) return false;
  queryClient.setQueryData<ChatPeer[]>(queryKeys.staffChatPeers, (peers) =>
    peers ? applyPresenceEvent(peers, presence) : peers,
  );
  return true;
}

export type ChatEventContext = {
  /** Sessiyadagi login — eski `staff_read` hodisasi uchun. */
  username: string | null;
};

/** `true` — hodisa chatniki va qabul qilindi. */
export function applyChatEvent(queryClient: QueryClient, event: SocketEvent, context: ChatEventContext): boolean {
  const type = asString(event.type);
  switch (type) {
    case "staff_message":
    case "direct_message": {
      const message = readEventMessage(event);
      if (!message) return false;
      updateMessages(queryClient, message.channelId, (data) => upsertServerMessage(data, message));
      refreshChatCounts(queryClient);
      return true;
    }
    case "staff_message_updated": {
      const message = readEventMessage(event);
      if (!message) return false;
      updateMessages(queryClient, message.channelId, (data) =>
        patchMessage(data, message.id, () => withKnownRead(data, message)),
      );
      // Ro'yxatdagi «oxirgi xabar» ham darhol yangi matnda (§16d).
      const fromServer = eventPreview(event);
      syncChannelPreview(queryClient, message.channelId, message, fromServer);
      // Hodisada tayyor `last_message` bo'lsa (235 §4) — qatorlarni qayta so'rash shart emas.
      if (fromServer === undefined) refreshChatRows(queryClient);
      return true;
    }
    case "staff_message_deleted": {
      const channelId = asOptionalInt(event.channel_id);
      const messageId = asOptionalInt(event.message_id ?? event.id ?? asRecord(event.message).id);
      if (channelId === null || messageId === null) return false;
      // Hodisada faqat id — ro'yxat qatorini topish uchun bizdagi nusxa (vaqti, muallifi) kerak.
      const known = findMessage(queryClient, channelId, messageId);
      updateMessages(queryClient, channelId, (data) => markDeletedIn(data, messageId));
      syncChannelPreview(
        queryClient,
        channelId,
        { id: messageId, text: "", isDeleted: true, createdAt: known?.createdAt ?? null, sender: known?.sender ?? null },
        eventPreview(event),
      );
      // O'qilmaganlar soni ham o'zgarishi mumkin — sonlar serverdan.
      refreshChatCounts(queryClient);
      return true;
    }
    case "staff_read":
    case "staff_channel_read": {
      const channelId = asOptionalInt(event.channel_id);
      const lastRead = asOptionalInt(event.last_message_id ?? event.last_read_message_id ?? event.message_id);
      if (channelId === null) return false;
      if (isOwnRead(event, context.username)) {
        clearChannelUnread(queryClient, channelId);
        refreshChatCounts(queryClient);
        return true;
      }
      if (lastRead !== null) updateMessages(queryClient, channelId, (data) => markReadUpTo(data, lastRead));
      scheduleRefresh(queryClient, queryKeys.staffChatPeers);
      return true;
    }
    case "staff_badge": {
      const channelId = asOptionalInt(event.channel_id);
      if (channelId !== null && channelId !== getOpenChannelId()) markMessagesStale(queryClient, channelId);
      refreshChatCounts(queryClient);
      return true;
    }
    case "staff_channel_unread":
    case "staff_channel_me":
      refreshChatCounts(queryClient);
      return true;
    case "channel_updated":
    case "staff_profile_updated": {
      const channelId = asOptionalInt(event.channel_id ?? event.id);
      if (type === "channel_updated" && channelId !== null) {
        scheduleRefresh(queryClient, queryKeys.staffChatChannel(channelId));
      } else if (type === "staff_profile_updated") {
        scheduleRefresh(queryClient, ["staff-chat", "channel"]);
      }
      refreshChatRows(queryClient);
      return true;
    }
    case "staff_reaction": {
      // `{channel_id, message_id, reactions}` — ro'yxat TO'LIQ almashadi (157 §5).
      const channelId = asOptionalInt(event.channel_id);
      const messageId = asOptionalInt(event.message_id);
      if (channelId === null || messageId === null) return false;
      const reactions = mapReactions(event.reactions);
      updateMessages(queryClient, channelId, (data) =>
        patchMessage(data, messageId, (message) => ({ ...message, reactions })),
      );
      return true;
    }
    case "staff_presence":
      return applyStaffPresence(queryClient, event);
    // «Yozmoqda», obuna javoblari — bosh kuryer UI sida yo'q.
    case "staff_typing":
    case "staff_subscribed":
    case "staff_subscribe_denied":
    case "staff_unsubscribed":
    case "pong":
      return true;
    default:
      return false;
  }
}
