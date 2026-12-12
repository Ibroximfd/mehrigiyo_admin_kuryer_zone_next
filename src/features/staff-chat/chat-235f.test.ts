import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";

import { demoRequest } from "@/lib/demo/mock/router";
import { queryKeys } from "@/lib/query-keys";

import type { MessagesData } from "./cache";
import { eventPreview, mapServerPreview, peerPreviewAfter, teamPreviewAfter } from "./channel-preview";
import { hasChatFeature, parseChatFeatures } from "./chat-features";
import { mapChatPeers } from "./chief-chat";
import type { ChatPeer } from "./chief-chat";
import { setOpenChannelId } from "./live";
import { messageMenu } from "./message-menu";
import { applyChatEvent } from "./realtime";
import { canDeleteStaffMessage, canEditStaffMessage, mapStaffChannel, mapStaffMessage } from "./types";
import type { StaffChannel, StaffMessage } from "./types";

/** Javob 235-F: §4 (muddatsiz tahrir, `last_message`), §15 (o'qildi muallifga), §16.3 (deploy). */

const DIRECT_ID = 614;
const TEAM_ID = 12;
const AT = "2026-12-12T09:30:15.120000+05:00";
const NOW = Date.parse("2026-12-12T12:00:00+05:00");
const context = { username: null };

function message(overrides: Record<string, unknown> = {}): StaffMessage {
  return mapStaffMessage({
    id: 50,
    channel_id: DIRECT_ID,
    kind: "text",
    text: "Test",
    created_at: AT,
    is_mine: true,
    sender: { id: 3, full_name: "Bosh kuryer", kind: "chief" },
    ...overrides,
  });
}

function clientWith(peerLast: Record<string, unknown> | null, teamLast: Record<string, unknown> | null = null) {
  const queryClient = new QueryClient();
  queryClient.setQueryData<ChatPeer[]>(
    queryKeys.staffChatPeers,
    mapChatPeers([{ peer_id: 14, peer_kind: "staff", full_name: "Logist Aliyev", channel: { id: DIRECT_ID, last_message: peerLast } }]),
  );
  queryClient.setQueryData<StaffChannel>(
    queryKeys.staffChatTeam,
    mapStaffChannel({ id: TEAM_ID, kind: "team", title: "Kuryerlar", last_message: teamLast }),
  );
  return queryClient;
}

function withHistory(queryClient: QueryClient, channelId: number, messages: StaffMessage[]) {
  queryClient.setQueryData<MessagesData>(queryKeys.staffChatMessages(channelId), {
    pages: [{ messages, hasMore: false, oldestId: null }],
    pageParams: [null],
  });
}

const peerLast = (queryClient: QueryClient) =>
  queryClient.getQueryData<ChatPeer[]>(queryKeys.staffChatPeers)?.[0]?.channel?.lastMessage;
const teamLast = (queryClient: QueryClient) => queryClient.getQueryData<StaffChannel>(queryKeys.staffChatTeam)?.lastMessage;
const history = (queryClient: QueryClient, channelId: number) =>
  queryClient.getQueryData<MessagesData>(queryKeys.staffChatMessages(channelId))?.pages[0]?.messages ?? [];

afterEach(() => {
  setOpenChannelId(null);
});

describe("235-F §4.4 — `features`", () => {
  it("`edit_anytime` o'qiladi; notanish kalit va eski server — yo'q", () => {
    expect(hasChatFeature(parseChatFeatures(["chief_chat", "edit_anytime", "read_to_author"]), "edit_anytime")).toBe(true);
    expect(hasChatFeature(parseChatFeatures(["chief_chat", "peers"]), "edit_anytime")).toBe(false);
    expect(hasChatFeature(parseChatFeatures(undefined), "edit_anytime")).toBe(false);
  });

  it("demo eski server kabi: `GET channels/` da `edit_anytime` yo'q", async () => {
    const response = await demoRequest({ method: "get", path: "/staff-chat/channels/", searchParams: { kind: "direct", limit: 1 } });
    expect(response.status).toBe(200);
    const features = parseChatFeatures((response.data as { features?: unknown }).features);
    expect(hasChatFeature(features, "edit_anytime")).toBe(false);
  });
});

describe("235-F §4.1 va §16.3 — o'z xabari muddatsiz", () => {
  const old = message({ created_at: "2026-11-01T08:00:00+05:00" });

  it("`edit_anytime`: o'z xabari (media ham) — har doim; soketdagi `can_edit: false` yashirmaydi", () => {
    const rules = { editAnytime: true, now: NOW };
    expect(canEditStaffMessage(old, rules)).toBe(true);
    expect(canEditStaffMessage({ ...old, kind: "image" }, rules)).toBe(true);
    expect(canEditStaffMessage({ ...old, canEdit: false, canDelete: false }, rules)).toBe(true);
    expect(canDeleteStaffMessage({ ...old, canEdit: false, canDelete: false }, rules)).toBe(true);
  });

  it("`edit_anytime` ham begona, o'chirilgan, tizim va yuborilayotgan xabarni ochmaydi", () => {
    const rules = { editAnytime: true, now: NOW };
    expect(canEditStaffMessage({ ...old, isMine: false }, rules)).toBe(false);
    expect(canDeleteStaffMessage({ ...old, isMine: false, canDelete: false }, rules)).toBe(false);
    expect(canEditStaffMessage({ ...old, isDeleted: true }, rules)).toBe(false);
    expect(canEditStaffMessage({ ...old, kind: "system" }, rules)).toBe(false);
    expect(canEditStaffMessage({ ...old, id: -1, pending: true }, rules)).toBe(false);
  });

  it("kalit yo'q (bugungi prod): server muddati yoki 15 daqiqa — avvalgidek", () => {
    expect(canEditStaffMessage(old, { now: NOW })).toBe(false);
    expect(canEditStaffMessage({ ...old, createdAt: "2026-12-12T11:50:00+05:00" }, { now: NOW })).toBe(true);
    expect(canEditStaffMessage({ ...old, canEdit: true, editableUntil: "2026-12-12T11:00:00+05:00" }, { now: NOW })).toBe(false);
  });

  it("menyu: `editAnytime` bo'lsa eski xabarda ham «Tahrirlash» va «O'chirish»", () => {
    const stale = { ...old, canEdit: false, canDelete: false };
    expect(messageMenu(stale, { reactions: true, forward: true, editAnytime: true, now: NOW })).toMatchObject({ edit: true, delete: true });
    expect(messageMenu(stale, { reactions: true, forward: true, now: NOW })).toMatchObject({ edit: false, delete: false });
  });

  it("WS tahrirda bizdagi (REST) huquq qoladi — `can_edit: false` kelsa ham", () => {
    const queryClient = clientWith(null);
    withHistory(queryClient, DIRECT_ID, [message({ can_edit: true, can_delete: true, editable_until: null })]);

    applyChatEvent(
      queryClient,
      {
        type: "staff_message_updated",
        channel_id: DIRECT_ID,
        message: { id: 50, channel_id: DIRECT_ID, text: "Tuzatildi", created_at: AT, is_mine: true, can_edit: false, can_delete: false },
      },
      context,
    );

    expect(history(queryClient, DIRECT_ID)[0]).toMatchObject({ text: "Tuzatildi", canEdit: true, canDelete: true, editableUntil: null });
  });
});

describe("235-F §4.3 — hodisadagi `last_message`", () => {
  it("yangi shakl: `message_id`; xabar qolmasa (`message_id: null`, bo'sh matn) — o'chirilgan qator", () => {
    expect(mapServerPreview({ text: "Tuzatildi", kind: "text", by: "Ali", at: AT, message_id: 9051 })).toMatchObject({
      id: 9051,
      text: "Tuzatildi",
      deleted: false,
    });
    expect(mapServerPreview({ text: "", kind: "text", by: null, at: AT, message_id: null })).toMatchObject({ id: null, deleted: true });
    // Eski shakldagi matnsiz media — o'chirilgan emas.
    expect(mapServerPreview({ text: "", kind: "image", created_at: AT })).toMatchObject({ deleted: false });
  });

  it("vaqt o'zgarmaydi: hodisada `at` bo'lmasa — bizdagisi; `null` — bo'sh qator, vaqt joyida", () => {
    const peer = { id: 50, text: "Test", kind: "text", createdAt: AT, isMine: true, isRead: false, deleted: false };
    expect(peerPreviewAfter(peer, message(), mapServerPreview({ text: "Yangi", message_id: 50 }))).toMatchObject({
      text: "Yangi",
      createdAt: AT,
      isMine: true,
    });
    expect(peerPreviewAfter(peer, message(), null)).toMatchObject({ id: null, text: "", deleted: true, createdAt: AT });
    expect(peerPreviewAfter(null, message(), null)).toBeNull();

    const team = { id: 70, text: "Yo'ldaman", by: "Ali", at: AT, deleted: false };
    expect(teamPreviewAfter(team, message(), eventPreview({ last_message: { text: "", message_id: null } }))).toMatchObject({
      text: "",
      deleted: true,
      at: AT,
    });
  });

  it("oxirgi xabar o'chirildi — oldingi xabar qatorga chiqadi, kanal tartibi vaqti saqlanadi", () => {
    const queryClient = clientWith({ id: 51, text: "Ikkinchi", kind: "text", created_at: AT, is_mine: true });

    applyChatEvent(
      queryClient,
      {
        type: "staff_message_deleted",
        channel_id: DIRECT_ID,
        message_id: 51,
        last_message: { text: "Birinchi", kind: "text", by: "Logist Aliyev", at: AT, message_id: 49 },
      },
      context,
    );

    expect(peerLast(queryClient)).toMatchObject({ id: 49, text: "Birinchi", createdAt: AT, deleted: false });
  });

  it("ochilmagan chat: qator yangilanadi, tarix keshi yaratilmaydi", () => {
    const queryClient = clientWith(null, { id: 70, text: "Yo'ldaman", by: "Ali", at: AT });

    applyChatEvent(
      queryClient,
      {
        type: "staff_message_updated",
        channel_id: TEAM_ID,
        message: { id: 70, channel_id: TEAM_ID, text: "Yo'ldaman, 5 daqiqa", created_at: AT },
        last_message: { text: "Yo'ldaman, 5 daqiqa", kind: "text", by: "Ali", at: AT, message_id: 70 },
      },
      context,
    );

    expect(teamLast(queryClient)).toMatchObject({ id: 70, text: "Yo'ldaman, 5 daqiqa", at: AT });
    expect(queryClient.getQueryData(queryKeys.staffChatMessages(TEAM_ID))).toBeUndefined();
  });
});

describe("235-F §15.1 — `staff_read` chat ochiq bo'lmasa ham", () => {
  it("keshdagi o'z xabarlarimga `last_read_message_id` gacha ✓✓", () => {
    const queryClient = clientWith(null);
    withHistory(queryClient, DIRECT_ID, [message({ id: 48 }), message({ id: 50 }), message({ id: 52 })]);

    applyChatEvent(
      queryClient,
      {
        type: "staff_read",
        channel_id: DIRECT_ID,
        user_id: 31,
        full_name: "Aziz Karimov",
        last_read_message_id: 50,
        by: { id: 31, kind: "staff", full_name: "Aziz Karimov" },
      },
      context,
    );

    expect(history(queryClient, DIRECT_ID).map((item) => item.isRead)).toEqual([true, true, false]);
  });
});
