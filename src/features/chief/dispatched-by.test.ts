import { describe, expect, it } from "vitest";

import { dispatcherChatPeer, mapChiefOrderDetail, mapDispatchedBy } from "./types";

const DISPATCHED = { seat_id: 12, user_id: 57, full_name: " Dilnoza Logist ", at: "2026-12-05T09:14:02+00:00" };

describe("zakazni bergan logist (192 §2.1)", () => {
  it("tafsilotda o'qiladi — zakaz ichida yoki javob ildizida", () => {
    const nested = mapChiefOrderDetail({ order: { id: "a", dispatched_by: DISPATCHED }, history: [] });
    expect(nested.dispatchedBy).toMatchObject({ seatId: 12, userId: 57, fullName: "Dilnoza Logist" });
    expect(nested.dispatchedBy?.at?.toISOString()).toBe("2026-12-05T09:14:02.000Z");
    expect(mapChiefOrderDetail({ id: "a", dispatched_by: DISPATCHED }).dispatchedBy?.userId).toBe(57);
  });

  it("`null` yoki eski server — `null`, buzilmaydi", () => {
    expect(mapChiefOrderDetail({ order: { id: "a", dispatched_by: null } }).dispatchedBy).toBeNull();
    expect(mapChiefOrderDetail({ order: { id: "a" } }).dispatchedBy).toBeNull();
    expect(mapDispatchedBy({ full_name: "Id siz" })).toBeNull();
  });

  it("lichka uchun suhbatdosh — faqat `user_id` bo'lsa; yo'q — eski oqim (ro'yxat)", () => {
    expect(dispatcherChatPeer(mapDispatchedBy(DISPATCHED))).toEqual({ id: 57, fullName: "Dilnoza Logist" });
    expect(dispatcherChatPeer(mapDispatchedBy({ seat_id: 12, full_name: "Faqat o'rin" }))).toBeNull();
    expect(dispatcherChatPeer(null)).toBeNull();
  });
});
