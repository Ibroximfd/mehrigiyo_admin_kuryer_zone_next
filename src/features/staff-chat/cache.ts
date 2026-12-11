import type { InfiniteData, QueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/lib/query-keys";

import type { ChatPeer } from "./chief-chat";
import { matchesPendingStaffMessage, withServerVoiceData } from "./types";
import type { StaffChannel, StaffMessage, StaffMessagesPage } from "./types";

/**
 * Lenta keshi — `useInfiniteQuery` sahifalari (`pages[0]` — eng yangisi).
 * Soket hodisasi va POST javobi shu yerda uchrashadi: bitta xabar ikki marta
 * chiqmaydi. Yuborilayotgan nusxalar keshda emas — xonaning o'z holatida
 * (`use-chat-room.ts`). Sof yordamchilar — tarmoq yo'q.
 */
export type MessagesData = InfiniteData<StaffMessagesPage, number | null>;

/** Lenta tartibi: vaqt, teng bo'lsa id (mahalliy nusxa oxirida). */
function compareMessages(a: StaffMessage, b: StaffMessage): number {
  const byTime = a.createdAt.localeCompare(b.createdAt);
  if (byTime !== 0) return byTime;
  if (a.id <= 0 !== b.id <= 0) return a.id <= 0 ? 1 : -1;
  return a.id - b.id;
}

/** Sahifalar → bitta lenta: takrorsiz, eskidan yangiga. */
export function flattenMessages(data: MessagesData | undefined): StaffMessage[] {
  if (!data) return [];
  const byId = new Map<number, StaffMessage>();
  for (const page of data.pages) {
    for (const message of page.messages) byId.set(message.id, message);
  }
  return [...byId.values()].sort(compareMessages);
}

function mapPages(data: MessagesData, map: (messages: StaffMessage[]) => StaffMessage[]): MessagesData {
  return { ...data, pages: data.pages.map((page) => ({ ...page, messages: map(page.messages) })) };
}

function withVoiceDataOf(message: StaffMessage, known: StaffMessage): StaffMessage {
  const file = withServerVoiceData(message.file, known.file);
  return file === message.file ? message : { ...message, file };
}

function hasMessage(data: MessagesData, id: number): boolean {
  return data.pages.some((page) => page.messages.some((message) => message.id === id));
}

/** Eng yangi sahifaga qo'shadi (sahifa bo'lmasa — yaratadi). */
function appendNewest(data: MessagesData, message: StaffMessage): MessagesData {
  if (data.pages.length === 0) {
    return { pages: [{ messages: [message], hasMore: false, oldestId: null }], pageParams: [null] };
  }
  return {
    ...data,
    pages: data.pages.map((page, index) => (index === 0 ? { ...page, messages: [...page.messages, message] } : page)),
  };
}

/**
 * Serverdan kelgan xabar (soket yoki POST javobi): bor bo'lsa almashtiriladi;
 * o'zimizning mahalliy nusxamiz bo'lsa (`client_id`) — o'sha o'rniga; aks holda qo'shiladi.
 */
export function upsertServerMessage(data: MessagesData, message: StaffMessage): MessagesData {
  if (hasMessage(data, message.id)) {
    // Ovoz to'lqini keyin to'ldiriladi (205 A3): kech kelgan bo'sh nusxa to'liqini yo'qotmaydi.
    return mapPages(data, (messages) =>
      messages.map((item) => (item.id === message.id ? withVoiceDataOf(message, item) : item)),
    );
  }
  let replaced = false;
  const next = mapPages(data, (messages) =>
    messages.map((item) => {
      if (replaced || !matchesPendingStaffMessage(item, message)) return item;
      replaced = true;
      return message;
    }),
  );
  return replaced ? next : appendNewest(data, message);
}

/** Lentadagi xabar (bor bo'lsa) — sahifalar bo'ylab id bo'yicha. */
export function findMessageIn(data: MessagesData | undefined, id: number): StaffMessage | null {
  for (const page of data?.pages ?? []) {
    const found = page.messages.find((message) => message.id === id);
    if (found) return found;
  }
  return null;
}

export function patchMessage(
  data: MessagesData,
  id: number,
  patch: (message: StaffMessage) => StaffMessage,
): MessagesData {
  return mapPages(data, (messages) => messages.map((item) => (item.id === id ? patch(item) : item)));
}

/** O'chirildi (soket yoki o'zim): matn va fayl yo'qoladi, joyi qoladi. */
export function markDeletedIn(data: MessagesData, id: number): MessagesData {
  return patchMessage(data, id, (message) => ({ ...message, isDeleted: true, text: "", file: null, order: null }));
}

/** Suhbatdosh o'qidi: kursorgacha o'z xabarlarim ✓✓. */
export function markReadUpTo(data: MessagesData, lastReadId: number): MessagesData {
  return mapPages(data, (messages) =>
    messages.map((item) => (item.isMine && item.id > 0 && item.id <= lastReadId && !item.isRead ? { ...item, isRead: true } : item)),
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// QueryClient o'ramlari
// ─────────────────────────────────────────────────────────────────────────────

export function updateMessages(
  queryClient: QueryClient,
  channelId: number,
  update: (data: MessagesData) => MessagesData,
): boolean {
  const key = queryKeys.staffChatMessages(channelId);
  const current = queryClient.getQueryData<MessagesData>(key);
  if (!current) return false;
  queryClient.setQueryData<MessagesData>(key, update(current));
  return true;
}

/** Keshdagi xabar — kanal hali ochilmagan yoki xabar yuklanmagan bo'lsa `null`. */
export function findMessage(queryClient: QueryClient, channelId: number, messageId: number): StaffMessage | null {
  return findMessageIn(queryClient.getQueryData<MessagesData>(queryKeys.staffChatMessages(channelId)), messageId);
}

/** Suhbatdosh yoki guruh qatoridagi sonni nolga tushiradi (o'qildi) — ro'yxat so'rovsiz yangilanadi. */
export function clearChannelUnread(queryClient: QueryClient, channelId: number): void {
  queryClient.setQueryData<ChatPeer[]>(queryKeys.staffChatPeers, (peers) =>
    peers?.map((peer) =>
      peer.channel?.id === channelId && peer.channel.unread > 0 ? { ...peer, channel: { ...peer.channel, unread: 0 } } : peer,
    ),
  );
  queryClient.setQueryData<StaffChannel>(queryKeys.staffChatTeam, (team) =>
    team?.id === channelId && team.unread > 0 ? { ...team, unread: 0 } : team,
  );
}
