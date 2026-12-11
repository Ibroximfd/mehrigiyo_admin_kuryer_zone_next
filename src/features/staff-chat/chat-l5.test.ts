import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { reactionEmojiSrc } from "@/components/kit/reaction-emoji";
import { messageMenuEntries, NO_CHAT_MENU } from "@/lib/chat-message-menu";
import { REACTIONS } from "@/lib/chat-reactions";
import { queryKeys } from "@/lib/query-keys";

import type { MessagesData } from "./cache";
import { eventPreview, isPreviewOf, peerPreviewAfter, teamPreviewAfter } from "./channel-preview";
import { mapChatPeers } from "./chief-chat";
import type { ChatPeer } from "./chief-chat";
import { setOpenChannelId } from "./live";
import { messageMenu } from "./message-menu";
import { createReadMarker, READ_RETRY_DELAY_MS, READ_RETRY_LIMIT } from "./read-marker";
import { applyChatEvent, syncChannelPreview } from "./realtime";
import { mapStaffChannel, mapStaffMessage } from "./types";
import type { StaffChannel, StaffMessage } from "./types";

/** Navbat 2026-12-11 §15 va §16 — logist/CRM chatidagi tuzatishlar bosh kuryer saytida (L5). */

const DIRECT_ID = 614;
const TEAM_ID = 12;
const AT = "2026-12-12T09:30:15.120000+05:00";
const context = { username: null };

function peersWith(lastMessage: Record<string, unknown> | null): ChatPeer[] {
  return mapChatPeers([
    { peer_id: 14, peer_kind: "staff", full_name: "Logist Aliyev", channel: { id: DIRECT_ID, last_message: lastMessage } },
    { peer_id: 15, peer_kind: "staff", full_name: "Boshqa logist", channel: { id: 615, last_message: { text: "Tegilmaydi", created_at: AT } } },
  ]);
}

function teamWith(lastMessage: Record<string, unknown> | null): StaffChannel {
  return mapStaffChannel({ id: TEAM_ID, kind: "team", title: "Kuryerlar", last_message: lastMessage });
}

function clientWith(peerLast: Record<string, unknown> | null, teamLast: Record<string, unknown> | null = null) {
  const queryClient = new QueryClient();
  queryClient.setQueryData(queryKeys.staffChatPeers, peersWith(peerLast));
  queryClient.setQueryData(queryKeys.staffChatTeam, teamWith(teamLast));
  return queryClient;
}

const peerLast = (queryClient: QueryClient) =>
  queryClient.getQueryData<ChatPeer[]>(queryKeys.staffChatPeers)?.[0]?.channel?.lastMessage;
const otherPeerLast = (queryClient: QueryClient) =>
  queryClient.getQueryData<ChatPeer[]>(queryKeys.staffChatPeers)?.[1]?.channel?.lastMessage;
const teamLast = (queryClient: QueryClient) => queryClient.getQueryData<StaffChannel>(queryKeys.staffChatTeam)?.lastMessage;

function message(overrides: Record<string, unknown> = {}): StaffMessage {
  return mapStaffMessage({
    id: 50,
    channel_id: DIRECT_ID,
    kind: "text",
    text: "Test test",
    created_at: AT,
    is_mine: true,
    sender: { id: 3, full_name: "Bosh kuryer", kind: "chief" },
    ...overrides,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  setOpenChannelId(null);
});

describe("§16a — «…» va o'ng tugma menyusi bitta ro'yxatdan", () => {
  it("o'z matnli xabarim: reaksiya, javob, nusxa, yo'naltirish, tahrir, o'chirish — logistdagi tartibda", () => {
    const menu = messageMenu(message({ can_edit: true, can_delete: true }), { reactions: true, forward: true });
    expect(menu).toEqual({ ...NO_CHAT_MENU, reactions: true, reply: true, copy: true, forward: true, edit: true, delete: true });
    expect(messageMenuEntries(menu, true).map((entry) => entry.action)).toEqual([
      "reply",
      "copy",
      "forward",
      "edit",
      "delete",
    ]);
  });

  it("guruhda yo'naltirish yo'q; begona xabar — tahrirsiz; matnsiz — nusxasiz", () => {
    const theirs = message({ is_mine: false, can_edit: false, can_delete: false, text: "" , kind: "image", file: { url: "https://x.uz/a.jpg" } });
    expect(messageMenu(theirs, { reactions: true, forward: false })).toEqual({
      ...NO_CHAT_MENU,
      reactions: true,
      reply: true,
    });
  });

  it("tizim, o'chirilgan va yuborilayotgan xabarda menyu yo'q (avvalgidek)", () => {
    const ctx = { reactions: true, forward: true };
    expect(messageMenu(message({ kind: "system" }), ctx)).toEqual(NO_CHAT_MENU);
    expect(messageMenu(message({ is_deleted: true }), ctx)).toEqual(NO_CHAT_MENU);
    expect(messageMenu({ ...message(), id: -1, pending: true }, ctx)).toEqual(NO_CHAT_MENU);
  });
});

describe("§16c — rangli reaksiyalar o'z SVG rasmlarimizdan", () => {
  it("har reaksiya turining rasmi `public/emoji` da bor", () => {
    for (const kind of REACTIONS) {
      const src = reactionEmojiSrc(kind);
      expect(src).toBe(`/emoji/${kind}.svg`);
      expect(existsSync(fileURLToPath(new URL(`../../../public${src}`, import.meta.url)))).toBe(true);
    }
  });
});

describe("§16d — ro'yxatdagi oxirgi xabar tahrir va o'chirishdan keyin", () => {
  it("hodisadagi `last_message`: kalit yo'q — `undefined`, `null` — kanal bo'sh", () => {
    expect(eventPreview({})).toBeUndefined();
    expect(eventPreview({ last_message: null })).toBeNull();
    expect(eventPreview({ last_message: { id: 9, text: "Yangi", created_at: AT } })).toMatchObject({ id: 9, text: "Yangi", at: AT });
  });

  it("oxirgi xabarni tanish: id bo'yicha, id yo'q bo'lsa — vaqt (soniya) va muallif", () => {
    const sender = { fullName: "Ali Valiyev" };
    expect(isPreviewOf({ id: 5, at: null }, { id: 5, createdAt: null })).toBe(true);
    expect(isPreviewOf({ id: 5, at: null }, { id: 6, createdAt: AT })).toBe(false);
    const byTime = { by: "Ali Valiyev", at: "2026-12-12T09:30:15+05:00" };
    expect(isPreviewOf(byTime, { id: 6, createdAt: AT, sender })).toBe(true);
    expect(isPreviewOf(byTime, { id: 6, createdAt: "2026-12-12T09:31:00+05:00", sender })).toBe(false);
    expect(isPreviewOf(byTime, { id: 6, createdAt: AT, sender: { fullName: "Boshqa" } })).toBe(false);
    expect(isPreviewOf(null, { id: 6, createdAt: AT })).toBe(false);
  });

  it("lichka va guruh qatori: matn almashadi, vaqt va muallif qoladi; o'chirilsa — bo'sh va `deleted`", () => {
    const peer = peersWith({ text: "Test", kind: "text", created_at: AT, is_mine: true })[0]!.channel!.lastMessage!;
    expect(peerPreviewAfter(peer, message())).toMatchObject({ id: 50, text: "Test test", createdAt: AT, isMine: true });
    expect(peerPreviewAfter(peer, { ...message(), isDeleted: true })).toMatchObject({ text: "", deleted: true });

    const team = teamWith({ text: "Test", by: "Bosh kuryer", at: AT }).lastMessage;
    expect(teamPreviewAfter(team, message())).toMatchObject({ id: 50, text: "Test test", by: "Bosh kuryer", at: AT });
    // Boshqa xabar (boshqa vaqt) — qator tegilmaydi.
    expect(teamPreviewAfter(team, message({ created_at: "2026-12-12T09:00:00+05:00" }))).toBe(team);
  });

  it("WS tahrir: oxirgi xabar bo'lsa lichka qatori yangilanadi, eski xabar va boshqa kanal — tegilmaydi", () => {
    const queryClient = clientWith({ id: 50, text: "Test", kind: "text", created_at: AT, is_mine: true });

    applyChatEvent(
      queryClient,
      { type: "staff_message_updated", message: { id: 49, channel_id: DIRECT_ID, text: "eski tahrir", created_at: AT } },
      context,
    );
    expect(peerLast(queryClient)?.text).toBe("Test");

    applyChatEvent(
      queryClient,
      { type: "staff_message_updated", message: { id: 50, channel_id: DIRECT_ID, text: "Test test", created_at: AT } },
      context,
    );
    expect(peerLast(queryClient)).toMatchObject({ id: 50, text: "Test test", createdAt: AT, isMine: true });
    expect(otherPeerLast(queryClient)?.text).toBe("Tegilmaydi");
  });

  it("WS hodisada tayyor `last_message` (235 §4) — o'sha qo'yiladi, qatorlar qayta so'ralmaydi", () => {
    const queryClient = clientWith(null, { id: 70, text: "Yo'ldaman", by: "Ali", at: AT });
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    applyChatEvent(
      queryClient,
      {
        type: "staff_message_updated",
        message: { id: 70, channel_id: TEAM_ID, text: "Yo'ldaman, 5 daqiqa", created_at: AT },
        last_message: { id: 70, text: "Yo'ldaman, 5 daqiqa", by: "Ali", at: AT },
      },
      context,
    );
    vi.runAllTimers();

    expect(teamLast(queryClient)).toMatchObject({ id: 70, text: "Yo'ldaman, 5 daqiqa", by: "Ali" });
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("WS o'chirish (eski server, faqat id): bizdagi nusxa bo'yicha topiladi — «Xabar o'chirildi»", () => {
    const queryClient = clientWith({ text: "Test", kind: "text", created_at: AT, is_mine: false });
    const known = message({ is_mine: false });
    queryClient.setQueryData<MessagesData>(queryKeys.staffChatMessages(DIRECT_ID), {
      pages: [{ messages: [known], hasMore: false, oldestId: null }],
      pageParams: [null],
    });

    applyChatEvent(queryClient, { type: "staff_message_deleted", channel_id: DIRECT_ID, message_id: 50 }, context);
    expect(peerLast(queryClient)).toMatchObject({ id: 50, text: "", deleted: true, createdAt: AT });
  });

  it("o'zim tahrirladim (id siz guruh qatori): vaqt va muallif bo'yicha topiladi", () => {
    const queryClient = clientWith(null, { text: "Test", by: "Bosh kuryer", at: AT });
    syncChannelPreview(queryClient, TEAM_ID, message({ id: 77, channel_id: TEAM_ID }));
    expect(teamLast(queryClient)).toMatchObject({ id: 77, text: "Test test", by: "Bosh kuryer" });
  });

  it("server bergan o'chirilgan oxirgi xabar — matnsiz o'qiladi", () => {
    const [peer] = peersWith({ id: 5, text: "", kind: "text", created_at: AT, is_deleted: true });
    expect(peer?.channel?.lastMessage).toMatchObject({ id: 5, deleted: true });
    expect(teamWith({ id: 6, text: "", at: AT, deleted: true }).lastMessage).toMatchObject({ id: 6, deleted: true });
  });
});

describe("§15 — chat ochilganda darhol o'qiladi", () => {
  it("yopiq chatga `staff_badge` — tarix keshi eskirgan deb belgilanadi, so'rov ketmaydi; ochiq chatga — yo'q", () => {
    const queryClient = new QueryClient();
    const empty: MessagesData = { pages: [], pageParams: [] };
    queryClient.setQueryData<MessagesData>(queryKeys.staffChatMessages(DIRECT_ID), empty);
    queryClient.setQueryData<MessagesData>(queryKeys.staffChatMessages(615), empty);
    const refetch = vi.spyOn(queryClient, "refetchQueries");
    setOpenChannelId(615);

    applyChatEvent(queryClient, { type: "staff_badge", channel_id: DIRECT_ID }, context);
    applyChatEvent(queryClient, { type: "staff_badge", channel_id: 615 }, context);

    expect(queryClient.getQueryState(queryKeys.staffChatMessages(DIRECT_ID))?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(queryKeys.staffChatMessages(615))?.isInvalidated).toBe(false);
    expect(refetch).not.toHaveBeenCalled();
  });

  it("«o'qildi» so'rovi yiqilsa kechiktirib qayta yuboriladi", async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error("network")).mockResolvedValue(undefined);
    const marker = createReadMarker(send);

    expect(marker.mark(60)).toBe(true);
    expect(marker.mark(60)).toBe(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(READ_RETRY_DELAY_MS * 2);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenLastCalledWith(60);

    await vi.advanceTimersByTimeAsync(READ_RETRY_DELAY_MS * 40);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("yangiroq kursor ketgan bo'lsa eskisi qayta yuborilmaydi; urinishlar tugasa — keyingi xabarda yana", async () => {
    const failing = vi.fn().mockRejectedValue(new Error("network"));
    const marker = createReadMarker(failing);
    marker.mark(70);
    marker.mark(71);
    await vi.advanceTimersByTimeAsync(READ_RETRY_DELAY_MS * 2 ** (READ_RETRY_LIMIT + 2));

    // 70 yiqildi, lekin 71 allaqachon ketgan — 70 qaytarilmaydi.
    expect(failing.mock.calls.filter(([id]) => id === 70)).toHaveLength(1);
    expect(failing.mock.calls.filter(([id]) => id === 71)).toHaveLength(READ_RETRY_LIMIT + 1);

    // Urinishlar tugadi — kursor bo'shadi, o'sha xabar ham yana yuboriladi (tabga qaytganda).
    expect(marker.mark(71)).toBe(true);
  });
});
