import { afterEach, describe, expect, it } from "vitest";

import type { CurrentUser } from "@/features/auth/types";
import { useAuthStore } from "@/stores/auth-store";

import { chiefPeerRows, groupPeerRows, mapChatPeers } from "./chief-chat";
import { isOwnRead, readEventMessage } from "./realtime";
import { isOwnStaffMessage, mapStaffMessage } from "./types";

/** Backend javobi 192 (2026-12-05) — bosh kuryer chati. */

describe("192 §2.2: `staff_read.by.kind`", () => {
  it("`chief` — o'zimiz (boshqa oyna), `staff`/`owner` — suhbatdosh", () => {
    const base = { type: "staff_read", channel_id: 88, user_id: 41, full_name: "Zoirjon Aliyev", last_read_message_id: 5512 };
    expect(isOwnRead({ ...base, by: { id: 41, kind: "chief", full_name: "Zoirjon Aliyev" } }, null)).toBe(true);
    expect(isOwnRead({ ...base, by: { id: 57, kind: "staff", full_name: "Dilnoza" } }, null)).toBe(false);
    expect(isOwnRead({ ...base, by: { id: 1, kind: "owner", full_name: "Egasi" } }, null)).toBe(false);
  });
});

describe("192 §2.3: logistlar filial bo'yicha", () => {
  const peers = mapChatPeers([
    { peer_kind: "staff", peer_id: 11, full_name: "A", filial: { id: 2, name: "Qo'qon" } },
    { peer_kind: "staff", peer_id: 12, full_name: "B", filial: { id: 1, name: "Toshkent" } },
    { peer_kind: "staff", peer_id: 13, full_name: "C" },
    { peer_kind: "staff", peer_id: 14, full_name: "D", filial: { id: 2, name: "Qo'qon" } },
    { peer_kind: "staff", peer_id: 15, full_name: "E", filial: { id: 1, name: "Toshkent" } },
  ]);

  it("o'z hubimiz birinchi, keyin server tartibida, filialsiz oxirida; guruh ichida server tartibi", () => {
    const rows = chiefPeerRows(peers, [], 1);
    expect(rows.map((row) => row.peer.peerId)).toEqual([12, 15, 11, 14, 13]);
    const groups = groupPeerRows(rows, 1);
    expect(groups.map((group) => [group.filial?.name ?? null, group.own])).toEqual([
      ["Toshkent", true],
      ["Qo'qon", false],
      [null, false],
    ]);
  });

  it("o'z hub noma'lum («Logistga yozish») — birinchi uchragan filial birinchi", () => {
    expect(chiefPeerRows(peers, []).map((row) => row.peer.peerId)).toEqual([11, 14, 12, 15, 13]);
  });

  it("eski server — bitta filial, tartib o'zgarmaydi", () => {
    const own = mapChatPeers([
      { peer_kind: "staff", peer_id: 3, full_name: "C", filial: { id: 1, name: "Toshkent" } },
      { peer_kind: "staff", peer_id: 1, full_name: "A", filial: { id: 1, name: "Toshkent" } },
    ]);
    const rows = chiefPeerRows(own, [], 1);
    expect(rows.map((row) => row.peer.peerId)).toEqual([3, 1]);
    expect(groupPeerRows(rows, 1)).toHaveLength(1);
  });
});

describe("192 §2.4: «mening xabarim»", () => {
  afterEach(() => useAuthStore.setState({ user: null }));

  const sender = { id: 41, user_id: 41, operator_id: 7, full_name: "Zoirjon Aliyev", kind: "chief" };

  it("`is_mine` asosiy — id lar mos bo'lsa ham u hal qiladi", () => {
    expect(mapStaffMessage({ id: 1, channel_id: 88, is_mine: false, sender }, { seatId: 7, userId: 41 }).isMine).toBe(false);
    expect(mapStaffMessage({ id: 1, channel_id: 88, is_mine: true, sender: null }).isMine).toBe(true);
  });

  it("`is_mine` yo'q — `operator_id == seat.id` yoki `sender.id == seat.user_id`", () => {
    const raw = { id: 2, channel_id: 88, sender };
    expect(mapStaffMessage(raw, { seatId: 7, userId: null }).isMine).toBe(true);
    expect(mapStaffMessage(raw, { seatId: null, userId: 41 }).isMine).toBe(true);
    expect(mapStaffMessage(raw, { seatId: 8, userId: 42 }).isMine).toBe(false);
    expect(mapStaffMessage(raw).isMine).toBe(false);
    expect(isOwnStaffMessage(undefined, null, { seatId: 7, userId: 41 })).toBe(false);
  });

  it("soket xabari sessiyadagi o'rin id si bilan solishtiriladi (login `operator.id`)", () => {
    useAuthStore.setState({ user: { id: "7" } as CurrentUser });
    expect(readEventMessage({ type: "staff_message", channel_id: 88, message: { id: 3, sender } })?.isMine).toBe(true);
    useAuthStore.setState({ user: { id: "9" } as CurrentUser });
    expect(readEventMessage({ type: "staff_message", channel_id: 88, message: { id: 4, sender } })?.isMine).toBe(false);
  });
});
