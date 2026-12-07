import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

import { toFirstMessageResult } from "./api";
import { upsertServerMessage } from "./cache";
import type { MessagesData } from "./cache";
import {
  applyPresenceEvent,
  chiefPeerRows,
  conversationRows,
  hasConversation,
  mapChatPeers,
  presenceLabel,
  readPresenceEvent,
} from "./chief-chat";
import type { ChatPeer } from "./chief-chat";
import { serverWaveformBars } from "./components/voice-player";
import {
  deliverFirstMessage,
  directTargetBody,
  directTargetParam,
  draftChannel,
  draftChannelId,
  isDraftTargetFor,
  isRouteMissing,
  parseDirectTarget,
  withPeerConversation,
} from "./direct-draft";
import type { FirstMessageDeps, FirstMessageInput } from "./direct-draft";
import { applyChatEvent } from "./realtime";
import { moveComposerText, peekComposerText, rememberComposerText } from "./use-direct-draft";
import { isChiefPairChannel, mapStaffChannel, mapStaffMessage, withServerVoiceData } from "./types";
import type { StaffFile } from "./types";

/**
 * Hujjat 205 A — logist ↔ bosh kuryer chati: `has_messages`, birinchi xabar
 * bilan ochiladigan lichka, ovoz to'lqini va onlayn holat. Logist saytidagi
 * `staff-chat-205.test.ts` bilan bir xil holatlar.
 */

const peers = () =>
  mapChatPeers([
    {
      peer_kind: "staff",
      peer_id: 11,
      full_name: "TEST Logist Bir",
      is_online: true,
      last_seen_at: "2026-12-07T08:00:00Z",
      channel: { id: 601, unread: 0, has_messages: true, last_message: null },
    },
    {
      peer_kind: "staff",
      peer_id: 12,
      full_name: "TEST Logist Ikki",
      is_online: false,
      last_seen_at: "2026-12-07T07:00:00Z",
      channel: { id: 602, unread: 0, has_messages: false, last_message: { text: "TEST eski", kind: "text" } },
    },
    // Eski server: kalitlar yo'q — avvalgi qoida (oxirgi xabar bo'yicha).
    { peer_kind: "staff", peer_id: 13, full_name: "TEST Logist Uch", channel: { id: 603, last_message: { text: "TEST salom" } } },
    { peer_kind: "staff", peer_id: 14, full_name: "TEST Logist To'rt", channel: { id: 604, last_message: null } },
    { peer_kind: "staff", peer_id: 15, full_name: "TEST Logist Besh", last_seen_at: "2026-12-07T06:00:00Z" },
  ]);

describe("205 A1.1 — chat ro'yxatdami: `has_messages`", () => {
  const rows = chiefPeerRows(peers(), []);
  const byId = (id: number) => rows.find((row) => row.peer.peerId === id)!;

  it("`has_messages` hal qiladi: `last_message: null` bo'lsa ham chat", () => {
    expect(hasConversation(byId(11))).toBe(true);
    expect(hasConversation(byId(12))).toBe(false);
  });

  it("kalit yo'q — avvalgi qoida", () => {
    expect(hasConversation(byId(13))).toBe(true);
    expect(hasConversation(byId(14))).toBe(false);
    expect(hasConversation(byId(15))).toBe(false);
  });

  it("test serverdagi haqiqiy shakl (`{success, peers}`): kanalsiz va bo'sh eski lichka ro'yxatda yo'q", () => {
    const list = mapChatPeers({
      success: true,
      peers: [
        {
          peer_kind: "staff",
          peer_id: 21,
          seat_id: 5,
          full_name: "TEST Logist",
          role_label: "Logist",
          filial: { id: 1, name: "TEST filial" },
          regions: [],
          all_regions: true,
          avatar_url: null,
          is_online: true,
          last_seen_at: "2026-12-07T04:41:34.339749Z",
          channel: {
            id: 30,
            can_write: true,
            has_messages: true,
            hidden: false,
            muted: false,
            pinned: false,
            marked_unread: false,
            unread: 0,
            last_message: { id: 205, created_at: "2026-12-07T04:40:00.123456Z", is_mine: true, is_read: true, kind: "text", text: "TEST" },
          },
        },
        // Hech qachon ochilmagan — `channel` yo'q; hech qachon ko'rinmagan — `last_seen_at: null`.
        { peer_kind: "staff", peer_id: 22, full_name: "TEST yangi", is_online: false, last_seen_at: null },
        // 205 dan oldingi bo'sh lichka — ro'yxatga chiqmasin.
        {
          peer_kind: "staff",
          peer_id: 23,
          full_name: "TEST bo'sh eski",
          is_online: false,
          last_seen_at: null,
          channel: { id: 31, has_messages: false, hidden: false, marked_unread: false, unread: 0, last_message: null },
        },
      ],
    });
    const rows = chiefPeerRows(list, []);
    expect(rows.map((row) => [row.peer.peerId, row.channelId, hasConversation(row)])).toEqual([
      [21, 30, true],
      [22, null, false],
      [23, 31, false],
    ]);
    expect(conversationRows(rows, null).map((row) => row.peer.peerId)).toEqual([21]);
    expect(presenceLabel(list[0].presence)).toEqual({ online: true, text: "Onlayn" });
    expect(presenceLabel(list[1].presence)).toBeNull();
  });

  it("o'qilmagan bo'lsa — baribir chat", () => {
    const [peer] = mapChatPeers([{ peer_kind: "staff", peer_id: 16, channel: { id: 606, unread: 2, has_messages: false } }]);
    expect(hasConversation(chiefPeerRows([peer], [])[0])).toBe(true);
  });
});

describe("205 A4 — onlayn holat", () => {
  it("`peers/` dan: onlayn, oflayn vaqti bilan, noma'lum", () => {
    const list = peers();
    expect(list[0].presence).toEqual({ online: true, lastSeenAt: "2026-12-07T08:00:00Z" });
    expect(list[1].presence).toEqual({ online: false, lastSeenAt: "2026-12-07T07:00:00Z" });
    expect(list[2].presence).toBeNull();
    expect(list[4].presence).toEqual({ online: false, lastSeenAt: "2026-12-07T06:00:00Z" });
  });

  it("matn: «Onlayn», «Faol edi: …», noma'lum — hech narsa", () => {
    expect(presenceLabel({ online: true, lastSeenAt: null })).toEqual({ online: true, text: "Onlayn" });
    const seen = presenceLabel({ online: false, lastSeenAt: "2026-12-07T07:00:00Z" });
    expect(seen?.online).toBe(false);
    expect(seen?.text.startsWith("Faol edi: ")).toBe(true);
    expect(seen?.text.endsWith(" oldin")).toBe(true);
    // Server vaqti mikrosoniya bilan keladi (test server: `…34.339749Z`, Toshkent `+05:00`).
    expect(presenceLabel({ online: false, lastSeenAt: "2026-12-07T04:41:34.339749Z" })?.text).toMatch(/^Faol edi: .+ oldin$/);
    expect(presenceLabel({ online: false, lastSeenAt: "2026-12-07T09:41:34.339749+05:00" })).not.toBeNull();
    expect(presenceLabel({ online: false, lastSeenAt: null })).toBeNull();
    expect(presenceLabel(null)).toBeNull();
  });

  it("`staff_presence` hodisasi o'qiladi; buzug'i — `null`", () => {
    expect(
      readPresenceEvent({ type: "staff_presence", peer_kind: "staff", peer_id: 12, is_online: true, last_seen_at: null }),
    ).toEqual({ peerKind: "staff", peerId: 12, online: true, lastSeenAt: null });
    expect(readPresenceEvent({ peer_kind: "staff", is_online: true })).toBeNull();
    expect(readPresenceEvent({ peer_kind: "staff", peer_id: 12, is_online: "yes" })).toBeNull();
  });

  it("keshga qo'llanadi: faqat o'sha suhbatdosh, vaqt yo'q bo'lsa avvalgisi qoladi", () => {
    const list = peers();
    const next = applyPresenceEvent(list, { peerKind: "staff", peerId: 12, online: true, lastSeenAt: null });
    expect(next).not.toBe(list);
    expect(next[1].presence).toEqual({ online: true, lastSeenAt: "2026-12-07T07:00:00Z" });
    expect(next[0]).toBe(list[0]);
    expect(applyPresenceEvent(list, { peerKind: "staff", peerId: 11, online: true, lastSeenAt: null })).toBe(list);
    expect(applyPresenceEvent(list, { peerKind: "chief", peerId: 11, online: false, lastSeenAt: null })).toBe(list);
  });

  it("soket hodisasi `peers/` keshini so'rovsiz yangilaydi", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData<ChatPeer[]>(queryKeys.staffChatPeers, peers());
    const handled = applyChatEvent(
      queryClient,
      { type: "staff_presence", peer_kind: "staff", peer_id: 11, is_online: false, last_seen_at: "2026-12-07T09:00:00Z" },
      { username: null },
    );
    expect(handled).toBe(true);
    const cached = queryClient.getQueryData<ChatPeer[]>(queryKeys.staffChatPeers);
    expect(cached?.[0].presence).toEqual({ online: false, lastSeenAt: "2026-12-07T09:00:00Z" });
  });
});

describe("205 A1.3 — birinchi xabar bilan lichka", () => {
  const input: FirstMessageInput = {
    text: "TEST salom",
    file: null,
    fileName: null,
    duration: null,
    orderId: null,
    clientId: "test-client-1",
  };
  const channel = mapStaffChannel({ id: 701, kind: "direct" });
  const message = mapStaffMessage({ id: 4001, channel_id: 701, text: "TEST salom" });

  function deps(postError: unknown = null, routeMissing = false) {
    const state = { missing: routeMissing };
    const calls = {
      postFirst: vi.fn(async () => {
        if (postError) throw postError;
        return { channel, message };
      }),
      openDirect: vi.fn(async () => channel),
      sendToChannel: vi.fn(async () => message),
    };
    const value: FirstMessageDeps = {
      routeMissing: () => state.missing,
      markRouteMissing: () => {
        state.missing = true;
      },
      ...calls,
    };
    return { value, calls, state };
  }

  it("`?to=` qiymati: suhbatdosh va o'rin; buzug'i — `null`", () => {
    expect(parseDirectTarget("staff:12")).toEqual({ by: "peer", kind: "staff", id: 12 });
    expect(parseDirectTarget("seat:7")).toEqual({ by: "seat", seatId: 7 });
    expect(parseDirectTarget("staff:-3")).toBeNull();
    expect(parseDirectTarget("")).toBeNull();
    expect(directTargetParam({ by: "peer", kind: "staff", id: 12 })).toBe("staff:12");
    expect(directTargetBody({ by: "peer", kind: "staff", id: 12 })).toEqual({ peer_kind: "staff", peer_id: 12 });
  });

  it("yangi yo'l bor — bitta so'rov, kanal oldindan ochilmaydi", async () => {
    const { value, calls } = deps();
    const result = await deliverFirstMessage({ by: "peer", kind: "staff", id: 12 }, input, value);
    expect(result.via).toBe("direct");
    expect(calls.openDirect).not.toHaveBeenCalled();
    expect(calls.sendToChannel).not.toHaveBeenCalled();
  });

  it.each([
    ["404 kodsiz", new ApiError("Not found", 404)],
    ["405", new ApiError("Method not allowed", 405)],
  ])("eski server (%s) — avvalgi tartib va keyingi safar so'ralmaydi", async (_, error) => {
    const { value, calls, state } = deps(error);
    const target = { by: "peer", kind: "staff", id: 12 } as const;
    const result = await deliverFirstMessage(target, input, value);
    expect(result.via).toBe("fallback");
    expect(calls.openDirect).toHaveBeenCalledWith(target);
    expect(calls.sendToChannel).toHaveBeenCalledWith(701, input);
    expect(state.missing).toBe(true);

    calls.postFirst.mockClear();
    await deliverFirstMessage(target, input, value);
    expect(calls.postFirst).not.toHaveBeenCalled();
  });

  it("biznes xatosi (`404 peer_not_found`) — qaytadi, kanal ochilmaydi", async () => {
    const error = new ApiError("Topilmadi", 404, null, "peer_not_found");
    expect(isRouteMissing(error)).toBe(false);
    const { value, calls } = deps(error);
    await expect(deliverFirstMessage({ by: "peer", kind: "staff", id: 12 }, input, value)).rejects.toBe(error);
    expect(calls.openDirect).not.toHaveBeenCalled();
  });

  it("javob: `{success, message, channel}`; kanal bo'lmasa xabardagi id", () => {
    const full = toFirstMessageResult({
      success: true,
      message: { id: 4002, channel_id: 702, text: "TEST", file: { url: "/media/a.webm", waveform: [] } },
      channel: { id: 702, kind: "direct", direct_pair: "logist_chief" },
    });
    expect(full.channel.id).toBe(702);
    expect(full.message.isMine).toBe(true);
    expect(full.message.file?.waveform).toEqual([]);

    const bare = toFirstMessageResult({ success: true, message: { id: 4003, channel_id: 703, text: "TEST" } });
    expect(bare.channel.id).toBe(703);
    expect(() => toFirstMessageResult({ success: true, message: { id: 4004 } })).toThrow();
  });

  it("qoralama xona — manfiy id, juftlik", () => {
    const [peer] = peers();
    const draft = draftChannel({ by: "peer", kind: "staff", id: 11 }, peer);
    expect(draft.id).toBeLessThan(0);
    expect(isChiefPairChannel(draft)).toBe(true);
    expect(draft.peer?.fullName).toBe("TEST Logist Bir");
    // Ekran (lichka topilib o'tilganda) maydon matnini shu id dan ko'chiradi.
    expect(draftChannelId({ by: "peer", kind: "staff", id: 11 })).toBe(draft.id);
  });

  it("`?to=` faqat shu sayt juftligi: bosh kuryer — logistga (`staff:`)", () => {
    const target = (value: string) => parseDirectTarget(value)!;
    expect(isDraftTargetFor(target("staff:12"), "staff")).toBe(true);
    expect(isDraftTargetFor(target("chief:41"), "staff")).toBe(false);
    expect(isDraftTargetFor(target("seat:7"), "staff")).toBe(false);
    expect(isDraftTargetFor(target("courier:5"), "staff")).toBe(false);
  });

  it("ochilgach qoralama xonada yozilib turgan matn haqiqiy xonaga o'tadi", () => {
    rememberComposerText(-11, "TEST hali yuborilmagan");
    moveComposerText(-11, 711);
    expect(peekComposerText(711)).toBe("TEST hali yuborilmagan");
    expect(peekComposerText(-11)).toBe("");

    // Haqiqiy xonada o'z matni bor — u ustun, qoralama xonaniki tozalanadi.
    rememberComposerText(-12, "TEST yangi");
    rememberComposerText(712, "TEST eski");
    moveComposerText(-12, 712);
    expect(peekComposerText(712)).toBe("TEST eski");
    expect(peekComposerText(-12)).toBe("");

    // Bo'sh matn — yozuv o'chadi.
    rememberComposerText(711, "");
    rememberComposerText(712, " ");
    expect(peekComposerText(711)).toBe("");
    expect(peekComposerText(712)).toBe("");
  });

  it("ochilgach suhbatdosh qatori darhol «yozishma»", () => {
    const list = peers();
    const next = withPeerConversation(list, { by: "peer", kind: "staff", id: 14 }, 614, message);
    expect(next[3].channel).toMatchObject({ id: 614, hasMessages: true, lastMessage: { text: "TEST salom", isMine: true } });
    expect(next[0]).toBe(list[0]);
    expect(hasConversation(chiefPeerRows([next[3]], [])[0])).toBe(true);
  });
});

describe("205 A3 — ovoz to'lqini", () => {
  const file = (patch: Partial<StaffFile> = {}): StaffFile => ({
    url: "https://test/media/voice.webm",
    name: "voice.webm",
    size: 100,
    duration: null,
    mimeType: "audio/webm",
    waveform: [],
    ...patch,
  });

  it("`duration_ms` — soniyaga; `waveform` 0..100 oralig'ida", () => {
    const parsed = mapStaffMessage({
      id: 1,
      channel_id: 2,
      kind: "audio",
      file: { url: "/media/a.webm", duration_ms: 4200, waveform: [10, 140, -5] },
    });
    expect(parsed.file?.duration).toBe(4.2);
    expect(parsed.file?.waveform).toEqual([10, 100, 0]);

    // Soniyadan qisqa ovoz: butun `duration: 0`, aniq qiymat `duration_ms` da.
    const short = mapStaffMessage({ id: 2, channel_id: 2, kind: "audio", file: { url: "/media/b.webm", duration: 0, duration_ms: 400 } });
    expect(short.file?.duration).toBe(0.4);
    const seconds = mapStaffMessage({ id: 3, channel_id: 2, kind: "audio", file: { url: "/media/c.webm", duration: 3, duration_ms: 3400 } });
    expect(seconds.file?.duration).toBe(3);
  });

  it("server to'lqini → ustunlar; bo'sh yoki nol — `null`", () => {
    const levels = Array.from({ length: 64 }, (_, index) => (index === 10 ? 80 : 20));
    const bars = serverWaveformBars(levels, 32)!;
    expect(bars).toHaveLength(32);
    expect(Math.max(...bars)).toBe(1);
    expect(Math.min(...bars)).toBeCloseTo(0.25);
    expect(serverWaveformBars([], 32)).toBeNull();
    expect(serverWaveformBars([0, 0], 32)).toBeNull();
  });

  it("birlashtirish: bo'sh to'lqin to'liqini o'chirmaydi, boshqa fayl — yangisi", () => {
    const full = file({ waveform: [1, 2, 3], duration: 4 });
    expect(withServerVoiceData(file(), full)).toEqual({ ...file(), waveform: [1, 2, 3], duration: 4 });
    const fresh = file({ waveform: [9], duration: 5 });
    expect(withServerVoiceData(fresh, full)).toBe(fresh);
    const other = file({ url: "https://test/media/other.webm" });
    expect(withServerVoiceData(other, full)).toBe(other);
  });

  it("`staff_message_updated`: fayl almashadi (to'lqin), ✓✓ va reaksiya qoladi", () => {
    const queryClient = new QueryClient();
    const key = queryKeys.staffChatMessages(2);
    const sent = mapStaffMessage({
      id: 7,
      channel_id: 2,
      kind: "audio",
      is_mine: true,
      is_read: true,
      reactions: [{ reaction: "like", count: 1, mine: false }],
      file: { url: "https://test/media/voice.webm", waveform: [] },
    });
    queryClient.setQueryData<MessagesData>(key, {
      pages: [{ messages: [sent], hasMore: false, oldestId: null }],
      pageParams: [null],
    });
    applyChatEvent(
      queryClient,
      {
        type: "staff_message_updated",
        channel_id: 2,
        message: {
          id: 7,
          channel_id: 2,
          kind: "audio",
          is_mine: true,
          is_read: false,
          file: { url: "https://test/media/voice.webm", duration_ms: 3000, waveform: [30, 60] },
        },
      },
      { username: null },
    );
    const [updated] = queryClient.getQueryData<MessagesData>(key)!.pages[0].messages;
    expect(updated.file?.waveform).toEqual([30, 60]);
    expect(updated.file?.duration).toBe(3);
    expect(updated.isRead).toBe(true);
    expect(sent.reactions).toHaveLength(1);
    expect(updated.reactions).toEqual(sent.reactions);
  });

  it("kech kelgan POST javobi (`waveform: []`) keshdagi to'lqinni yo'qotmaydi", () => {
    const filled = mapStaffMessage({
      id: 8,
      channel_id: 2,
      kind: "audio",
      file: { url: "https://test/media/voice.webm", duration: 3, waveform: [40] },
    });
    const late = { ...filled, file: { ...filled.file!, waveform: [], duration: null } };
    const data: MessagesData = { pages: [{ messages: [filled], hasMore: false, oldestId: null }], pageParams: [null] };
    const [merged] = upsertServerMessage(data, late).pages[0].messages;
    expect(merged.file?.waveform).toEqual([40]);
    expect(merged.file?.duration).toBe(3);
  });
});
