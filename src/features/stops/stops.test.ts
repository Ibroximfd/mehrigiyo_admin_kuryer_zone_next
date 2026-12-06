import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api-client";

import { stopDayParam } from "./api";
import { isStaleStopError, stopErrorMessage } from "./error-hints";
import {
  canDetachOrder,
  mapStopList,
  mapStopRef,
  mapStopRefs,
  mapStopResponse,
  mapSuggestions,
  partialStopProgress,
  suggestionKey,
  suggestionState,
} from "./types";

const apiError = (status: number, code: string) => new ApiError("Server matni", status, { code }, code);

const STOP = {
  id: 15,
  status: "open",
  date: "2026-12-05",
  address_text: "Chilonzor 9",
  lat: null,
  lng: null,
  courier_id: 57,
  courier: { id: 57, full_name: "Aziz" },
  order_ids: ["a", "b"],
  order_numbers: ["DA-1", "DA-2"],
  orders_count: 2,
  open_count: 2,
  payable_total: 900000,
  delivered_at: null,
  orders: [
    { id: "a", order_number: "DA-1", status: "shipping", courier_outcome: "none", courier: { id: 57, full_name: "Aziz" }, sales_filial: { id: 1, name: "Qo'qon 1" }, payable_amount: 450000 },
    { id: "b", order_number: "DA-2", status: "shipping", courier_outcome: "delivered", courier: null, sales_filial: { id: 3, name: "Toshkent 1" }, payable_amount: 450000 },
  ],
};

describe("birlashtirilgan manzil JSON (188 §2.1)", () => {
  it("ro'yxat `{success, results}` — server sonlari", () => {
    const [stop] = mapStopList({ success: true, results: [STOP, { status: "open" }] });
    expect(stop).toMatchObject({ id: 15, ordersCount: 2, openCount: 2, payableTotal: 900000, courier: { id: 57, fullName: "Aziz" } });
    expect(stop?.orders.map((order) => order.salesFilial?.name)).toEqual(["Qo'qon 1", "Toshkent 1"]);
  });

  it("`orders[]` kelmasa — id va raqamlardan", () => {
    const stop = mapStopResponse({ success: true, stop: { ...STOP, orders: undefined, courier: null } });
    expect(stop?.orders.map((order) => order.orderNumber)).toEqual(["DA-1", "DA-2"]);
    expect(stop?.courier).toEqual({ id: 57, fullName: "" });
  });

  it("berish javobidagi iz", () => {
    expect(mapStopRef({ id: 15, order_ids: ["a", "b"] })).toEqual({ id: 15, orderIds: ["a", "b"] });
    expect(mapStopRef(null)).toBeNull();
    expect(mapStopRefs([{ id: 1, order_ids: ["x"] }, { order_ids: [] }])).toHaveLength(1);
  });

  it("ajratish: ochiq manzil va natija bosilmagan ochiq zakaz", () => {
    const [stop] = mapStopList([STOP]);
    expect(canDetachOrder(stop!, stop!.orders[0]!)).toBe(true);
    expect(canDetachOrder(stop!, stop!.orders[1]!)).toBe(false);
    expect(canDetachOrder({ status: "delivered" }, stop!.orders[0]!)).toBe(false);
  });

  it("qisman yopilgan manzil", () => {
    expect(partialStopProgress({ status: "open", ordersCount: 3, openCount: 1 })).toEqual({ closed: 2, left: 1 });
    expect(partialStopProgress({ status: "open", ordersCount: 2, openCount: 2 })).toBeNull();
  });
});

describe("takliflar (188 §2.2)", () => {
  const base = {
    match: "address",
    date: "2026-12-05",
    address_text: "Chilonzor 9",
    client: { full_name: "Ali", phone: "998901234567" },
    order_ids: ["a", "b"],
    order_numbers: ["DA-1", "DA-2"],
  };

  it("telefon+manzil mosligi oldinda, bitta zakazli taklif tashlanadi", () => {
    const list = mapSuggestions({ results: [base, { ...base, match: "phone_address", order_ids: ["c", "d"] }, { ...base, order_ids: ["z"] }] });
    expect(list.map((item) => item.match)).toEqual(["phone_address", "address"]);
    expect(suggestionKey(list[0]!)).toBe("c|d");
  });

  it("holat: bitta kuryer — unga; kuryersiz — kuryersiz manzil; ikki kuryer — tanlov", () => {
    const one = mapSuggestions([
      { ...base, couriers_missing: true, orders: [{ id: "a", courier: { id: 5, full_name: "Aziz" } }, { id: "b", courier: null }] },
    ])[0]!;
    expect(suggestionState(one)).toMatchObject({ kind: "ready", courierId: 5 });

    const none = mapSuggestions([{ ...base, couriers_missing: true, orders: [{ id: "a" }, { id: "b" }] }])[0]!;
    expect(suggestionState(none)).toMatchObject({ kind: "ready", courierId: null });

    const two = mapSuggestions([
      { ...base, couriers_differ: true, orders: [{ id: "a", courier: { id: 5, full_name: "Aziz" } }, { id: "b", courier: { id: 6, full_name: "Vali" } }] },
    ])[0]!;
    const state = suggestionState(two);
    expect(state.kind).toBe("choose_courier");
    expect(state.kind === "choose_courier" ? state.couriers.map((courier) => courier.id) : []).toEqual([5, 6]);
  });
});

describe("xato kodlari (188 §2.3–2.4)", () => {
  it("har kod — tushunarli matn; notanish — server matni", () => {
    expect(stopErrorMessage(apiError(400, "different_address"), "x")).toContain("manzil");
    expect(stopErrorMessage(apiError(409, "already_in_stop"), "x")).toContain("ajrating");
    expect(stopErrorMessage(apiError(404, "stop_not_found"), "x")).toContain("topilmadi");
    expect(stopErrorMessage(apiError(400, "brand_new"), "x")).toBe("Server matni");
  });

  it("ro'yxat eskirgan xatolar", () => {
    expect(isStaleStopError(apiError(409, "order_closed"))).toBe(true);
    expect(isStaleStopError(apiError(400, "different_address"))).toBe(false);
  });
});

describe("kun parametri (192 §3.4)", () => {
  it("sana aniq yuboriladi; bo'sh yoki chala — `null` (server hamma kunni beradi)", () => {
    expect(stopDayParam("2026-12-05")).toBe("2026-12-05");
    expect(stopDayParam("")).toBeNull();
    expect(stopDayParam("2026-12")).toBeNull();
  });
});
