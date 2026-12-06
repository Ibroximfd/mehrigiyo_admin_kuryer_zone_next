import { describe, expect, it } from "vitest";

import { cancelReasonLabel, isCancelReason } from "./cancel-reasons";
import { isMergeableMatch, mapSameClientOpen, mergePartners, phoneOnlyPartners, sameClientFilials } from "./same-client";
import { mapLogistOrder } from "./types";

const PARTNER = {
  id: "b",
  order_number: "DA-184011",
  status: "shipping",
  created_at: "2026-12-05T08:00:00Z",
  stop_id: null,
  match: "phone_address",
  sales_filial: { id: 3, name: "Toshkent 1" },
  courier: { id: 57, full_name: "Aziz Karimov" },
  payable_amount: 450000,
};

describe("shu mijozning ochiq zakazlari (188 §1)", () => {
  it("server shakli o'qiladi, son serverniki", () => {
    const info = mapSameClientOpen({ count: 2, orders: [PARTNER] });
    expect(info?.count).toBe(2);
    expect(info?.orders[0]).toMatchObject({
      id: "b",
      orderNumber: "DA-184011",
      match: "phone_address",
      salesFilial: { id: 3, name: "Toshkent 1" },
      courier: { id: 57, fullName: "Aziz Karimov" },
      payableAmount: 450000,
      stopId: null,
    });
  });

  it("`null`, bo'sh yoki 0 — belgi yo'q", () => {
    expect(mapSameClientOpen(null)).toBeNull();
    expect(mapSameClientOpen({ count: 0, orders: [] })).toBeNull();
  });

  it("notanish `match` — `unknown`, birlashtirilmaydi; `phone` — ham", () => {
    const info = mapSameClientOpen({ count: 2, orders: [{ ...PARTNER, match: "near" }, { ...PARTNER, id: "c", match: "phone" }] });
    expect(info?.orders.map((order) => order.match)).toEqual(["unknown", "phone"]);
    expect(isMergeableMatch("unknown")).toBe(false);
    expect(isMergeableMatch("phone")).toBe(false);
    expect(isMergeableMatch("address")).toBe(true);
    expect(phoneOnlyPartners(info).map((order) => order.id)).toEqual(["c"]);
  });

  it("hamkorlar: ishonchli moslik va boshqa manzilda emas; zakaz o'zi manzilda bo'lsa — hech kim", () => {
    const sameClientOpen = mapSameClientOpen({
      count: 3,
      orders: [PARTNER, { ...PARTNER, id: "c", stop_id: 15 }, { ...PARTNER, id: "d", match: "phone" }],
    });
    expect(mergePartners({ stopId: null, sameClientOpen }).map((order) => order.id)).toEqual(["b"]);
    expect(mergePartners({ stopId: 9, sameClientOpen })).toEqual([]);
  });

  it("markaz nomlari takrorsiz", () => {
    const info = mapSameClientOpen({ count: 2, orders: [PARTNER, { ...PARTNER, id: "c" }, { ...PARTNER, id: "d", sales_filial: null }] });
    expect(sameClientFilials(info)).toEqual(["Toshkent 1"]);
  });

  it("zakaz JSON: `same_client_open` va `sales_filial`", () => {
    const order = mapLogistOrder({ id: "a", status: "confirmed", same_client_open: { count: 1, orders: [PARTNER] }, sales_filial: { id: 3, name: "Toshkent 1" } });
    expect(order.sameClientOpen?.count).toBe(1);
    expect(order.salesFilial).toEqual({ id: 3, name: "Toshkent 1" });
    const old = mapLogistOrder({ id: "a", status: "confirmed" });
    expect(old.sameClientOpen).toBeNull();
    expect(old.salesFilial).toBeNull();
  });
});

describe("atkaz sabablari", () => {
  it("tanlanadigan kod va faqat ko'rsatiladigan kod", () => {
    // 192 §3.2: server ro'yxati; eski xodimlar kodi faqat ko'rsatiladi.
    expect(isCancelReason("not_taken")).toBe(true);
    expect(isCancelReason("client_refused")).toBe(false);
    expect(cancelReasonLabel("not_taken")).toBe("Mijoz olmadi");
    expect(cancelReasonLabel("client_refused")).toBe("Mijoz rad etdi");
    expect(cancelReasonLabel("brand_new")).toBe("brand_new");
    expect(cancelReasonLabel(null)).toBe("");
  });
});
