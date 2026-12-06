import { describe, expect, it } from "vitest";

import { mapDeliveryProof, paymentKindLabel, proofPaymentParts } from "@/features/orders/delivery-proof";

import { hasCardColumn, sheetMoney } from "./cash-view";
import { mapSalesSheet } from "./types";

/**
 * Javob 176 (175 1-bosqich): kuryer naqd + karta bilan oladi. Karta bosh
 * kuryer kartasiga tushadi — kuryer qarziga kirmaydi; sonlar faqat serverdan.
 */
describe("176 — sotuv jadvalida «Karta»", () => {
  // 175 §E1 misoli: 700 000 = naqd 200 000 + karta 500 000.
  const sheet = mapSalesSheet({
    products: [],
    couriers: [
      {
        courier: { id: 7, full_name: "Aziz" },
        sales_amount: 700_000,
        cash_amount: 200_000,
        card_amount: 500_000,
        online_amount: 0,
        discount_amount: 0,
        cash: { sales_amount: 700_000, online_amount: 0, card_amount: 500_000, discount_amount: 0, due_total: 200_000, received: 0, closing_debt: 200_000 },
      },
    ],
    totals: {
      sales_amount: 700_000,
      cash_amount: 200_000,
      card_amount: 500_000,
      online_amount: 0,
      discount_amount: 0,
      pending_sales_amount: 700_000,
      pending_cash_amount: 200_000,
      pending_card_amount: 500_000,
      pending_in_cash: true,
      cash: { sales_amount: 700_000, online_amount: 0, card_amount: 500_000, discount_amount: 0, due_total: 200_000, received: 0, closing_debt: 200_000 },
    },
  });

  it("server `card_amount` bersa ustun bor, summa serverniki", () => {
    expect(hasCardColumn(sheet.totals)).toBe(true);
    expect(sheetMoney(sheet.totals).card).toBe(500_000);
    // «Topshirishi kerak» ham serverdan — karta ayirilgan holda keladi, sayt qayta hisoblamaydi.
    expect(sheetMoney(sheet.totals).due).toBe(200_000);
    expect(sheet.totals.cashAmount).toBe(200_000);
  });

  it("`cash` blokisiz kunda ham qatorning o'z `card_amount` i o'qiladi", () => {
    const day = mapSalesSheet({ products: [], couriers: [], totals: { sales_amount: 10, cash_amount: 4, card_amount: 6 } });
    expect(hasCardColumn(day.totals)).toBe(true);
    expect(sheetMoney(day.totals).card).toBe(6);
  });

  it("176 dan oldingi server — ustun yo'q, karta «—»", () => {
    const old = mapSalesSheet({ products: [], couriers: [], totals: { sales_amount: 10, cash_amount: 10, cash: { due_total: 10 } } });
    expect(hasCardColumn(old.totals)).toBe(false);
    expect(sheetMoney(old.totals).card).toBeNull();
  });

  it("tasdiqlanmagan pulda karta alohida (`pending_card_amount`)", () => {
    expect(sheet.pending).toMatchObject({ cashAmount: 200_000, cardAmount: 500_000 });
  });
});

describe("176 §3 — isbotdagi to'lov qismlari", () => {
  it("`payments[]` dan «Naqd · Karta», tartib serverniki", () => {
    const proof = mapDeliveryProof({
      received_amount: 700_000,
      payment_kind: "mixed",
      payments: [
        { method: "cash", amount: 200_000 },
        { method: "card_transfer", amount: 500_000 },
      ],
    });
    expect(proofPaymentParts(proof)).toEqual([
      { label: "Naqd", amount: 200_000 },
      { label: "Karta", amount: 500_000 },
    ]);
    expect(paymentKindLabel(proof?.paymentKind ?? null)).toBe("Aralash to'lov");
  });

  it("QR qismi va notanish usul yo'qolmaydi; bo'sh/noto'g'ri qism tashlanadi", () => {
    const proof = mapDeliveryProof({
      payments: [
        { method: "online", amount: 700_000, provider: "payme_merchant", online_payment_id: 41 },
        { method: "crypto", amount: 1 },
        { method: "cash", amount: 0 },
        { method: "", amount: 5 },
      ],
    });
    // 193 §2.4: provayder ma'lum QR qismi — «QR · Payme».
    expect(proofPaymentParts(proof)).toEqual([
      { label: "QR · Payme", amount: 700_000 },
      { label: "crypto", amount: 1 },
    ]);
  });

  it("eski isbot (`payments` yo'q) — qator chizilmaydi", () => {
    expect(proofPaymentParts(mapDeliveryProof({ received_amount: 700_000, payment_kind: "cash" }))).toEqual([]);
    expect(proofPaymentParts(null)).toEqual([]);
  });
});
