import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api-client";

import { filialBadges, hubCardView, moneyText, ownChainNotStarted } from "./display";
import { handoverErrors, handoverFailure, reportErrorText } from "./handover";
import { DRILL_KINDS, drillParams, drillTarget, filialExcelName, isCurrentStateKind, isDrillKind } from "./links";
import { parseFilialNames, serializeFilialNames, shownFilialName, withFilialName } from "./names";
import { ordersExportErrorText, ordersExportName, ordersExportParams } from "./orders-export";
import { hasOwnChain, mapFilialDetail, mapFilialReport, mapHandoverResult } from "./types";

const apiError = (status: number, data: unknown, code?: string) => new ApiError("Server matni", status, data, code);

const OWN = { id: 7, name: "Toshkent 1", code: "TSH1", is_hub: false, orders_source: "upload", settlement: "own", auto_confirm: true, since: "2026-12-08" };
const HUB = { id: 1, name: "Qo'qon 1", code: "QQN1", is_hub: true, orders_source: "crm", settlement: "hub", auto_confirm: false, since: null };

describe("hisobot JSON (187 §3)", () => {
  const report = mapFilialReport({
    date_from: "2026-12-01",
    date_to: "2026-12-05",
    filials: [
      {
        filial: HUB,
        orders: { received: 40, incoming: 2, on_road: 5, in_review: 1, delivered: 30, refused: 2 },
        addresses: { delivered_orders: 30, extra_addresses_total: 3, refused_addresses: 1, addresses_total: 34 },
        money: { sales_amount: 9_000_000, online_amount: 500_000, card_amount: 100_000, discount_amount: 0, due_amount: 8_500_000, opening_debt: null, due_total: null, handed_over: null, closing_debt: null },
        last_import: null,
      },
      { filial: OWN, orders: {}, addresses: {}, money: { opening_debt: 0, due_total: 120_000, handed_over: 0, closing_debt: 120_000 }, last_import: { id: 3, file_name: "dec.xlsx", created: 12, at: "2026-12-05T08:00:00Z" } },
      // `filial` siz karta — bosib bo'lmaydi, tashlanadi.
      { orders: { received: 1 } },
    ],
    hub_settlement: { filial_ids: [1, "x"], opening_debt: 10, due_amount: 20, due_total: 30, handed_over: 5, closing_debt: 25, since: "2026-11-21" },
    totals: { orders: { received: 41 } },
  });

  it("kartalar server tartibida, filialsiz karta tashlanadi", () => {
    expect(report.filials.map((card) => card.filial.id)).toEqual([1, 7]);
    expect(report.filials[0]!.filial).toMatchObject({ isHub: true, settlement: "hub", autoConfirm: false, ordersSource: "crm" });
    expect(report.filials[1]!.filial).toMatchObject({ settlement: "own", autoConfirm: true, ordersSource: "upload", since: "2026-12-08" });
  });

  it("server bermagan son — `null` (0 deb taxmin qilinmaydi)", () => {
    const own = report.filials[1]!;
    expect(own.orders.received).toBeNull();
    expect(own.money.salesAmount).toBeNull();
    expect(own.money.closingDebt).toBe(120_000);
    expect(report.filials[0]!.money.closingDebt).toBeNull();
    expect(report.totals.orders.received).toBe(41);
    expect(report.totals.orders.delivered).toBeNull();
  });

  it("oxirgi yuklash: `null` — hech narsa; bor bo'lsa fayl nomi", () => {
    expect(report.filials[0]!.lastImport).toBeNull();
    expect(report.filials[1]!.lastImport).toMatchObject({ id: 3, fileName: "dec.xlsx", created: 12 });
  });

  it("hub zanjiri: noto'g'ri id tashlanadi, qarz serverniki", () => {
    expect(report.hubSettlement).toMatchObject({ filialIds: [1], closingDebt: 25, since: "2026-11-21" });
  });

  it("qarz katagi faqat `own` filialda va server son bergan bo'lsa", () => {
    expect(hasOwnChain(report.filials[0]!)).toBe(false);
    expect(hasOwnChain(report.filials[1]!)).toBe(true);
  });

  it("bo'sh javob yiqitmaydi", () => {
    expect(mapFilialReport(null)).toMatchObject({ filials: [], hubSettlement: null });
  });

  it("eski server (216 gacha) — logistika kalitlari yo'q: `null` / `[]`", () => {
    expect(report.filials[0]).toMatchObject({ logistics: null, centerIds: [], logisticsSettlement: null });
  });
});

describe("216: bitta karta = bitta logistika", () => {
  const report = mapFilialReport({
    date_from: "2026-12-05",
    date_to: "2026-12-05",
    filials: [
      {
        filial: { ...HUB, id: 2 },
        orders: { received: 15, on_road: 3 },
        money: { sales_amount: 390_000, pending_sales_amount: 90_000, due_amount: 390_000, closing_debt: null },
        logistics: true,
        center_ids: [2, 3, "x", 6],
        logistics_settlement: { logistics: { id: 2, name: "Qo'qon 1" }, opening_debt: 0, due_amount: 300_000, due_total: 300_000, handed_over: 0, closing_debt: 300_000, chain_since: "2026-11-21" },
      },
      { filial: { ...OWN, id: 4 }, logistics: false, center_ids: [4], logistics_settlement: null },
      { filial: { ...HUB, id: 7, is_hub: false }, orders: { received: 0 }, logistics: true, center_ids: [7], logistics_settlement: null },
    ],
  });

  it("markazlar, logistika belgisi va logist Kassasi zanjiri serverdan", () => {
    expect(report.filials.map((card) => card.centerIds)).toEqual([[2, 3, 6], [4], [7]]);
    expect(report.filials.map((card) => card.logistics)).toEqual([true, false, true]);
    expect(report.filials[0]!.logisticsSettlement).toMatchObject({ logistics: { id: 2 }, dueAmount: 300_000, closingDebt: 300_000, chainSince: "2026-11-21" });
    expect(report.filials[2]!.logisticsSettlement).toBeNull();
  });

  it("nollik logistika kartasi ham chiziladi; «Topshirdim» faqat `own` da", () => {
    expect(report.filials[2]!.orders.received).toBe(0);
    expect(hasOwnChain(report.filials[0]!)).toBe(false);
  });

  it("«Batafsil» javobida ham `center_ids`", () => {
    const detail = mapFilialDetail({ filial: { ...HUB, id: 2 }, logistics: true, center_ids: [2, 3, 6] });
    expect(detail).toMatchObject({ logistics: true, centerIds: [2, 3, 6] });
  });
});

describe("filial sahifasi (178 A.3)", () => {
  it("kunlar, kuryerlar, mahsulotlar, topshirishlar", () => {
    const detail = mapFilialDetail({
      filial: OWN,
      date_from: "2026-12-01",
      date_to: "2026-12-02",
      days: [{ date: "2026-12-01", orders: { received: 3, delivered: 2, refused: 1 } }, { date: "bad" }],
      couriers: [{ courier: { id: 5, full_name: "Aziz" }, orders: { on_road: 1 } }, { courier: null }],
      products: [{ id: 9, name: "Choy", sold: { qty: 2, pieces: 1 } }, { name: "idsiz" }],
      refusal_reasons: [{ code: "not_taken", reason: "Mijoz olmadi", count: 2 }],
      handovers: [{ id: 4, date: "2026-12-02", amount: 50_000, by: { id: 2, full_name: "Bosh" }, can_delete: true }, { amount: 1 }],
    });
    expect(detail?.days.map((day) => day.date)).toEqual(["2026-12-01"]);
    expect(detail?.couriers[0]?.courier).toEqual({ id: 5, fullName: "Aziz" });
    expect(detail?.couriers[1]?.courier).toBeNull();
    expect(detail?.products).toHaveLength(1);
    expect(detail?.products[0]?.sold).toEqual({ qty: 2, pieces: 1 });
    expect(detail?.handovers).toHaveLength(1);
    expect(detail?.handovers[0]).toMatchObject({ amount: 50_000, canDelete: true });
  });

  it("filialsiz javob — `null`", () => {
    expect(mapFilialDetail({ days: [] })).toBeNull();
  });

  it("topshirish javobi: yozuv va yangi pul bloki", () => {
    expect(mapHandoverResult({ money: { closing_debt: 0 } })).toMatchObject({ handover: null, money: { closingDebt: 0 } });
  });
});

describe("son ostidagi zakazlar (187 §3 jadvali)", () => {
  const range = { dateFrom: "2026-12-01", dateTo: "2026-12-05" };
  it("har tur — aynan jadvaldagi parametrlar", () => {
    expect(drillParams("received", [7], range)).toEqual({ scope: "all", sales_filial: "7", date_field: "assigned", date_from: "2026-12-01", date_to: "2026-12-05" });
    expect(drillParams("incoming", [7], range)).toEqual({ scope: "incoming", review: "false", sales_filial: "7" });
    expect(drillParams("on_road", [7], range)).toEqual({ scope: "active", review: "false", sales_filial: "7" });
    expect(drillParams("in_review", [7], range)).toEqual({ scope: "all", review: "true", sales_filial: "7" });
    expect(drillParams("delivered", [7], range)).toEqual({ scope: "all", status: "delivered", date_field: "delivered", sales_filial: "7", date_from: "2026-12-01", date_to: "2026-12-05" });
    expect(drillParams("refused", [7], range)).toEqual({ scope: "all", status: "cancelled", date_field: "report", sales_filial: "7", date_from: "2026-12-01", date_to: "2026-12-05" });
  });

  it("216: logistika kartasi — hamma markazi bilan (`sales_filial=2,3,6`), kartadagi son bilan teng", () => {
    expect(drillParams("on_road", [2, 3, 6], range)).toEqual({ scope: "active", review: "false", sales_filial: "2,3,6" });
    expect(drillTarget({ filial: { id: 2 }, centerIds: [2, 3, 6] })).toEqual({ filialId: 2, salesFilialIds: [2, 3, 6] });
    // Eski server `center_ids` bermasa — kartaning o'zi.
    expect(drillTarget({ filial: { id: 7 }, centerIds: [] })).toEqual({ filialId: 7, salesFilialIds: [7] });
  });

  it("hozirgi holat sonlari davrga bog'liq emas", () => {
    expect(DRILL_KINDS.filter(isCurrentStateKind)).toEqual(["incoming", "on_road", "in_review"]);
    expect(isDrillKind("refused")).toBe(true);
    expect(isDrillKind("cash")).toBe(false);
  });

  it("Excel nomi zaxirasi (187 §8)", () => {
    expect(filialExcelName({ id: 7, code: "TSH1" }, range)).toBe("filial_TSH1_2026-12-01_2026-12-05.xlsx");
    expect(filialExcelName({ id: 7, code: " " }, { dateFrom: "2026-12-03", dateTo: "2026-12-03" })).toBe("filial_7_2026-12-03.xlsx");
  });
});

describe("«Topshirdim» (187 §5)", () => {
  const context = { today: "2026-12-05", since: "2026-12-01" };
  it("forma: kelajak, `since` dan oldin, summa, izoh", () => {
    expect(handoverErrors({ date: "2026-12-05", amount: 100, note: "" }, context)).toEqual({});
    expect(handoverErrors({ date: "2026-12-06", amount: 100, note: "" }, context).date).toBeTruthy();
    expect(handoverErrors({ date: "2026-11-30", amount: 100, note: "" }, context).date).toBeTruthy();
    expect(handoverErrors({ date: "2026-12-05", amount: 0, note: "" }, context).amount).toBeTruthy();
    expect(handoverErrors({ date: "2026-12-05", amount: 1, note: "x".repeat(256) }, context).note).toBeTruthy();
  });

  it("server kodlari: sana xatosi maydon ostida, boshqasi umumiy matn", () => {
    expect(handoverFailure(apiError(400, { code: "date_in_future" }, "date_in_future"), "x")).toMatchObject({ message: null, fields: { date: expect.any(String) } });
    expect(handoverFailure(apiError(409, { code: "settlement_hub" }, "settlement_hub"), "x").message).toContain("logist Kassasi");
    expect(handoverFailure(apiError(404, { code: "not_found" }, "not_found"), "x").stale).toBe(true);
    expect(handoverFailure(apiError(400, { code: "validation_error", fields: { amount: ["Musbat bo'lsin"] } }, "validation_error"), "x").fields).toEqual({ amount: "Musbat bo'lsin" });
  });

  it("hisobot xatolari: tanilgan kod — matn, notanish — `null`", () => {
    expect(reportErrorText(apiError(400, {}, "range_too_long"))).toContain("93");
    expect(reportErrorText(apiError(500, {}, "boom"))).toBeNull();
  });
});

describe("filialning o'z ekranidagi nomi", () => {
  const filial = { id: 7, name: "Toshkent 1" };
  it("qo'yish, rasmiy nomga qaytarish va o'chirish", () => {
    const named = withFilialName({}, filial, "  T1 — Chilonzor ");
    expect(named).toEqual({ "7": "T1 — Chilonzor" });
    expect(shownFilialName(named, filial)).toEqual({ name: "T1 — Chilonzor", official: "Toshkent 1" });
    expect(withFilialName(named, filial, "Toshkent 1")).toEqual({});
    expect(withFilialName(named, filial, "")).toEqual({});
    expect(shownFilialName({}, filial)).toEqual({ name: "Toshkent 1", official: null });
  });

  it("saqlangan qiymat: buzuq JSON va noto'g'ri kalitlar tashlanadi", () => {
    expect(parseFilialNames(serializeFilialNames({ "7": "T1" }))).toEqual({ "7": "T1" });
    expect(parseFilialNames('{"x":"a","8":5,"9":" B "}')).toEqual({ "9": "B" });
    expect(parseFilialNames("{bad")).toEqual({});
    expect(parseFilialNames(undefined)).toEqual({});
  });
});

describe("ko'rinish yordamchilari", () => {
  it("bo'sh qiymat — tire, pul — so'm", () => {
    expect(moneyText(null)).toBe("—");
    expect(moneyText(1000)).toContain("1");
  });

  it("belgilar va zanjir holati", () => {
    const own = mapFilialReport({ filials: [{ filial: OWN }] }).filials[0]!.filial;
    expect(filialBadges(own).length).toBeGreaterThan(0);
    expect(ownChainNotStarted({ settlement: "own", since: null })).toBe(true);
    expect(ownChainNotStarted({ settlement: "own", since: "2026-12-08" })).toBe(false);
    expect(ownChainNotStarted({ settlement: "hub", since: null })).toBe(false);
  });
});

describe("javob 197: yuklashlar, bekor qilingan «Topshirdim», shoshilinch", () => {
  const IMPORT_JSON = {
    id: 31,
    file_name: " dec.xlsx ",
    rows_total: 12,
    created: 10,
    skipped: 2,
    total_amount: 4_200_000,
    at: "2026-12-05T08:00:00Z",
    by: { id: 4, full_name: "Bosh kuryer" },
    committed_at: "2026-12-05T08:05:00Z",
    delivery_date: "2026-12-06",
    undone: true,
  };

  it("A11: `last_import` va `imports[]` to'liq shakli; idsiz element tashlanadi", () => {
    const report = mapFilialReport({ filials: [{ filial: OWN, last_import: IMPORT_JSON }] });
    expect(report.filials[0]!.lastImport).toMatchObject({
      id: 31,
      fileName: "dec.xlsx",
      rowsTotal: 12,
      created: 10,
      skipped: 2,
      totalAmount: 4_200_000,
      by: { id: 4, fullName: "Bosh kuryer" },
      deliveryDate: "2026-12-06",
      undone: true,
    });
    expect(report.filials[0]!.lastImport?.committedAt).toBeInstanceOf(Date);
    const detail = mapFilialDetail({ filial: OWN, imports: [IMPORT_JSON, { file_name: "idsiz.xlsx" }] });
    expect(detail?.imports.map((item) => item.id)).toEqual([31]);
  });

  it("A11: eski shakl (`id, file_name, created, at`) — yangi kalitlar `null`/`false`", () => {
    const old = mapFilialReport({ filials: [{ filial: OWN, last_import: { id: 3, file_name: "a.xlsx", created: 1, at: null } }] });
    expect(old.filials[0]!.lastImport).toEqual({
      id: 3,
      fileName: "a.xlsx",
      rowsTotal: null,
      created: 1,
      skipped: null,
      totalAmount: null,
      at: null,
      by: null,
      committedAt: null,
      deliveryDate: null,
      undone: false,
    });
  });

  it("B5: bekor qilingan yozuv qoladi, bekor qilish tugmasi yo'q", () => {
    const detail = mapFilialDetail({
      filial: OWN,
      handovers: [
        { id: 4, date: "2026-12-02", amount: 50_000, can_delete: true, cancelled: true, cancelled_at: "2026-12-02T10:00:00Z" },
        { id: 5, date: "2026-12-02", amount: 70_000, can_delete: true },
      ],
    });
    expect(detail?.handovers[0]).toMatchObject({ id: 4, cancelled: true, canDelete: false });
    expect(detail?.handovers[0]?.cancelledAt).toBeInstanceOf(Date);
    expect(detail?.handovers[1]).toMatchObject({ id: 5, cancelled: false, cancelledAt: null, canDelete: true });
  });

  it("H8: `orders.urgent` — kartada va jamida; kalit kelmasa `null`", () => {
    const report = mapFilialReport({
      filials: [{ filial: OWN, orders: { urgent: 2 } }, { filial: HUB, orders: {} }],
      totals: { orders: { urgent: 2 } },
    });
    expect(report.filials.map((card) => card.orders.urgent)).toEqual([2, null]);
    expect(report.totals.orders.urgent).toBe(2);
  });
});

describe("hujjat 190: «Yo'lda qolganlar» va zakazlar Excel'i", () => {
  it("`orders.undelivered` — server soni; kalit kelmasa `null`", () => {
    const report = mapFilialReport({
      filials: [{ filial: OWN, orders: { undelivered: 14 } }, { filial: HUB, orders: {} }],
      totals: { orders: { undelivered: 14 } },
    });
    expect(report.filials.map((card) => card.orders.undelivered)).toEqual([14, null]);
    expect(report.totals.orders.undelivered).toBe(14);
    expect(mapFilialDetail({ filial: OWN, orders: { undelivered: 3 } })?.orders.undelivered).toBe(3);
  });

  it("hub zanjiri: ayirilgan karta va `card_in_due` (190 §2) — kelmasa `null`", () => {
    const hub = mapFilialReport({ hub_settlement: { online_manual_deducted: 30_000, card_in_due: false } }).hubSettlement;
    expect(hub).toMatchObject({ onlineManualDeducted: 30_000, cardInDue: false });
    expect(mapFilialReport({ hub_settlement: {} }).hubSettlement).toMatchObject({
      onlineManual: null,
      onlineManualDeducted: null,
      cardInDue: null,
      cardIncludedFrom: null,
    });
  });

  it("192 §3.5: karta qatorlari — kesim kuni faqat `card_included_from` dan", () => {
    const hub = mapFilialReport({
      hub_settlement: {
        online_manual: 150_000,
        online_manual_deducted: 50_000,
        card_in_due: false,
        card_included_from: "2026-12-07",
        since: "2026-11-21",
      },
    }).hubSettlement;
    expect(hub).toMatchObject({ onlineManual: 150_000, onlineManualDeducted: 50_000, cardIncludedFrom: "2026-12-07" });
    const view = hubCardView(hub!);
    expect(view.card).toEqual({ value: 150_000, note: "07.12.2026 dan sotuv ichida" });
    expect(view.deducted).toEqual({ value: 50_000, note: "07.12.2026 gacha bo'lgan kunlar" });
    expect(view.footnote).toContain("07.12.2026");
    // `card_in_due: false` yolg'iz ham qatorni ochadi; kun kelmasa — izohsiz (sayt kun o'ylamaydi).
    const onlyFlag = hubCardView({ onlineManual: null, onlineManualDeducted: null, cardInDue: false, cardIncludedFrom: null });
    expect(onlyFlag).toEqual({ card: null, deducted: { value: null, note: null }, footnote: null });
    // Hammasi sotuv ichida — ayirilgan qator yo'q.
    const inDue = hubCardView({ onlineManual: 20_000, onlineManualDeducted: 0, cardInDue: true, cardIncludedFrom: "2026-12-05" });
    expect(inDue).toEqual({ card: { value: 20_000, note: "sotuv ichida" }, deducted: null, footnote: null });
  });

  const range = { dateFrom: "2026-12-01", dateTo: "2026-12-05" };
  const filials = [
    { id: 2, code: "Q2" },
    { id: 3, code: "" },
  ];

  it("`received` — davr bilan; `undelivered` — sanasiz (faqat hozir)", () => {
    expect(ordersExportParams("received", filials, false, range)).toEqual({
      kind: "received",
      sales_filial: "2,3",
      date_from: "2026-12-01",
      date_to: "2026-12-05",
    });
    const undelivered = ordersExportParams("undelivered", [filials[0]!], false, range);
    expect(undelivered).toEqual({ kind: "undelivered", sales_filial: "2" });
    expect(undelivered).not.toHaveProperty("date");
    expect(undelivered).not.toHaveProperty("date_from");
  });

  it("hamma karta tanlangan — `sales_filial` yuborilmaydi", () => {
    expect(ordersExportParams("received", filials, true, range).sales_filial).toBeNull();
  });

  it("fayl nomi zaxirasi", () => {
    expect(ordersExportName("received", filials, range, "2026-12-05")).toBe("tushgan_Q2-3_2026-12-01_2026-12-05.xlsx");
    expect(ordersExportName("received", filials, { dateFrom: "2026-12-05", dateTo: "2026-12-05" }, "2026-12-05")).toBe(
      "tushgan_Q2-3_2026-12-05.xlsx",
    );
    expect(ordersExportName("undelivered", [filials[0]!], range, "2026-12-05")).toBe("yolda_Q2_2026-12-05.xlsx");
  });

  it("xato kodlari — matn; notanish — `null`", () => {
    expect(ordersExportErrorText(apiError(400, {}, "bad_kind"))).toContain("Ro'yxat turi");
    expect(ordersExportErrorText(apiError(404, { fields: { sales_filial: [9] } }, "filial_not_found"))).toContain("filial");
    expect(ordersExportErrorText(apiError(403, {}, "permission_denied"))).toContain("dopusk");
    expect(ordersExportErrorText(apiError(500, {}, "boom"))).toBeNull();
  });
});
