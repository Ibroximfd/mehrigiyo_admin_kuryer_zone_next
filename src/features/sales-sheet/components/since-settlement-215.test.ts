import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { demoSalesSheet } from "@/lib/demo/mock/sales-sheet.fixture";

import { salesSheetParams } from "../api";
import { sinceDebtText, sinceFromText, wantsSinceSettlement } from "../since-settlement";
import { mapSalesSheet, mapSinceSettlement } from "../types";
import { SalesSheetBody } from "./sales-sheet-view";

/** Hujjat 215: «Sotuv jadvali» — kuryerning oxirgi «Oldim»idan hozirgacha (test serverdagi haqiqiy javob shakli). */
const SINCE = {
  mode: "since_settlement",
  from: "2026-12-08T01:23:40.649312+05:00",
  chain_since: "2026-12-01",
  last_receipt_id: 20,
  last_receipt: { id: 20, amount: 1000000, date: "2026-12-08", at: "2026-12-08T01:23:40.649312+05:00" },
  sold: { "11": { qty: 2, pieces: 0, pieces_total: 2 } },
  gift: {},
  sales_amount: 200000,
  cash_amount: 200000,
  card_amount: 0,
  online_amount: 0,
  discount_amount: 0,
  fee_amount: 0,
  debt: 43000,
  due_total: 243000,
  received: 0,
  handover_due: 243000,
};

const TODAY = "2026-11-20";
const text = (markup: string) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("215: «Oldim»dan beri", () => {
  it("blok o'qiladi; obyekt emas — `null`", () => {
    const block = mapSinceSettlement(SINCE);
    expect(block?.handoverDue).toBe(243000);
    expect(block?.debt).toBe(43000);
    expect(block?.lastReceipt).toMatchObject({ id: 20, amount: 1000000, date: "2026-12-08" });
    expect(block?.sold["11"]).toEqual({ qty: 2, pieces: 0, piecesTotal: 2 });
    expect(block?.from).toBeInstanceOf(Date);
    expect(mapSinceSettlement(null)).toBeNull();
  });

  it("so'rov: `mode` faqat rejimda; javobdagi `mode` — `sinceMode`", () => {
    const range = { dateFrom: "2026-12-08", dateTo: "2026-12-08" };
    expect(salesSheetParams(range, null, true).mode).toBe("since_settlement");
    expect(salesSheetParams(range)).not.toHaveProperty("mode");
    expect(mapSalesSheet({ mode: "since_settlement", totals: { since_settlement: SINCE } }).sinceMode).toBe(true);
    expect(mapSalesSheet({ totals: {} }).sinceMode).toBe(false);
  });

  it("rejim faqat bugun, markazsiz va «Faqat bugun» tanlanmaganda", () => {
    expect(wantsSinceSettlement({ view: "since", isToday: true, filtered: false })).toBe(true);
    expect(wantsSinceSettlement({ view: "day", isToday: true, filtered: false })).toBe(false);
    expect(wantsSinceSettlement({ view: "since", isToday: false, filtered: false })).toBe(false);
    expect(wantsSinceSettlement({ view: "since", isToday: true, filtered: true })).toBe(false);
  });

  it("izohlar: qarz, ortiqcha, «Oldim» yo'q", () => {
    expect(sinceDebtText(43000)).toBe("Oldingi qarz: 43 000");
    expect(sinceDebtText(-5000)).toBe("Ortiqcha berilgan: 5 000");
    expect(sinceDebtText(0)).toBe("«Oldim»dan beri");
    expect(sinceDebtText(null)).toBe("«Oldim»dan beri");
    expect(sinceFromText({ from: null })).toBe("Hali «Oldim» yo'q");
  });

  it("jadval: kuryer qatori va JAMI — blokdan, viloyat yo'q; server raqami o'zgarmaydi", () => {
    const range = { dateFrom: TODAY, dateTo: TODAY };
    const raw = demoSalesSheet({ ...range, courierId: null, withDays: false }, TODAY) as Record<string, unknown>;
    const couriers = (raw.couriers as Record<string, unknown>[]).map((courier) => ({ ...courier, since_settlement: SINCE }));
    const totals = { ...(raw.totals as Record<string, unknown>), since_settlement: { ...SINCE, sales_amount: 777000, handover_due: 888000, debt: 0 } };
    const sheet = mapSalesSheet({ ...raw, mode: "since_settlement", couriers, totals });

    const markup = text(renderToStaticMarkup(createElement(QueryClientProvider, { client: new QueryClient() }, createElement(SalesSheetBody, { sheet, range, onOpenDay: () => undefined }))));

    expect(markup).toContain("Oldingi qarz: 43 000");
    expect(markup).toContain("243 000");
    // JAMI — `totals.since_settlement` dan (sayt kuryerlarni qo'shmaydi).
    expect(markup).toContain("777 000");
    expect(markup).toContain("888 000");
    expect(markup).toContain("dagi «Oldim»dan beri");
  });
});
