import { describe, expect, it } from "vitest";

import { trackedProductsOf } from "@/features/catalog/types";
import { mapItemRef } from "@/lib/item-ref";

import { closingMismatch, idleCourierSheet, idleCouriers, issueOf, planOnlyCouriers, sheetColumns } from "./issue";
import { mapIssuePlan, mapSalesSheet } from "./types";

/** Test server javobi shaklida (2026-11-20): Test Kuryer — qoldig'i bor, zakazlarga choy va bals yetmaydi. */
const PLAN = mapIssuePlan({
  date: "2026-11-20",
  products: [
    { id: 12, name_uz: "Shifo choy", count_unit: "piece", pieces_per_box: 1 },
    { id: 14, name_uz: "Alatoo bals", count_unit: "piece", pieces_per_box: 1 },
  ],
  couriers: [
    {
      courier: { id: 27, full_name: "Test Kuryer" },
      carried_orders: 5,
      new_orders: 2,
      on_hand: { "12": { qty: 9, pieces: 0, pieces_total: 9 }, "14": { qty: 2, pieces: 0, pieces_total: 2 } },
      pending: {},
      required: { "12": { qty: 17, pieces: 0, pieces_total: 17 }, "14": { qty: 3, pieces: 0, pieces_total: 3 } },
      to_issue: { "12": { qty: 8, pieces: 0, pieces_total: 8 }, "14": { qty: 1, pieces: 0, pieces_total: 1 } },
      issue_lines: [
        { item_id: 12, quantity: 8 },
        { item_id: 14, quantity: 1 },
      ],
    },
    { courier: { id: 40, full_name: "Bo'sh kuryer" }, new_orders: 3, to_issue: { "12": { qty: 2, pieces: 0 } } },
    { courier: { id: 41, full_name: "Zakazsiz" } },
  ],
  store: { location_id: 1 },
});

const SHEET = mapSalesSheet({
  products: [
    { id: 12, name_uz: "Shifo choy", count_unit: "piece", pieces_per_box: 1 },
    { id: 14, name_uz: "Alatoo bals", count_unit: "piece", pieces_per_box: 1 },
  ],
  couriers: [{ courier: { id: 27, full_name: "Test Kuryer" }, closing: { "12": { qty: 9, pieces: 0, pieces_total: 9 }, "14": { qty: 2, pieces: 0, pieces_total: 2 } } }],
});

describe("bugungi berish — Sotuv jadvalida (egasi, 2026-11-20)", () => {
  it("kuryer qatori rejadan; rejada yo'q yoki reja kelmagan — `null`", () => {
    expect(issueOf(PLAN, 27)?.toIssue).toEqual({ "12": { qty: 8, pieces: 0, piecesTotal: 8 }, "14": { qty: 1, pieces: 0, piecesTotal: 1 } });
    expect(issueOf(PLAN, 99)).toBeNull();
    expect(issueOf(null, 27)).toBeNull();
  });

  it("jadvalda yo'q, lekin zakazi yoki berilishi kerak moli bor kuryer — alohida; zakazsiz va bo'sh kuryer — yo'q", () => {
    expect(planOnlyCouriers(PLAN, SHEET).map((row) => row.courier.id)).toEqual([40]);
    expect(planOnlyCouriers(null, SHEET)).toEqual([]);
    // Bo'sh blok: mahsulot qatorlari nol, pul noma'lum («—»).
    expect(idleCourierSheet({ id: 40, fullName: "Bo'sh kuryer" })).toMatchObject({ closing: {}, cash: null, fee: null, handoverDue: null, days: [] });
  });

  it("hujjat 104: jadvalda yo'q hamma o'z kuryeri — avval rejadagilar, keyin qolganlar nom bo'yicha, takrorsiz", () => {
    const own = [
      { id: 27, fullName: "Test Kuryer" },
      { id: 52, fullName: "Zafar" },
      { id: 40, fullName: "Bo'sh kuryer" },
      { id: 51, fullName: "Anvar" },
    ];
    expect(idleCouriers(PLAN, SHEET, own).map((courier) => courier.id)).toEqual([40, 51, 52]);
    expect(idleCouriers(null, SHEET, own).map((courier) => courier.id)).toEqual([51, 40, 52]);
    expect(idleCouriers(PLAN, SHEET, [])).toEqual([{ id: 40, fullName: "Bo'sh kuryer" }]);
  });

  it("«Qolgan» = skladdagi qoldiq — mos bo'lsa jim; farq bo'lsa mahsulot bo'yicha ochiq", () => {
    const products = SHEET.products;
    expect(closingMismatch(SHEET.couriers[0]!.closing, issueOf(PLAN, 27)!.onHand, products)).toEqual([]);
    const drift = closingMismatch({ "12": { qty: 9, pieces: 0, piecesTotal: 9 } }, issueOf(PLAN, 27)!.onHand, products);
    expect(drift.map((row) => [row.product.id, row.closing, row.onHand])).toEqual([[14, { qty: 0, pieces: 0 }, { qty: 2, pieces: 0, piecesTotal: 2 }]]);
  });
});

describe("jadval ustunlari — nazoratdagi hamma mahsulot, yagona tartib (egasi, 2026-12-04)", () => {
  const ids = (products: ReadonlyArray<{ id: number }>) => products.map((product) => product.id);
  const items = [
    mapItemRef({ id: 14, name: "Alatoo bals", unit_label: "dona", count_unit: "piece", stock_unit: "piece", pieces_per_box: 9 }),
    mapItemRef({ id: 30, name: "Vanna uchun", unit_label: "karobka", stock_unit: "box", pieces_per_box: 6 }),
  ];
  const catalog = trackedProductsOf([
    { id: 30, name: "Vanna uchun", unit_label: "karobka", stock_unit: "box", pieces_per_box: 6, order: 3, stock_tracking: true },
    { id: 12, name_uz: "Shifo choy", order: 1, stock_tracking: true },
    { id: 14, name_uz: "Alatoo bals", order: 2, stock_tracking: true },
    { id: 50, name_uz: "Zaytun moyi", order: 4, stock_tracking: true },
  ]);

  it("bugun (2026-11-21): jadval, reja va sklad mahsulotlari — takrorsiz; katalogsiz tartib — `order`, keyin nom", () => {
    const fresh = mapSalesSheet({ products: [] });
    // Nom — o'zbek alifbosida («Sh» — alohida harf, «Z» dan keyin).
    expect(ids(sheetColumns(fresh.products, null, { plan: PLAN, items }))).toEqual([14, 30, 12]);
    expect(ids(sheetColumns(SHEET.products, null, { plan: null, items }))).toEqual([14, 30, 12]);
    expect(sheetColumns([], null, { plan: null, items: [] })).toEqual([]);
    expect(ids(sheetColumns(SHEET.products, null, null))).toEqual([14, 12]);
    // Server `order` bersa — o'sha tartib; `order` siz sklad mahsuloti oxirida.
    const ordered = mapSalesSheet({
      products: [
        { id: 12, name_uz: "Shifo choy", order: 1 },
        { id: 14, name_uz: "Alatoo bals", order: 2 },
      ],
    });
    expect(ids(sheetColumns(ordered.products, null, { plan: null, items }))).toEqual([12, 14, 30]);
  });

  it("katalog bilan har kun bir xil ustunlar: harakatsiz mahsulot — nol ustun, tartib katalogniki", () => {
    expect(ids(sheetColumns(SHEET.products, catalog, null))).toEqual([12, 14, 30, 50]);
    expect(ids(sheetColumns([], catalog, null))).toEqual([12, 14, 30, 50]);
    expect(ids(sheetColumns(SHEET.products.slice(1), catalog, { plan: PLAN, items }))).toEqual([12, 14, 30, 50]);
  });

  it("javobdagi mahsulot ustun (birligi shu javobniki); katalog va sklad mahsuloti sklad birligida ustun bo'ladi", () => {
    const columns = sheetColumns(SHEET.products.slice(0, 1), catalog, null);
    expect(columns.find((product) => product.id === 12)).toBe(SHEET.products[0]);
    expect(columns.find((product) => product.id === 30)).toEqual({
      id: 30,
      name: "Vanna uchun",
      unitLabel: "karobka",
      countsInDona: false,
      piecesPerBox: 6,
      order: 3,
      stockUnit: "box",
    });
    const today = sheetColumns(SHEET.products.slice(0, 1), null, { plan: null, items });
    const [bals, vanna] = [14, 30].map((id) => today.find((product) => product.id === id));
    expect(bals).toEqual({ id: 14, name: "Alatoo bals", unitLabel: "dona", countsInDona: true, piecesPerBox: 9, stockUnit: "piece" });
    expect(vanna).toEqual({ id: 30, name: "Vanna uchun", unitLabel: "karobka", countsInDona: false, piecesPerBox: 6, stockUnit: "box" });
  });
});
