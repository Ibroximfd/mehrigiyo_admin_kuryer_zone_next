import { describe, expect, it } from "vitest";

import { compareProducts, mergeProducts, orderProducts, ownKey, productOrderOf } from "./product-set";

type Row = { id: number; name: string; order?: number; qty: number };

const row = (id: number, name: string, qty: number, order?: number): Row => (order === undefined ? { id, name, qty } : { id, name, qty, order });

describe("yagona mahsulot tartibi (egasi, 2026-12-04)", () => {
  it("`order` → nom (o'zbek alifbosi) → id; `order` siz — oxirida", () => {
    const list = [row(3, "Bals", 0), row(1, "Choy", 0, 2), row(2, "Asal", 0, 1), row(4, "Asal", 0)];
    expect(orderProducts(list, null, ownKey).map((entry) => entry.id)).toEqual([2, 1, 4, 3]);
    expect(compareProducts({ id: 1, name: "A" }, { id: 2, name: "A" })).toBeLessThan(0);
  });

  it("javobdagi `order` ustun — katalog uni bosib ketmaydi (javob 174 §1: katalogda `order` yo'q)", () => {
    const catalog = [
      { id: 7, name: "Rayhon" },
      { id: 6, name: "Tea" },
    ];
    const list = [row(7, "Zzz", 0, 9), row(6, "Aaa", 0, 1), row(9, "Boshqa", 0)];
    expect(orderProducts(list, catalog, ownKey).map((entry) => entry.id)).toEqual([6, 7, 9]);
  });

  it("javobda `order` yo'q — katalogniki; teng `order` da nom katalogdan (har ekranda bir xil o'rin)", () => {
    const catalog = [
      { id: 7, name: "Asal", order: 1 },
      { id: 6, name: "Bals" },
      { id: 5, name: "Choy" },
    ];
    const list = [row(5, "Aaa", 0), row(6, "Zzz", 0), row(7, "Yyy", 0)];
    expect(orderProducts(list, catalog, ownKey).map((entry) => entry.id)).toEqual([7, 6, 5]);
  });

  it("`order` faqat butun son bo'lsa o'qiladi", () => {
    expect(productOrderOf({ order: 3 })).toEqual({ order: 3 });
    expect(productOrderOf({ order: "4" })).toEqual({ order: 4 });
    expect(productOrderOf({})).toEqual({});
    expect(productOrderOf({ order: null })).toEqual({});
  });
});

describe("mergeProducts — ekran ro'yxati ∪ katalog", () => {
  const catalog = [
    { id: 1, name: "Asal", order: 1 },
    { id: 2, name: "Bals", order: 2 },
    { id: 3, name: "Choy", order: 3 },
  ];
  const fromCatalog = (product: { id: number; name: string; order?: number }): Row => ({ ...product, qty: 0 });

  it("katalogda bor, javobda yo'q mahsulot — nol yozuv; javob yozuvi ustun (son qo'shilmaydi)", () => {
    const merged = mergeProducts([row(3, "Choy (javob)", 5), row(9, "Katalogda yo'q", 2)], catalog, fromCatalog, ownKey);
    expect(merged.map((entry) => [entry.id, entry.name, entry.qty])).toEqual([
      [1, "Asal", 0],
      [2, "Bals", 0],
      [3, "Choy (javob)", 5],
      [9, "Katalogda yo'q", 2],
    ]);
  });

  it("takror yozuv — birinchisi qoladi; kirish ro'yxati o'zgartirilmaydi", () => {
    const list = [row(2, "Bals", 4), row(2, "Bals ikkinchi", 7)];
    const merged = mergeProducts(list, null, fromCatalog, ownKey);
    expect(merged).toEqual([row(2, "Bals", 4)]);
    expect(list).toHaveLength(2);
  });

  it("katalog yopiq (`null`) — faqat o'z ro'yxati; ikkalasi bo'sh — bo'sh", () => {
    expect(mergeProducts([row(5, "Zira", 1, 2), row(4, "Asal", 1, 1)], null, fromCatalog, ownKey).map((entry) => entry.id)).toEqual([4, 5]);
    expect(mergeProducts([], null, fromCatalog, ownKey)).toEqual([]);
    expect(mergeProducts([], catalog, fromCatalog, ownKey).map((entry) => entry.qty)).toEqual([0, 0, 0]);
  });
});
