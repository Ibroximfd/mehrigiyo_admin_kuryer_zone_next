import { describe, expect, it } from "vitest";

import { chiefPeerRows, conversationRows, hasConversation, mapChatPeers, newChatMatches } from "./chief-chat";
import { toggleReaction } from "./reactions";
import { mapStaffMessage } from "./types";

/**
 * Chat faqat yozilgandan keyin (egasi, 2026-12-06): ro'yxatda faqat yozishmasi
 * bor suhbatdoshlar; qolganlari «Yangi chat» orqali.
 */
describe("chat faqat birinchi xabardan keyin", () => {
  const peers = mapChatPeers([
    // Yozishma bor.
    {
      peer_kind: "staff",
      peer_id: 11,
      full_name: "Anvar Logist",
      filial: { id: 1, name: "Toshkent" },
      channel: { id: 501, unread: 0, last_message: { id: 9, text: "Salom", kind: "text", created_at: "2026-12-06T10:00:00Z" } },
    },
    // Kanal ochilgan, lekin xabar yo'q — ro'yxatda ko'rinmaydi.
    { peer_kind: "staff", peer_id: 12, full_name: "Bobur Logist", channel: { id: 502, unread: 0, last_message: null } },
    // Kanal umuman yo'q.
    { peer_kind: "staff", peer_id: 13, full_name: "Dilnoza Logist", filial: { id: 2, name: "Qo'qon" } },
    // O'qilmagan bor, oxirgi xabar ma'lumoti yo'q — baribir ko'rinadi.
    { peer_kind: "staff", peer_id: 14, full_name: "Gulnoza Logist", channel: { id: 504, unread: 2 } },
  ]);
  const rows = chiefPeerRows(peers, []);
  const byId = (id: number) => rows.find((row) => row.peer.peerId === id)!;

  it("yozishma — oxirgi xabar yoki o'qilmagan", () => {
    expect(hasConversation(byId(11))).toBe(true);
    expect(hasConversation(byId(12))).toBe(false);
    expect(hasConversation(byId(13))).toBe(false);
    expect(hasConversation(byId(14))).toBe(true);
  });

  it("ro'yxatda faqat yozishmalar; hozir ochilgan bo'sh chat ham qoladi", () => {
    expect(conversationRows(rows, null).map((row) => row.peer.peerId)).toEqual([11, 14]);
    expect(conversationRows(rows, 502).map((row) => row.peer.peerId)).toEqual([11, 12, 14]);
  });

  it("qidiruvda — ro'yxatda yo'q suhbatdoshlar «Yangi chat boshlash» bo'lib chiqadi", () => {
    const listed = conversationRows(rows, null);
    expect(newChatMatches(rows, listed, "")).toEqual([]);
    // Tartib — ro'yxatdagidek (filial guruhlari).
    expect(newChatMatches(rows, listed, "logist").map((row) => row.peer.peerId)).toEqual([13, 12]);
    expect(newChatMatches(rows, listed, "qo'qon").map((row) => row.peer.peerId)).toEqual([13]);
    expect(newChatMatches(rows, listed, "anvar")).toEqual([]);
  });
});

describe("reaksiyalar (157 §5, 185 §3 — bosh kuryer lichkasi)", () => {
  const raw = {
    id: 77,
    channel_id: 501,
    kind: "text",
    text: "Zakaz yetkazildi",
    reactions: [
      { reaction: "like", count: 2, mine: true, users: [{ seat_id: 5, full_name: "Men" }, { seat_id: 9, full_name: "Logist" }] },
      { reaction: "fire", count: 1 },
      { reaction: "done", count: 0 },
    ],
  };

  it("notanish va bo'sh reaksiya tashlanadi; o'chirilgan xabarda yo'q", () => {
    expect(mapStaffMessage(raw).reactions.map((item) => [item.reaction, item.count, item.mine])).toEqual([["like", 2, true]]);
    expect(mapStaffMessage({ ...raw, is_deleted: true }).reactions).toEqual([]);
    expect(mapStaffMessage({ id: 1, channel_id: 2 }).reactions).toEqual([]);
  });

  it("bir xodim — bitta reaksiya: o'shasi bosilsa olinadi, boshqasi bosilsa almashadi", () => {
    const me = { seatId: 5, fullName: "Men", avatarUrl: null };
    const start = mapStaffMessage(raw).reactions;
    expect(toggleReaction(start, "like", me).map((item) => [item.reaction, item.count, item.mine])).toEqual([["like", 1, false]]);
    expect(toggleReaction(start, "love", me).map((item) => [item.reaction, item.count, item.mine])).toEqual([
      ["like", 1, false],
      ["love", 1, true],
    ]);
  });
});
