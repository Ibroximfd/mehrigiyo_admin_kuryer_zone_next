import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { CHAT_ROUTES } from "@/lib/demo/mock/chat";
import { ApiError } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

import { flattenMessages, markDeletedIn, markReadUpTo, upsertServerMessage } from "./cache";
import type { MessagesData } from "./cache";
import { chiefPeerRows, filterPeerRows, lookupOutcome, mapChatLookup, mapChatPeers } from "./chief-chat";
import { groupByDay, lastServerMessageId, listTime, mergeTimeline } from "./display";
import { insertAtCaret, parseRecentEmojis, pushRecentEmoji } from "./emoji";
import {
  isFileTooLargeError,
  staffChatErrorMessage,
  staffFileProblem,
  TEXT_TOO_LONG_TEXT,
  writeBlockText,
} from "./error-hints";
import { applyChatEvent, isOwnRead, readEventMessage } from "./realtime";
import {
  canDeleteStaffMessage,
  canEditStaffMessage,
  createPendingStaffMessage,
  isBlockedStaffFile,
  isStaffTextTooLong,
  mapStaffChannel,
  mapStaffMessage,
  matchesPendingStaffMessage,
  newStaffClientId,
  STAFF_TEXT_LIMIT,
  staffKindForFile,
} from "./types";
import type { StaffMessage } from "./types";

const NOW = new Date("2026-12-05T12:00:00+05:00").getTime();

function raw(overrides: Record<string, unknown> = {}) {
  return {
    id: 10,
    channel_id: 7,
    kind: "text",
    text: "Salom",
    created_at: "2026-12-05T11:00:00+05:00",
    is_mine: false,
    sender: { kind: "staff", user_id: 501, full_name: "Dilnoza Karimova", role: "logist" },
    ...overrides,
  };
}

function data(messages: StaffMessage[]): MessagesData {
  return { pages: [{ messages, hasMore: false, oldestId: messages[0]?.id ?? null }], pageParams: [null] };
}

describe("185 §3.3 — suhbatdoshlar (peers/)", () => {
  const peers = mapChatPeers({
    peers: [
      {
        peer_kind: "staff",
        peer_id: 501,
        full_name: "Dilnoza Karimova",
        role_label: "Logist",
        filial: { id: 1, name: "Qo'qon" },
        channel: {
          id: 7,
          unread: 2,
          pinned: true,
          muted: false,
          can_write: true,
          last_message: { text: "Salom", kind: "text", created_at: "2026-12-05T11:00:00+05:00", is_mine: false, is_read: true },
        },
      },
      { peer_kind: "staff", peer_id: 502, full_name: "Jasur Rahimov", filial: { id: 2, name: "Toshkent 1" }, channel: null },
      { peer_kind: "staff", peer_id: 501, full_name: "Takror" },
    ],
  });

  it("takror suhbatdosh bitta qoladi, tartib serverniki", () => {
    expect(peers.map((peer) => peer.peerId)).toEqual([501, 502]);
    expect(peers[0]?.roleLabel).toBe("Logist");
    expect(peers[1]?.channel).toBeNull();
  });

  it("qatorlar: son va oxirgi xabar `peers/` dan, lichkasiz — kanal yo'q", () => {
    const rows = chiefPeerRows(peers, []);
    expect(rows[0]).toMatchObject({ channelId: 7, unread: 2, pinned: true, previewText: "Salom" });
    expect(rows[1]).toMatchObject({ channelId: null, unread: 0, previewText: "" });
    expect(filterPeerRows(rows, "toshkent").map((row) => row.peer.peerId)).toEqual([502]);
    expect(filterPeerRows(rows, "  ")).toHaveLength(2);
  });
});

describe("185 §3.1 — lichka va yozish yopiq", () => {
  it("`{channel}` o'rami, `unread_count`, `can_write`/`write_block`", () => {
    const channel = mapStaffChannel({
      success: true,
      channel: { id: 7, kind: "direct", direct_pair: "logist_chief", unread_count: 3, can_write: false, write_block: "peer_inactive" },
    });
    expect(channel).toMatchObject({ id: 7, unread: 3, canWrite: false, writeBlock: "peer_inactive", directPair: "logist_chief" });
    expect(writeBlockText(channel)).toBe("Bu foydalanuvchi faol emas");
  });

  it("eski server (maydonlar yo'q) — yozish ochiq", () => {
    const channel = mapStaffChannel({ id: 7, kind: "direct" });
    expect(channel.canWrite).toBe(true);
    expect(writeBlockText(channel)).toBeNull();
    expect(writeBlockText({ canWrite: false, writeBlock: "direct_not_allowed" })).toContain("faqat o'qish");
  });
});

describe("185 §3.5 — xabar shakli", () => {
  it("zakaz kartasi: `visible: true` — maydonlar bilan, `false` — faqat raqam", () => {
    const visible = mapStaffMessage(
      raw({ order: { id: "u1", order_number: "ORD-1-A7F3B9C1", status: "shipping", client_name: "Ali", payable_amount: 150000, visible: true } }),
    );
    expect(visible.order).toMatchObject({ id: "u1", status: "shipping", clientName: "Ali", payableAmount: 150000, visible: true });
    const hidden = mapStaffMessage(raw({ order: { id: "u2", order_number: "ORD-2", visible: false } }));
    expect(hidden.order?.visible).toBe(false);
  });

  it("o'chirilgan xabarda fayl yo'q; kichik nusxa, o'lcham, bo'sh to'lqin", () => {
    const deleted = mapStaffMessage(raw({ is_deleted: true, kind: "image", file: { url: "/media/a.jpg" } }));
    expect(deleted.file).toBeNull();
    const image = mapStaffMessage(
      raw({ kind: "image", file: { url: "/media/a.jpg", thumbnail_url: "/media/a_t.jpg", width: 800, height: 600, waveform: [] } }),
    );
    expect(image.file).toMatchObject({ width: 800, height: 600, waveform: [] });
    expect(image.file?.thumbnailUrl).toContain("a_t.jpg");
  });

  it("javob berilgan xabar o'chirilgan — belgisi o'qiladi", () => {
    const message = mapStaffMessage(raw({ reply_to: { id: 3, text: "", deleted: true } }));
    expect(message.replyTo?.isDeleted).toBe(true);
  });
});

describe("185 §3.6 — tahrir va o'chirish huquqi", () => {
  const mine = mapStaffMessage(
    raw({ is_mine: true, can_edit: true, can_delete: true, editable_until: "2026-12-07T11:00:00+05:00" }),
  );

  it("server `can_edit` + `editable_until` — muddat ichida", () => {
    expect(canEditStaffMessage(mine, { now: NOW })).toBe(true);
    expect(canEditStaffMessage(mine, { now: new Date("2026-12-08T00:00:00+05:00").getTime() })).toBe(false);
    expect(canEditStaffMessage({ ...mine, canEdit: false }, { now: NOW })).toBe(false);
  });

  it("begona xabar va mahalliy nusxa — yo'q; eski server (`can_edit` yo'q) — o'z matni 15 daqiqa", () => {
    expect(canEditStaffMessage({ ...mine, isMine: false }, { now: NOW })).toBe(false);
    expect(canEditStaffMessage({ ...mine, id: -1, pending: true }, { now: NOW })).toBe(false);
    const legacy = { ...mine, canEdit: null, editableUntil: null, createdAt: "2026-12-05T11:50:00+05:00" };
    expect(canEditStaffMessage(legacy, { now: NOW })).toBe(true);
    expect(canEditStaffMessage({ ...legacy, createdAt: "2026-11-01T11:00:00+05:00" }, { now: NOW })).toBe(false);
    // Media izohi eski serverda tahrirlanmaydi.
    expect(canEditStaffMessage({ ...legacy, kind: "image" }, { now: NOW })).toBe(false);
  });

  it("`can_edit: true`, `editable_until: null` — har doim", () => {
    const forever = { ...mine, canEdit: true, editableUntil: null, createdAt: "2026-01-01T00:00:00+05:00" };
    expect(canEditStaffMessage(forever, { now: NOW })).toBe(true);
  });

  it("o'chirish: server `can_delete`, bo'lmasa o'z xabari", () => {
    expect(canDeleteStaffMessage(mine)).toBe(true);
    expect(canDeleteStaffMessage({ ...mine, canDelete: false })).toBe(false);
    expect(canDeleteStaffMessage({ ...mine, canDelete: null, isMine: false })).toBe(false);
    expect(canDeleteStaffMessage({ ...mine, isDeleted: true })).toBe(false);
  });
});

describe("185 §3.7 — yuborish: client_id, chegaralar, fayl turlari", () => {
  it("client_id — UUID v4, har safar yangi", () => {
    const id = newStaffClientId();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(newStaffClientId()).not.toBe(id);
  });

  it("aks-sado o'z nusxasini `client_id` bo'yicha topadi", () => {
    const pending = createPendingStaffMessage({ channelId: 7, text: "Salom", file: null, duration: null, replyTo: null, order: null });
    expect(pending.id).toBeLessThan(0);
    expect(pending.outbox?.clientId).toBe(pending.clientId);
    const echo = mapStaffMessage(raw({ id: 99, is_mine: true, client_id: pending.clientId }));
    expect(matchesPendingStaffMessage(pending, echo)).toBe(true);
    expect(matchesPendingStaffMessage(pending, { ...echo, clientId: "boshqa" })).toBe(false);
  });

  it("matn chegarasi 4096", () => {
    expect(isStaffTextTooLong("a".repeat(STAFF_TEXT_LIMIT))).toBe(false);
    expect(isStaffTextTooLong("a".repeat(STAFF_TEXT_LIMIT + 1))).toBe(true);
    expect(TEXT_TOO_LONG_TEXT).toContain("4096");
  });

  it("taqiqlangan fayllar: dastur, sahifa, SVG", () => {
    expect(isBlockedStaffFile("setup.exe", "")).toBe(true);
    expect(isBlockedStaffFile("sahifa.HTML. ", "")).toBe(true);
    expect(isBlockedStaffFile("logo.png", "image/svg+xml")).toBe(true);
    expect(isBlockedStaffFile("hisobot.xlsx", "application/vnd.ms-excel")).toBe(false);
    expect(staffKindForFile(new File(["x"], "a.svg", { type: "image/svg+xml" }))).toBe("file");
  });

  it("hajm: rasm 10, video 50, ovoz 15, fayl 25 MB; bo'sh fayl", () => {
    const sized = (size: number, type: string, name = "a.bin") => {
      const file = new File(["x"], name, { type });
      Object.defineProperty(file, "size", { value: size });
      return file;
    };
    const MB = 1024 * 1024;
    expect(staffFileProblem(sized(10 * MB, "image/jpeg"))).toBeNull();
    expect(staffFileProblem(sized(10 * MB + 1, "image/jpeg"))).toContain("10 MB");
    expect(staffFileProblem(sized(50 * MB, "video/mp4"))).toBeNull();
    expect(staffFileProblem(sized(15 * MB + 1, "audio/ogg"))).toContain("15 MB");
    expect(staffFileProblem(sized(25 * MB + 1, "application/pdf"))).toContain("25 MB");
    expect(staffFileProblem(sized(0, "application/pdf"))).toContain("bo'sh");
    expect(staffFileProblem(sized(10, "", "virus.exe"))).toContain("taqiqlangan");
  });
});

describe("185 §6 — xato kodlari", () => {
  it("har qanday 413 (nginx, kodsiz) — hajm xatosi", () => {
    const nginx = new ApiError("x", 413, "<html>", undefined);
    expect(isFileTooLargeError(nginx)).toBe(true);
    expect(staffChatErrorMessage(nginx, "Fayl yuborishda xatolik")).toBe("Fayl hajmi chegaradan katta");
    const server = new ApiError("x", 413, { code: "file_too_large", limit_bytes: 10 * 1024 * 1024 }, "file_too_large");
    expect(staffChatErrorMessage(server, "x")).toBe("Fayl hajmi chegaradan katta — chegara 10 MB");
  });

  it("415 unsupported_file, 400 text_too_long, 403 forward_not_allowed", () => {
    expect(staffChatErrorMessage(new ApiError("x", 415, {}, "unsupported_file"), "x")).toContain("taqiqlangan");
    expect(staffChatErrorMessage(new ApiError("x", 400, {}, "text_too_long"), "x")).toBe(TEXT_TOO_LONG_TEXT);
    expect(staffChatErrorMessage(new ApiError("x", 403, {}, "forward_not_allowed"), "x")).toContain("shaxsiy");
    expect(staffChatErrorMessage(new ApiError("Server matni", 500), "Zaxira")).toBe("Server matni");
  });
});

describe("185 §3.9 — raqam/telefon qidiruvi", () => {
  const order = { id: "u1", order_number: "ORD-1", status: "shipping", client_name: "Ali", phone: "998901234567" };

  it("bitta — ochiladi; ko'p — ro'yxat; ko'rinmaydi; topilmadi", () => {
    expect(lookupOutcome(mapChatLookup({ count: 1, hidden_count: 0, orders: [order] })).kind).toBe("open");
    expect(lookupOutcome(mapChatLookup({ count: 25, hidden_count: 0, orders: [order, { ...order, id: "u2" }] }))).toMatchObject({
      kind: "list",
      more: 23,
    });
    expect(lookupOutcome(mapChatLookup({ count: 0, hidden_count: 2, orders: [] }))).toEqual({ kind: "hidden", hiddenCount: 2 });
    expect(lookupOutcome(mapChatLookup({ count: 0, hidden_count: 0, orders: [] }))).toEqual({ kind: "none" });
  });
});

describe("lenta keshi va ko'rinish", () => {
  const first = mapStaffMessage(raw({ id: 1, created_at: "2026-12-05T10:00:00+05:00" }));
  const second = mapStaffMessage(raw({ id: 2, is_mine: true, created_at: "2026-12-05T10:01:00+05:00", sender: { kind: "chief" } }));

  it("server xabari: bor bo'lsa almashadi, yo'q bo'lsa qo'shiladi, takrorlanmaydi", () => {
    let cache = data([first]);
    cache = upsertServerMessage(cache, second);
    cache = upsertServerMessage(cache, { ...second, text: "tahrir" });
    const flat = flattenMessages(cache);
    expect(flat.map((message) => message.id)).toEqual([1, 2]);
    expect(flat[1]?.text).toBe("tahrir");
  });

  it("o'chirildi — matn va fayl yo'qoladi; o'qildi kursori faqat o'zimnikiga ✓✓", () => {
    const deleted = flattenMessages(markDeletedIn(data([first, second]), 1))[0];
    expect(deleted).toMatchObject({ isDeleted: true, text: "", file: null });
    const read = flattenMessages(markReadUpTo(data([first, second]), 2));
    expect(read.map((message) => message.isRead)).toEqual([false, true]);
  });

  it("yuborilayotgan nusxa aks-sadosi kelgach lentadan chiqadi", () => {
    const pending = createPendingStaffMessage({ channelId: 7, text: "Yangi", file: null, duration: null, replyTo: null, order: null });
    expect(mergeTimeline([first], [pending])).toHaveLength(2);
    const echo = { ...second, id: 3, clientId: pending.clientId };
    expect(mergeTimeline([first, echo], [pending]).map((message) => message.id)).toEqual([1, 3]);
    expect(lastServerMessageId(mergeTimeline([first], [pending]))).toBe(1);
  });

  it("kunlar va ism faqat ketma-ketlik boshida", () => {
    const third = mapStaffMessage(raw({ id: 3, created_at: "2026-12-05T10:02:00+05:00" }));
    const days = groupByDay([first, { ...first, id: 4, created_at: "2026-12-05T10:00:30+05:00" } as StaffMessage, second, third], new Date(NOW));
    expect(days).toHaveLength(1);
    expect(days[0]?.label).toBe("Bugun");
    expect(days[0]?.rows.map((row) => row.showSender)).toEqual([true, false, true, true]);
  });

  it("ro'yxat vaqti: bugun — soat, aks holda sana", () => {
    expect(listTime(new Date("2026-12-05T09:05:00+05:00"), new Date(NOW))).toMatch(/^\d{2}:\d{2}$/);
    expect(listTime(new Date("2026-11-20T09:05:00+05:00"), new Date(NOW))).toMatch(/^\d{2}\.\d{2}$/);
    expect(listTime(new Date("2025-11-20T09:05:00+05:00"), new Date(NOW))).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
  });
});

describe("185 §3.4 — soket hodisalari", () => {
  it("`{channel_id, message}` — kanal id si tashqaridan ham olinadi", () => {
    const message = readEventMessage({ type: "staff_message", channel_id: 7, message: { ...raw(), channel_id: undefined } });
    expect(message?.channelId).toBe(7);
    expect(readEventMessage({ type: "staff_message" })).toBeNull();
  });

  it("o'qigan — men (bosh kuryer) yoki logist", () => {
    expect(isOwnRead({ by: { kind: "chief", id: 301 } }, null)).toBe(true);
    expect(isOwnRead({ by: { kind: "staff", id: 501 } }, null)).toBe(false);
    expect(isOwnRead({ user: { username: "998901112233" } }, "998901112233")).toBe(true);
    expect(isOwnRead({ user: { username: "boshqa" } }, "998901112233")).toBe(false);
  });

  it("xabar, tahrir, o'chirish va o'qildi — lenta keshiga", () => {
    const queryClient = new QueryClient();
    const key = queryKeys.staffChatMessages(7);
    const mine = mapStaffMessage(raw({ id: 1, is_mine: true, sender: { kind: "chief" } }));
    queryClient.setQueryData<MessagesData>(key, data([mine]));
    const context = { username: null };

    expect(applyChatEvent(queryClient, { type: "staff_message", channel_id: 7, message: raw({ id: 2 }) }, context)).toBe(true);
    expect(applyChatEvent(queryClient, { type: "staff_message_updated", message: raw({ id: 2, text: "tuzatildi" }) }, context)).toBe(true);
    expect(applyChatEvent(queryClient, { type: "staff_channel_read", channel_id: 7, last_message_id: 1, by: { kind: "staff" } }, context)).toBe(
      true,
    );
    let flat = flattenMessages(queryClient.getQueryData<MessagesData>(key));
    expect(flat.map((message) => [message.id, message.text, message.isRead])).toEqual([
      [1, "Salom", true],
      [2, "tuzatildi", false],
    ]);

    applyChatEvent(queryClient, { type: "staff_message_deleted", channel_id: 7, message_id: 2 }, context);
    flat = flattenMessages(queryClient.getQueryData<MessagesData>(key));
    expect(flat[1]).toMatchObject({ isDeleted: true, text: "" });

    // Chatga tegishli bo'lmagan hodisa — e'tiborsiz.
    expect(applyChatEvent(queryClient, { type: "stock_changed" }, context)).toBe(false);
  });
});

describe("emoji (179 L3)", () => {
  it("oxirgilar boshida, takrorsiz; kursor joyiga qo'yish", () => {
    expect(pushRecentEmoji(["👍", "🙏"], "🙏")).toEqual(["🙏", "👍"]);
    expect(parseRecentEmojis("buzuq")).toEqual([]);
    expect(insertAtCaret("Salom", 5, 5, " 👍")).toEqual({ text: "Salom 👍", caret: 8 });
  });
});

describe("demo — backend shaklidagi javoblar", () => {
  const route = (method: string, path: string) => {
    for (const [routeMethod, pattern, handle] of CHAT_ROUTES) {
      const match = path.match(pattern);
      if (routeMethod === method && match) return (json?: unknown) => handle({ method: routeMethod, path, json }, match);
    }
    throw new Error(`yo'l yo'q: ${method} ${path}`);
  };

  it("lichka idempotent, `client_id` takror yuborishda yangi xabar yaratmaydi", () => {
    const opened = route("post", "/staff-chat/channels/direct/")({ peer_kind: "staff", peer_id: 502 });
    const channelId = (opened.data as { channel: { id: number } }).channel.id;
    const again = route("post", "/staff-chat/channels/direct/")({ peer_kind: "staff", peer_id: 502 });
    expect((again.data as { channel: { id: number } }).channel.id).toBe(channelId);

    const send = route("post", `/staff-chat/channels/${channelId}/messages/`);
    const first = send({ text: "Salom", client_id: "c-1" });
    const repeat = send({ text: "Salom", client_id: "c-1" });
    expect((repeat.data as { id: number }).id).toBe((first.data as { id: number }).id);
    expect(send({ text: "a".repeat(STAFF_TEXT_LIMIT + 1) }).status).toBe(400);
    expect(send(undefined).status).toBe(400);
  });
});
