import { describe, expect, it } from "vitest";

import { demoSalesSheet } from "@/lib/demo/mock/sales-sheet.fixture";

import { addressColumnCount, addressLayoutOf, addressSplitOf, countText } from "./addresses";
import { sumFigures } from "./regions";
import { salesSheetTelegram } from "./telegram";
import { mapSalesSheet } from "./types";

/** 149-javob Q2 kalitlari: 10 = 6 yetkazildi + 3 qo'shimcha + 1 atkaz. */
const SPLIT = { delivered_orders: 6, extra_addresses_total: 3, refused_addresses: 1, addresses_total: 10 };

function sheetOf(totals: Record<string, unknown>) {
  return mapSalesSheet({ date_from: "2026-11-30", date_to: "2026-11-30", products: [], couriers: [], totals });
}

describe("manzillar to'rtga bo'linishi (149-javob Q2)", () => {
  it("yangi kalitlar o'qiladi; kelmasa — `null`, eski ko'rinish", () => {
    const split = sheetOf({ addresses: 9, refused_addresses_total: 4, ...SPLIT }).totals;
    expect([split.deliveredOrders, split.extraAddressesTotal, split.refusedAddresses, split.addressesTotal]).toEqual([6, 3, 1, 10]);
    const legacy = sheetOf({ addresses: 9, refused_addresses: 2 }).totals;
    expect([legacy.deliveredOrders, legacy.extraAddressesTotal, legacy.addressesTotal]).toEqual([null, null, null]);
    expect(addressLayoutOf(legacy)).toEqual({ split: false, withTotal: false });
    expect(addressColumnCount(addressLayoutOf(legacy))).toBe(2);
  });

  it("ustunlar: bo'linish + jami — 4; `addresses_total` kelmasa — 3 (sayt qo'shmaydi)", () => {
    const full = addressLayoutOf(sheetOf(SPLIT).totals);
    expect(full).toEqual({ split: true, withTotal: true });
    expect(addressColumnCount(full)).toBe(4);
    const noTotal = addressLayoutOf(sheetOf({ ...SPLIT, addresses_total: undefined }).totals);
    expect(noTotal).toEqual({ split: true, withTotal: false });
    expect(addressColumnCount(noTotal)).toBe(3);
  });

  it("sonlar faqat serverdan: qatorda `delivered_orders` yo'q bo'lsa atkaz ham «—» (eski ma'no)", () => {
    expect(addressSplitOf(sheetOf(SPLIT).totals)).toEqual({ delivered: 6, extra: 3, refused: 1, total: 10 });
    expect(addressSplitOf(sheetOf({ refused_addresses: 2 }).totals)).toEqual({ delivered: null, extra: null, refused: null, total: null });
    expect(countText(null)).toBe("—");
    expect(countText(0)).toBe("0");
  });

  it("viloyat jami sayt yig'sa (`regions[]` yo'q) — yangi sonlar qo'shilmaydi, «—»", () => {
    const sheet = mapSalesSheet({
      ...SPLIT_SHEET,
      couriers: [{ courier: { id: 1, full_name: "A" }, ...SPLIT }, { courier: { id: 2, full_name: "B" }, ...SPLIT }],
    });
    const region = sumFigures(sheet.couriers, sheet.products);
    expect([region.deliveredOrders, region.extraAddressesTotal, region.addressesTotal]).toEqual([null, null, null]);
    expect(addressSplitOf(region).refused).toBeNull();
  });
});

const SPLIT_SHEET = { date_from: "2026-11-30", date_to: "2026-11-30", products: [], totals: SPLIT };

describe("Telegram matni — manzillar bo'linishi (149-javob Q2)", () => {
  const build = (totals: Record<string, unknown>) =>
    salesSheetTelegram({ title: "Filial", range: { dateFrom: "2026-11-30", dateTo: "2026-11-30" }, products: [], couriers: [], totals: sheetOf(totals).totals, regions: null });

  it("to'rt son yonma-yon; «shundan N tasdiqlanmagan» (hujjat 108) yetkazilganda", () => {
    expect(build({ ...SPLIT, pending_in_addresses: true, pending_addresses: 2 })).toContain(
      "🚚 Yetkazildi: 6 (shundan 2 tasdiqlanmagan) · Qo'shimcha manzil: 3 · Borganda atkaz: 1 · Jami manzil: 10",
    );
    expect(build({ ...SPLIT, addresses_total: undefined })).toContain("🚚 Yetkazildi: 6 · Qo'shimcha manzil: 3 · Borganda atkaz: 1");
    expect(build({ ...SPLIT, addresses_total: undefined })).not.toContain("Jami manzil");
  });

  it("kalitsiz (prod) — eski qator o'zgarmagan", () => {
    expect(build({ addresses: 3, refused_addresses: 1, extra_addresses: 2 })).toContain("🚚 Manzil soni: 3 · Borganda atkaz: 3 (shundan qo'shimcha: 2)");
  });

  it("demo jadval: viloyat va jami bo'limlarida ham bir xil tartib", () => {
    const range = { dateFrom: "2026-11-16", dateTo: "2026-11-16" };
    const raw = demoSalesSheet({ ...range, courierId: null, withDays: false }, "2026-11-20") as Record<string, unknown>;
    const sheet = mapSalesSheet({ ...raw, totals: { ...(raw.totals as Record<string, unknown>), ...SPLIT } });
    const text = salesSheetTelegram({ title: "X", range, products: sheet.products, couriers: sheet.couriers, totals: sheet.totals, regions: null });
    expect(text).toContain("🚚 Yetkazildi: 6 · Qo'shimcha manzil: 3 · Borganda atkaz: 1 · Jami manzil: 10");
    expect(text).not.toContain("Manzil soni");
  });
});
