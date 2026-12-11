import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { trackedProductsOf } from "@/features/catalog/types";
import { api, ApiError } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api-constants";
import { createAttemptKey } from "@/lib/attempt-key";

import { addCashReceipt, courierFeeBody, receiptSignature, saveCourierFee } from "./api";
import { cashErrorText, entryTarget, logisticsChoiceOf, mapCourierCash, receiptLogistics } from "./cash";
import { cashSplit, receiptTarget } from "./cash-view";
import { SalesSheetBody } from "./components/sales-sheet-view";
import { feeEntry, feeErrorText, feeLogistics, feeNoteOf } from "./fee";
import { filialProductIds, ownFilialCash, toFilialSheet } from "./filial-view";
import { salesSheetTelegram } from "./telegram";
import { mapSalesSheet } from "./types";

afterEach(() => {
  vi.restoreAllMocks();
});

/** Id lar test va prodda boshqa (234-A) — testda ham faqat javobdan olinadi. */
const QOQON = { id: 2, name: "TEST Qoqon" };
const ALATO = { id: 5, name: "TEST Alato" };
const DAY = { dateFrom: "2026-12-11", dateTo: "2026-12-11" };
const TEXTS = { fallback: "Pulni yozib bo'lmadi", forbidden: "Bu kuryer sizga biriktirilmagan" };

/** 234-A §3.2 dagi shakl — bitta filial qatori. */
const part = (logistics: { id: number; name: string }, due: number, received: number, closing: number) => ({
  logistics,
  sales_amount: due,
  cash_amount: due,
  card_amount: 0,
  online_amount: 0,
  online_system: 0,
  online_manual: 0,
  discount_system: 0,
  discount_manual: 0,
  discount_amount: 0,
  fee_amount: 0,
  fee_deducted: 0,
  opening_debt: 0,
  due_amount: due,
  due_total: due,
  received,
  closing_debt: closing,
});

/** 234 §1 misoli: Qo'qon 1 — 2 200 000 dan 2 000 000 olindi, Alato — 850 000 to'liq. */
const SPLIT_CASH = {
  sales_amount: 4_000_000,
  due_total: 3_050_000,
  received: 2_850_000,
  closing_debt: 200_000,
  discount_manual: 0,
  online_manual: 0,
  logistics_choices: [ALATO],
  by_logistics: [part(QOQON, 2_200_000, 2_000_000, 200_000), part(ALATO, 850_000, 850_000, 0)],
  receipts: [{ id: 24, amount: 850_000, at: "2026-12-11T12:00:00+05:00", logistics: ALATO, can_delete: true }],
};

/** «Hammasi» — filtrsiz javob (234-A §3.2). */
const ALL_RAW = {
  date_from: DAY.dateFrom,
  date_to: DAY.dateTo,
  products: [{ id: 3, name_uz: "Choy", unit_label: "dona", count_unit: "piece", pieces_per_box: 1 }],
  cash_logistics: null,
  couriers: [
    {
      courier: { id: 28, full_name: "TEST Kuryer" },
      sold: { "3": { qty: 5, pieces: 0 } },
      sales_amount: 4_000_000,
      fee: {
        amount: 300_000,
        note: "",
        logistics: null,
        by_logistics: [
          { logistics: QOQON, amount: 200_000, note: "" },
          { logistics: ALATO, amount: 100_000, note: "TEST izoh" },
        ],
      },
      cash: SPLIT_CASH,
      days: [{ date: DAY.dateFrom, cash: SPLIT_CASH }],
    },
  ],
  totals: { sales_amount: 4_000_000, cash: SPLIT_CASH },
};

/** Butun karta tanlangan (`sales_filial=5`) — pul Alatoniki (234-A §3.1). */
const FILIAL_RAW = {
  date_from: DAY.dateFrom,
  date_to: DAY.dateTo,
  products: ALL_RAW.products,
  filial_products: [3],
  cash_logistics: ALATO,
  not_by_sales_filial: ["opening", "issued", "given", "other", "closing"],
  couriers: [
    {
      courier: { id: 28, full_name: "TEST Kuryer" },
      sold: { "3": { qty: 2, pieces: 0 } },
      sales_amount: 1_000_000,
      online_amount: 150_000,
      fee: { amount: 100_000, note: "", logistics: ALATO, by_logistics: [{ logistics: ALATO, amount: 100_000, note: "" }] },
      cash: {
        sales_amount: 1_000_000,
        online_amount: 150_000,
        online_system: 100_000,
        online_manual: 50_000,
        discount_manual: 0,
        due_total: 750_000,
        received: 0,
        closing_debt: 750_000,
      },
    },
  ],
  totals: { sales_amount: 1_000_000, online_amount: 150_000, cash: { online_amount: 150_000, online_system: 100_000, due_total: 750_000, received: 0, closing_debt: 750_000 } },
};

const CHOICE_ERROR = new ApiError(
  "Validation error",
  400,
  {
    code: "validation_error",
    detail: "Kuryer shu kuni bir nechta logistika zakazini yetkazgan — qaysi logistika ekanini tanlang",
    fields: { logistics_id: ["Majburiy"], logistics: [QOQON, ALATO] },
  },
  "validation_error",
);

const html = (props: Parameters<typeof SalesSheetBody>[0]) =>
  renderToStaticMarkup(createElement(QueryClientProvider, { client: new QueryClient() }, createElement(SalesSheetBody, props)));

describe("javob 234-A: o'qish — kalit bo'lsagina", () => {
  it("`cash_logistics`: obyekt — filial; `null` yoki kalit yo'q — `null` (hozirgidek)", () => {
    expect(mapSalesSheet(FILIAL_RAW).cashLogistics).toEqual(ALATO);
    expect(mapSalesSheet(ALL_RAW).cashLogistics).toBeNull();
    expect(mapSalesSheet({ ...ALL_RAW, cash_logistics: undefined }).cashLogistics).toBeNull();
  });

  it("`cash.by_logistics` — kuryerda, `days[]` da va `totals` da; hamma maydon serverdagidek", () => {
    const sheet = mapSalesSheet(ALL_RAW);
    for (const cash of [sheet.couriers[0]?.cash, sheet.couriers[0]?.days[0]?.cash, sheet.totals.cash]) {
      expect(cash?.byLogistics.map((item) => item.logistics)).toEqual([QOQON, ALATO]);
    }
    expect(sheet.couriers[0]?.cash?.byLogistics[0]).toEqual({
      logistics: QOQON,
      salesAmount: 2_200_000,
      cashAmount: 2_200_000,
      cardAmount: 0,
      onlineAmount: 0,
      onlineSystem: 0,
      onlineManual: 0,
      discountSystem: 0,
      discountManual: 0,
      discountAmount: 0,
      feeAmount: 0,
      feeDeducted: 0,
      openingDebt: 0,
      dueAmount: 2_200_000,
      dueTotal: 2_200_000,
      received: 2_000_000,
      closingDebt: 200_000,
    });
  });

  it("kalit yo'q (kesimdan oldin, kesim o'chiq) — `[]`; filialsiz va takror qator tashlanadi", () => {
    expect(mapCourierCash({ due_total: 10 }).byLogistics).toEqual([]);
    const parsed = mapCourierCash({ by_logistics: [{ due_total: 1 }, part(ALATO, 1, 0, 1), part(ALATO, 2, 0, 2)] });
    expect(parsed.byLogistics.map((item) => item.dueTotal)).toEqual([1]);
  });

  it("xizmat: `logistics` va `by_logistics` kalit bo'lsagina; «Oldim» yozuvida filial", () => {
    const sheet = mapSalesSheet(ALL_RAW);
    expect(sheet.couriers[0]?.fee).toEqual({
      amount: 300_000,
      note: "",
      logistics: null,
      byLogistics: [
        { logistics: QOQON, amount: 200_000, note: null },
        { logistics: ALATO, amount: 100_000, note: "TEST izoh" },
      ],
    });
    // Eski javob — shakl o'zgarmaydi.
    expect(mapSalesSheet({ couriers: [{ courier: { id: 1 }, fee: { amount: 5, note: "" } }] }).couriers[0]?.fee).toEqual({ amount: 5, note: "" });
    expect(sheet.couriers[0]?.cash?.receipts[0]?.logistics).toEqual(ALATO);
    expect(mapCourierCash({ receipts: [{ id: 1, amount: 1 }] }).receipts[0]).not.toHaveProperty("logistics");
  });
});

describe("javob 234-A §3.1: filial tanlangan jadval", () => {
  it("pul shu filialniki faqat `cash_logistics` bilan va pul kaliti «bo'linmaydi»da bo'lmasa", () => {
    const sheet = mapSalesSheet(FILIAL_RAW);
    expect(ownFilialCash(sheet)).toEqual(ALATO);
    expect(ownFilialCash({ ...sheet, cashLogistics: null })).toBeNull();
    expect(ownFilialCash({ ...sheet, notSplit: { all: false, keys: ["closing", "fee"] } })).toBeNull();
    expect(ownFilialCash({ ...sheet, notSplit: { all: false, keys: ["cash.received"] } })).toBeNull();
    expect(ownFilialCash({ ...sheet, notSplit: { all: true, keys: [] } })).toBeNull();
    expect(ownFilialCash({ ...sheet, notSplit: null })).toEqual(ALATO);
  });

  it("onlayn — serverniki (tizim + shu filialga qo'lda yozilgan Click); `cash_logistics` siz — avvalgidek faqat tizimdagi", () => {
    const own = toFilialSheet(mapSalesSheet(FILIAL_RAW)).sheet;
    expect(own.couriers[0]?.onlineAmount).toBe(150_000);
    expect(own.totals.cash?.onlineAmount).toBe(150_000);
    const shared = toFilialSheet(mapSalesSheet({ ...FILIAL_RAW, cash_logistics: null })).sheet;
    expect(shared.couriers[0]?.onlineAmount).toBe(100_000);
  });

  it("maydon tanlovsiz shu filial yozuvi: summa — javobdagi, `logistics_id` — `cash_logistics.id`", () => {
    const target = entryTarget({ choices: [QOQON, ALATO], chosenId: null, entry: null, total: 100_000, fixed: ALATO });
    expect(target).toEqual({ multi: false, chosen: ALATO, saved: 100_000, draftKey: "logistics-5" });
  });

  it("ekran: «umumiy» yo'q, xizmat/skidka/Click maydonlari va «Oldim» ochiq; izohda — pul filialniki", () => {
    const shown = toFilialSheet(mapSalesSheet(FILIAL_RAW));
    const out = html({
      sheet: shown.sheet,
      range: DAY,
      onOpenDay: () => undefined,
      canAccept: true,
      catalog: trackedProductsOf(ALL_RAW.products.map((item) => ({ ...item, stock_tracking: true }))),
      filial: { salesFilial: "5", hiddenCouriers: 0 },
    });
    expect(out).not.toContain(">umumiy</span>");
    expect(out).toContain("TEST Kuryer: pul oldim");
    expect(out).toContain("Kuryer xizmati (qo&#x27;lda)");
    expect(out.match(/<input/g)?.length).toBe(3);
    expect(out).toContain("shu filialga yoziladi");
    // `cash_logistics` siz — avvalgidek faqat ko'rish.
    const old = toFilialSheet(mapSalesSheet({ ...FILIAL_RAW, cash_logistics: null }));
    const before = html({ sheet: old.sheet, range: DAY, onOpenDay: () => undefined, canAccept: true, filial: { salesFilial: "5", hiddenCouriers: 0 } });
    expect(before).toContain(">umumiy</span>");
    expect(before).not.toContain("<input");
    expect(before).not.toContain("pul oldim");
  });

  it("Telegram: filial puli alohida bo'lsa «Topshirishi kerak · Topshirdi» qaytadi", () => {
    const sheet = toFilialSheet(mapSalesSheet(FILIAL_RAW)).sheet;
    const input = { title: "", range: DAY, products: sheet.products, couriers: sheet.couriers, totals: sheet.totals, regions: null, filial: "TEST Alato" };
    expect(salesSheetTelegram({ ...input, ownCash: true })).toContain("Topshirishi kerak: 750 000");
    expect(salesSheetTelegram(input)).not.toContain("Topshirishi kerak");
  });
});

describe("javob 234-A §2: yozish — `logistics_id`", () => {
  it("xizmat tanasi: filial bilan o'chirish — `amount: 0`; filialsiz — avvalgidek `null`", () => {
    const base = { courierId: 28, date: "2026-12-11", note: " ", amount: null };
    expect(courierFeeBody({ ...base, logisticsId: null })).toEqual({ courier_id: 28, date: "2026-12-11", note: "", amount: null });
    expect(courierFeeBody({ ...base, logisticsId: 5 })).toEqual({ courier_id: 28, date: "2026-12-11", note: "", amount: 0, logistics_id: 5 });
    expect(courierFeeBody({ ...base, amount: 100_000, logisticsId: 5 })).toMatchObject({ amount: 100_000, logistics_id: 5 });
  });

  it("xizmat tanlovi: `by_logistics`, `400` ro'yxati va yozilgan xizmat filiallari; `logistics_choices` emas", () => {
    const sheet = mapSalesSheet(ALL_RAW);
    const courier = sheet.couriers[0]!;
    expect(feeLogistics(courier.cash, courier.fee, [])).toEqual([QOQON, ALATO]);
    expect(feeLogistics(mapCourierCash({ logistics_choices: [QOQON, ALATO] }), null, [])).toEqual([]);
    expect(feeLogistics(null, null, [ALATO])).toEqual([ALATO]);
    expect(feeEntry(courier.fee)?.byLogistics).toHaveLength(2);
    expect(feeEntry({ amount: 5, note: "" })).toBeNull();
    // Izoh qayta yuboriladi — tanlangan filial yozuvinikidan.
    expect(feeNoteOf(courier.fee, ALATO)).toBe("TEST izoh");
    expect(feeNoteOf(courier.fee, null)).toBe("");
  });

  it("oqim: xizmat `logistics_id` siz → 400 ro'yxat → tanlangani bilan qayta yuboriladi", async () => {
    const put = vi.spyOn(api, "put").mockRejectedValueOnce(CHOICE_ERROR).mockResolvedValueOnce({});
    const input = { courierId: 28, date: "2026-12-11", amount: 100_000, note: "" };
    const error = await saveCourierFee({ ...input, logisticsId: null }).catch((reason: unknown) => reason);
    expect(feeErrorText(error)).toBe("Kuryer bu kuni bir nechta logistika zakazini yetkazgan — logistikani tanlang");
    const chosen = logisticsChoiceOf(error)?.find((ref) => ref.name === "TEST Alato");
    await saveCourierFee({ ...input, logisticsId: chosen?.id ?? null });
    expect(put).toHaveBeenNthCalledWith(1, ENDPOINTS.chiefSalesSheetFee, expect.objectContaining({ json: { courier_id: 28, date: "2026-12-11", note: "", amount: 100_000 } }));
    expect(put).toHaveBeenNthCalledWith(
      2,
      ENDPOINTS.chiefSalesSheetFee,
      expect.objectContaining({ json: { courier_id: 28, date: "2026-12-11", note: "", amount: 100_000, logistics_id: 5 } }),
    );
  });

  it("«Oldim» tanlovi — faqat `by_logistics` va `400` ro'yxati (`logistics_choices` ATAYLAB emas)", () => {
    const cash = mapCourierCash(SPLIT_CASH);
    expect(receiptLogistics(cash, [])).toEqual([QOQON, ALATO]);
    expect(receiptLogistics(mapCourierCash({ logistics_choices: [ALATO] }), [])).toEqual([]);
    expect(receiptLogistics(mapCourierCash({}), [QOQON, ALATO])).toEqual([QOQON, ALATO]);
    expect(cashErrorText(CHOICE_ERROR, TEXTS)).toBe("Kuryer bu kuni bir nechta logistika zakazini yetkazgan — logistikani tanlang");
  });

  it("«Oldim» qaysi filialga: filial jadvali — tanlovsiz; ikki filial — avval tanlanadi, summa — filial qarzi; bitta — server tanlaydi", () => {
    const cash = mapCourierCash(SPLIT_CASH);
    const choices = receiptLogistics(cash, []);
    expect(receiptTarget({ cash, choices, chosenId: null, fixed: ALATO })).toEqual({ multi: false, chosen: ALATO, remaining: 200_000 });
    expect(receiptTarget({ cash, choices, chosenId: null, fixed: null })).toEqual({ multi: true, chosen: null, remaining: null });
    expect(receiptTarget({ cash, choices, chosenId: 2, fixed: null })).toEqual({ multi: true, chosen: QOQON, remaining: 200_000 });
    expect(receiptTarget({ cash, choices, chosenId: 5, fixed: null })).toEqual({ multi: true, chosen: ALATO, remaining: 0 });
    // Faqat `400` dan kelgan filial — qarzi noma'lum, summa qo'yilmaydi.
    const other = { id: 9, name: "TEST Boshqa" };
    expect(receiptTarget({ cash, choices: [...choices, other], chosenId: 9, fixed: null }).remaining).toBeNull();
    expect(receiptTarget({ cash, choices: [QOQON], chosenId: null, fixed: null })).toEqual({ multi: false, chosen: null, remaining: 200_000 });
  });

  it("«Oldim»: `logistics_id` tanada; boshqa filial — yangi `Idempotency-Key` (234-A §4.1)", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({});
    await addCashReceipt({ courierId: 28, date: "2026-12-11", amount: 1000, note: "", logisticsId: 5, idempotencyKey: "TEST-KEY" });
    expect(post).toHaveBeenCalledWith(
      ENDPOINTS.chiefSalesSheetReceipts,
      expect.objectContaining({ headers: { "Idempotency-Key": "TEST-KEY" }, json: { courier_id: 28, date: "2026-12-11", amount: 1000, logistics_id: 5 } }),
    );

    let next = 0;
    const attempt = createAttemptKey(() => `key-${(next += 1)}`);
    const body = { amount: 1000, note: "" };
    const alato = attempt.keyFor(receiptSignature({ ...body, logisticsId: 5 }));
    expect(attempt.keyFor(receiptSignature({ ...body, logisticsId: 5 }))).toBe(alato);
    expect(attempt.keyFor(receiptSignature({ ...body, logisticsId: 2 }))).not.toBe(alato);
    expect(receiptSignature({ ...body, logisticsId: null })).not.toBe(receiptSignature({ ...body, logisticsId: 5 }));
  });
});

describe("javob 234-A §3.2: «Hammasi»da filiallar bo'yicha pul", () => {
  it("bo'linish faqat ikki va ko'p filialda — bittasi jamining o'zi", () => {
    expect(cashSplit(mapCourierCash(SPLIT_CASH)).map((item) => item.logistics.id)).toEqual([2, 5]);
    expect(cashSplit(mapCourierCash({ by_logistics: [part(QOQON, 1, 0, 1)] }))).toEqual([]);
    expect(cashSplit(null)).toEqual([]);
  });

  it("ekran: kuryer qatorida, kunida va «JAMI»da — server sonlari, «qoldi» faqat qarzi bor filialda", () => {
    const sheet = mapSalesSheet(ALL_RAW);
    const out = html({ sheet, range: DAY, onOpenDay: () => undefined, canAccept: true });
    expect(out).toContain("TEST Qoqon");
    expect(out).toContain("TEST Alato");
    expect(out).toContain("qoldi 200 000");
    expect(out).not.toContain("qoldi 0");
    // Xizmat filiallar bo'yicha — tanlagich oldindan (ikki filial).
    expect(out).toContain("Logistikani tanlang");
  });
});

describe("javob 234-A §3.3: «Oldim»dan beri filial tanlanganda", () => {
  /** Filial bloki (215 shakli): sonlar boshqa — jadvalda aynan shular chiqishi kerak. */
  const block = (sales: number, due: number) => ({
    from: "2026-12-10T18:00:00+05:00",
    chain_since: "2026-12-01",
    last_receipt: { id: 31, amount: 500_000, date: "2026-12-10", at: "2026-12-10T18:00:00+05:00" },
    sold: { "3": { qty: 7, pieces: 0 } },
    gift: {},
    sales_amount: sales,
    online_amount: 210_000,
    card_amount: 0,
    discount_amount: 40_000,
    fee_amount: 60_000,
    debt: 15_000,
    received: 0,
    handover_due: due,
  });
  const sinceRaw = (cashLogistics: typeof ALATO | null) => ({
    ...FILIAL_RAW,
    mode: "since_settlement",
    cash_logistics: cashLogistics,
    couriers: FILIAL_RAW.couriers.map((courier) => ({ ...courier, since_settlement: block(1_234_000, 987_000) })),
    totals: { ...FILIAL_RAW.totals, since_settlement: block(4_321_000, 789_000) },
  });
  const render = (cashLogistics: typeof ALATO | null) => {
    const shown = toFilialSheet(mapSalesSheet(sinceRaw(cashLogistics)));
    expect(shown.sheet.sinceMode).toBe(true);
    return html({
      sheet: shown.sheet,
      range: DAY,
      onOpenDay: () => undefined,
      canAccept: true,
      filial: { salesFilial: "5", hiddenCouriers: shown.hiddenCouriers },
    });
  };
  const plain = (markup: string) => markup.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

  it("`cash_logistics` bor: blok — shu filial puli, maydonlar va «Oldim» ochiq, «umumiy» yo'q", () => {
    const out = render(ALATO);
    const words = plain(out);
    // Kuryer qatori va JAMI — blokdan, server sonlari.
    expect(words).toContain("1 234 000");
    expect(words).toContain("987 000");
    expect(words).toContain("4 321 000");
    expect(words).toContain("789 000");
    expect(out).not.toContain(">umumiy<");
    expect(words).toContain("Oldingi qarz: 15 000");
    expect(out).toContain("TEST Kuryer: pul oldim");
    expect(out.match(/<input/g)?.length).toBe(3);
    expect(words).toContain("shu filialdagi oxirgi «Oldim»idan");
  });

  it("`cash_logistics: null`: blok sonlari ko'rinadi, lekin pul «umumiy» va faqat ko'rish", () => {
    const out = render(null);
    const words = plain(out);
    expect(words).toContain("1 234 000");
    expect(words).toContain("987 000");
    expect(words).toContain("789 000");
    // Plita, kuryer qatori va JAMI: onlayn, skidka, xizmat, topshirish — «umumiy», filialniki emas.
    expect(out.match(/>umumiy</g)?.length ?? 0).toBeGreaterThanOrEqual(10);
    expect(words).not.toContain("Oldingi qarz");
    expect(out).not.toContain("<input");
    expect(out).not.toContain("pul oldim");
    expect(words).toContain("Pul bu filialga bo'linmagan");
  });

  it("eski server (`filial_products` yo'q): blokdagi sotuv ustuni va bugun harakatsiz qarzdor kuryer qoladi", () => {
    const raw = { ...sinceRaw(null), filial_products: undefined };
    const idle = { ...raw.couriers[0], courier: { id: 29, full_name: "TEST Qarzdor" }, sold: {}, sales_amount: 0, online_amount: 0, cash: {} };
    const sheet = mapSalesSheet({ ...raw, products: [...raw.products, { id: 4, name_uz: "Asal", unit_label: "dona", count_unit: "piece", pieces_per_box: 1 }], couriers: [{ ...idle, since_settlement: { ...block(0, 50_000), sold: { "4": { qty: 1, pieces: 0 } } } }] });
    expect([...filialProductIds(sheet)].sort()).toEqual([3, 4]);
    expect(toFilialSheet(sheet).sheet.couriers.map((courier) => courier.courier.id)).toEqual([29]);
  });
});
