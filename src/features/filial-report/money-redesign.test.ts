import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { meterMax } from "@/components/kit/meter";
import { Money } from "@/components/kit/money";
import { SumLine } from "@/components/kit/sum-line";
import { FilialMoneyList } from "@/features/report/components/filial-money-list";
import { MoneyHero } from "@/features/report/components/money-hero";
import { isIdleCourier, mapChiefFinance } from "@/features/report/types";
import { formatSom, groupThousands } from "@/lib/format";

import { DaysPanel } from "./components/days-panel";
import { debtTerms, MoneyLead, OrderFigures, salesTerms } from "./components/filial-figures";
import { mapFilialDetail } from "./types";

/** Ekrandagi matn: teglar va ajralmas bo'shliqlarsiz. */
function textOf(element: React.ReactElement): string {
  return renderToStaticMarkup(element)
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const n = (value: number) => groupThousands(value).replace(/\s+/g, " ");
const som = (value: number) => formatSom(value).replace(/\s+/g, " ");

const MONEY = { sales_amount: 15_150_000, online_amount: 750_000, due_amount: 14_400_000, opening_debt: 1_200_000, due_total: 15_600_000, handed_over: 10_400_000, closing_debt: 5_200_000 };

const mapped = mapFilialDetail({
  date_from: "2026-12-10",
  date_to: "2026-12-11",
  filial: { id: 2, name: "Andijon", settlement: "own", since: "2026-12-01" },
  orders: { received: 64, incoming: 0, on_road: 12, in_review: 3, delivered: 56, refused: 5 },
  addresses: {},
  money: MONEY,
  days: [
    { date: "2026-12-11", orders: { received: 4, delivered: 3, refused: 0 }, addresses: {}, money: { sales_amount: 900_000 } },
    { date: "2026-12-10", orders: { received: 7, delivered: 5, refused: 1 }, addresses: {}, money: { sales_amount: 1_800_000 } },
  ],
});
if (!mapped) throw new Error("namuna filial o'qilmadi");
const DETAIL = mapped;

const FINANCE = mapChiefFinance({
  date_from: "2026-12-11",
  date_to: "2026-12-11",
  by_filial: [
    { filial: { id: 1, name: "Qo'qon 1" }, delivered: 92, addresses: 104, fee: null, missing_rate: true, cash_accepted: 26_100_000, handed_over: 18_000_000, to_hand_over: 8_100_000 },
  ],
  totals: { delivered: 148, addresses: 171, fee: null, missing_rate: true, cash_accepted: 41_250_000, handed_over: 28_400_000, to_hand_over: 12_850_000 },
  by_courier: [
    { courier: { id: 1, full_name: "Ishlagan" }, delivered: 3, addresses: 3, cash_with_courier: 0, cash_handed: 0, by_product: [] },
    { courier: { id: 2, full_name: "Ishlamagan" }, delivered: 0, addresses: 0, cash_with_courier: 0, cash_handed: 0, by_product: [] },
    { courier: { id: 3, full_name: "Puli bor" }, delivered: 0, addresses: 0, cash_with_courier: 50_000, cash_handed: 0, by_product: [] },
  ],
});

describe("pul ko'rinishi: server soni, hisobsiz", () => {
  it("kelmagan pul «—» — «0 so'm» emas", () => {
    expect(textOf(createElement(Money, { value: null }))).toBe("—");
    expect(textOf(createElement(Money, { value: 0 }))).toBe("0 so'm");
  });

  it("yetakchi son sanoqsiz ham (server chizganda) tayyor turadi", () => {
    expect(textOf(createElement(Money, { value: 12_850_000, size: "lead", rolling: true }))).toBe(`${n(12_850_000)} so'm`);
  });

  it("davr puli: sotuv − onlayn = topshirish kerak, uchalasi serverdan", () => {
    const terms = salesTerms(DETAIL.money, true);
    expect(terms.map((term) => [term.sign ?? "", term.value])).toEqual([
      ["", 15_150_000],
      ["−", 750_000],
      ["=", 14_400_000],
    ]);
    // Server boshqa son bersa ham sayt o'zi ayirmaydi.
    expect(salesTerms({ ...DETAIL.money, dueAmount: 1 }, true).at(-1)?.value).toBe(1);
  });

  it("qarz zanjiri: o'tgan + davrda − topshirildi = qarz; «jami kerak» — server soni", () => {
    const terms = debtTerms(DETAIL.money);
    expect(terms.map((term) => [term.sign ?? "", term.value])).toEqual([
      ["", 1_200_000],
      ["+", 14_400_000],
      ["−", 10_400_000],
      ["=", 5_200_000],
    ]);
    expect(terms[2]?.hint).toBe(`jami kerak ${groupThousands(15_600_000)}`);
    expect(terms[3]?.tone).toBe("warn");
  });

  it("ortiqcha topshirilgan qarz — izoh bilan, ogohlantirish rangisiz", () => {
    const closing = debtTerms({ ...DETAIL.money, closingDebt: -300_000 }).at(-1);
    expect(closing?.tone).toBe("ok");
    expect(closing?.hint).toContain("ortiqcha topshirilgan");
  });

  it("kelmagan had «—» bo'lib turadi", () => {
    const chain = { openingDebt: null, dueAmount: null, dueTotal: null, handedOver: null, closingDebt: null };
    expect(textOf(createElement(SumLine, { terms: debtTerms(chain) }))).toMatch(/Qarz —$/);
  });

  it("`own` filial kartasida qarz ko'rinadi, hub filialda — yo'q", () => {
    expect(textOf(createElement(MoneyLead, { money: DETAIL.money, ownChain: true }))).toContain("Qarz");
    expect(textOf(createElement(MoneyLead, { money: DETAIL.money, ownChain: false }))).not.toContain("Qarz");
  });
});

describe("zakaz sonlari", () => {
  it("«Jami»da son bosilmaydi, filialda — faqat noldan katta son", () => {
    const plain = renderToStaticMarkup(createElement(OrderFigures, { orders: DETAIL.orders }));
    expect(plain).not.toContain("<button");
    const clickable = renderToStaticMarkup(createElement(OrderFigures, { orders: DETAIL.orders, onDrill: () => undefined }));
    // Kelgan, Yetkazildi, Atkaz, Yo'lda, Jarayonda; «Kuryerga berilmagan» — 0.
    expect(clickable.match(/<button/g)).toHaveLength(5);
  });
});

describe("kunlar grafigi", () => {
  const html = renderToStaticMarkup(createElement(DaysPanel, { days: DETAIL.days, ownChain: true, onDrill: () => undefined }));

  it("server teskari bersa ham vaqt chapdan o'ngga", () => {
    const labels = [...html.matchAll(/aria-label="(\d\d\.\d\d)\.2026/g)].map((match) => match[1]);
    expect(labels).toEqual(["10.12", "11.12"]);
  });

  it("ochilganda oxirgi kun tanlangan — ostida uning sonlari", () => {
    expect(html.match(/aria-pressed="true" aria-label="11\.12\.2026/g)).toHaveLength(1);
    expect(html).toContain(formatSom(900_000).replace(/'/g, "&#x27;"));
  });
});

describe("Moliya", () => {
  it("yetakchi blok: server jamlari, haq yo'q bo'lsa «—»", () => {
    const text = textOf(createElement(MoneyHero, { report: FINANCE, inTransit: 35, productUnits: 113 }));
    expect(text).toContain(`Filiallarga topshirish kerak ${n(12_850_000)} so'm`);
    expect(text).toContain(`${n(41_250_000)} so'm`);
    expect(text).toContain(`${n(28_400_000)} so'm`);
    expect(text).toContain("Haqingiz — to'liq emas");
  });

  it("bitta filialda taqqoslash chizig'i yo'q, sonlari to'liq", () => {
    const html = renderToStaticMarkup(createElement(FilialMoneyList, { report: FINANCE }));
    expect(html).not.toContain("bar-reveal");
    expect(textOf(createElement(FilialMoneyList, { report: FINANCE }))).toContain(som(26_100_000));
  });

  it("ishlamagan kuryer yig'iladi, qo'lida puli bori — yo'q", () => {
    expect(FINANCE.byCourier.map(isIdleCourier)).toEqual([false, true, false]);
  });

  it("chiziq o'lchovi — eng katta son, kelmagani hisobga kirmaydi", () => {
    expect(meterMax([null, 3, 7, null])).toBe(7);
    expect(meterMax([null])).toBe(0);
  });
});
