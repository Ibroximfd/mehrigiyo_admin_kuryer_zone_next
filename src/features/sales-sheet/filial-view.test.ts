import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { trackedProductsOf } from "@/features/catalog/types";

import { salesSheetExportParams, salesSheetParams } from "./api";
import { sheetMoney } from "./cash-view";
import { SalesSheetBody } from "./components/sales-sheet-view";
import { isEmptyFilialSheet, toFilialSheet } from "./filial-view";
import { groupSheetByRegion } from "./regions";
import { salesSheetTelegram } from "./telegram";
import { mapSalesSheet } from "./types";

const DAY = { dateFrom: "2026-12-11", dateTo: "2026-12-11" };
const qty = (value: number) => ({ qty: value, pieces: 0, pieces_total: value });
const product = (id: number, name: string) => ({ id, name_uz: name, unit_label: "dona", count_unit: "piece", pieces_per_box: 1 });

/** `sales_filial=8` javobi: sotuv faqat Alatoniki, sklad kataklari (`closing`) esa hamma filialniki (136 §4). */
const RAW = {
  date_from: DAY.dateFrom,
  date_to: DAY.dateTo,
  products: [product(1, "Rayhon"), product(2, "Elixir"), product(3, "Alato choy"), product(4, "Alato bals")],
  couriers: [
    {
      courier: { id: 31, full_name: "Sotgan kuryer" },
      sold: { "3": qty(5) },
      closing: { "1": qty(7), "3": qty(2) },
      sales_amount: 500_000,
      addresses: 2,
      handover_due: 900_000,
      cash: { due_total: 900_000, received: 100_000, closing_debt: 800_000 },
    },
    { courier: { id: 32, full_name: "Boshqa filial kuryeri" }, closing: { "1": qty(9), "2": qty(4) } },
    { courier: { id: 33, full_name: "Qo'lida bor kuryer" }, closing: { "3": qty(6) } },
    { courier: { id: 34, full_name: "Yo'ldagi kuryer" }, open_orders: 3 },
  ],
  totals: { sold: { "3": qty(5) }, closing: { "1": qty(16), "2": qty(4), "3": qty(8) }, sales_amount: 500_000 },
  not_by_sales_filial: ["stock.closing", "fee", "handover_due"],
};
const sheet = mapSalesSheet(RAW);

const render = (raw: unknown, salesFilial = "8") => {
  const shown = toFilialSheet(mapSalesSheet(raw));
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: new QueryClient() },
      createElement(SalesSheetBody, {
        sheet: shown.sheet,
        range: DAY,
        onOpenDay: () => undefined,
        catalog: trackedProductsOf(RAW.products.map((item) => ({ ...item, stock_tracking: true }))),
        filial: { salesFilial, hiddenCouriers: shown.hiddenCouriers },
      }),
    ),
  );
};

describe("filial tanlangan sotuv jadvali (egasi, 2026-12-11)", () => {
  it("so'rov: davr va filial birga ketadi — hisob serverda", () => {
    expect(salesSheetParams(DAY, "2,3,6")).toMatchObject({ date_from: "2026-12-11", date_to: "2026-12-11", sales_filial: "2,3,6" });
    expect(salesSheetParams({ dateFrom: "2026-12-01", dateTo: "2026-12-11" }, "8")).toMatchObject({ date_from: "2026-12-01", days: 1, sales_filial: "8" });
  });

  it("Excel ham shu filtrlar bilan: bugun + filial, oraliq + filial; filialsiz — hammasi", () => {
    expect(salesSheetExportParams(DAY, "8")).toEqual({ date_from: "2026-12-11", date_to: "2026-12-11", sales_filial: "8" });
    expect(salesSheetExportParams({ dateFrom: "2026-12-01", dateTo: "2026-12-11" }, "2,3,6")).toEqual({
      date_from: "2026-12-01",
      date_to: "2026-12-11",
      sales_filial: "2,3,6",
    });
    expect(salesSheetExportParams(DAY)).toEqual({ date_from: "2026-12-11", date_to: "2026-12-11" });
  });

  it("ustunlar — faqat shu filialda sotilgan mahsulot; sklad katagi ustun ochmaydi", () => {
    expect(toFilialSheet(sheet).sheet.products.map((item) => item.name)).toEqual(["Alato choy"]);
  });

  it("server `filial_products` bersa (232) — sotilmagani ham ustun", () => {
    const shown = toFilialSheet(mapSalesSheet({ ...RAW, filial_products: [3, 4] }));
    expect(shown.sheet.products.map((item) => item.name)).toEqual(["Alato choy", "Alato bals"]);
    expect(sheet.filialProducts).toBeNull();
  });

  it("kuryerlar: sotuvi, zakazi yoki shu mahsulotdan qo'lida bori; qolgani yashiriladi va soni aytiladi", () => {
    const shown = toFilialSheet(sheet);
    expect(shown.sheet.couriers.map((row) => row.courier.id)).toEqual([31, 33, 34]);
    expect(shown.hiddenCouriers).toBe(1);
    // Jami — serverniki, o'zgarmaydi.
    expect(shown.sheet.totals).toBe(sheet.totals);
  });

  it("232-F: kuryerlar ro'yxati serverniki — sayt hech kimni yashirmaydi; sotuvsiz filialda ham", () => {
    const server = toFilialSheet(mapSalesSheet({ ...RAW, filial_products: [3] }));
    expect(server.sheet.couriers.map((row) => row.courier.id)).toEqual([31, 32, 33, 34]);
    expect(server.hiddenCouriers).toBe(0);
    const none = toFilialSheet(mapSalesSheet({ ...RAW, couriers: [], totals: {}, filial_products: [] }));
    expect(none.sheet.products).toEqual([]);
    expect(isEmptyFilialSheet(none.sheet)).toBe(true);
  });

  it("232-F: viloyat guruhida `couriers[]` da yo'q kuryer id si — guruh qolganlari bilan chiziladi", () => {
    const raw = {
      ...RAW,
      couriers: [RAW.couriers[0]],
      filial_products: [3],
      regions: [{ region: "fargona", region_name: "Farg'ona", courier_ids: [31, 99], sold: { "3": qty(5) }, sales_amount: 500_000 }],
    };
    const shown = toFilialSheet(mapSalesSheet(raw)).sheet;
    const groups = groupSheetByRegion(shown, null, (code) => code);
    expect(groups?.map((group) => [group.name, group.couriers.map((row) => row.courier.id)])).toEqual([["Farg'ona", [31]]]);
  });

  it("232-F §2: onlayn — faqat zakazdagisi (`online_system`), qo'lda yozilgan Click kirmaydi", () => {
    const cash = { sales_amount: 500_000, online_amount: 350_000, online_system: 120_000, online_manual: 230_000 };
    const day = { date: "2026-12-11", online_amount: 350_000, cash };
    const shown = toFilialSheet(
      mapSalesSheet({ ...RAW, filial_products: [3], couriers: [{ ...RAW.couriers[0], online_amount: 350_000, cash, days: [day] }], totals: { ...RAW.totals, online_amount: 350_000, cash } }),
    ).sheet;
    for (const block of [shown.totals, shown.couriers[0]!, shown.couriers[0]!.days[0]!]) {
      expect(block.onlineAmount).toBe(120_000);
      expect(sheetMoney(block).online).toBe(120_000);
    }
    const text = salesSheetTelegram({ title: "", range: DAY, products: shown.products, couriers: shown.couriers, totals: shown.totals, regions: null, filial: "Alato" });
    expect(text).toContain("Onlayn: 120 000");
    // Server ajratmasa (blok yoki kalit yo'q) — son o'sha-o'sha.
    expect(toFilialSheet(mapSalesSheet({ ...RAW, totals: { ...RAW.totals, online_amount: 70_000 } })).sheet.totals.onlineAmount).toBe(70_000);
  });

  it("hech narsa yo'q — bo'sh holat; kuryersiz sotuv bo'lsa — jadval", () => {
    const empty = { ...RAW, couriers: [RAW.couriers[1]], totals: {} };
    expect(isEmptyFilialSheet(toFilialSheet(mapSalesSheet(empty)).sheet)).toBe(true);
    expect(isEmptyFilialSheet(toFilialSheet(mapSalesSheet({ ...empty, courierless: { orders_count: 1, sold: { "3": qty(1) } } })).sheet)).toBe(false);
  });

  it("ekran: boshqa filial mahsuloti ham, kuryeri ham yo'q; umumiy pul «umumiy» deb yozilgan, tahrir yo'q", () => {
    const out = render(RAW);
    expect(out).toContain("Alato choy");
    for (const hidden of ["Rayhon", "Elixir", "Boshqa filial kuryeri", "<input", ": pul oldim"]) expect(out).not.toContain(hidden);
    expect(out).toContain("Bu filial bo&#x27;yicha harakati yo&#x27;q kuryerlar ko&#x27;rsatilmadi: 1 ta");
    // Egasi (2026-12-11): pul ustunlarining hammasi filialda ham turadi.
    for (const column of ["Skidka", "Kuryer xizmati", "Topshirishi kerak", "Topshirdi"]) expect(out).toContain(column);
    expect(out).toContain(">umumiy</span>");
    expect(out).not.toContain("qoldi 800 000");
    expect(out).toContain("hamma filial uchun birga, filialga bo&#x27;linmaydi");
  });

  it("«Zakazlarini ochish»: bitta markaz — o'sha filtr bilan; bir nechta — filtrsiz", () => {
    expect(render(RAW, "8")).toContain("courier=31&amp;from=2026-12-11&amp;to=2026-12-11&amp;center=8");
    expect(render(RAW, "2,3,6")).not.toContain("center=");
  });
});
