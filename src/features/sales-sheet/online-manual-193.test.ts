import { describe, expect, it } from "vitest";

import { mapDeliveryProof, paymentKindLabel, proofPaymentParts } from "@/features/orders/delivery-proof";

import { mapCourierCash } from "./cash";
import { needsOnlineManualConfirm, onlineManualWarning, systemOnlineAmount } from "./online-manual";

/**
 * Javob 193 §7.3: eshikdagi QR tizimga o'zi tushadi (`online_system`). Qo'lda
 * Click maydoni shu summani ko'rsatadi; kiritilgani teng yoki katta bo'lsa —
 * tasdiq. Son serverdan, sayt qo'shmaydi.
 */
describe("193 §7.3 — qo'lda Click ogohlantirishi", () => {
  const withQr = mapCourierCash({ online_system: 500_000, online_manual: 0, online_amount: 500_000 });

  it("tizimdagi onlayn bo'lsa — ogohlantirish matni server summasi bilan", () => {
    expect(systemOnlineAmount(withQr)).toBe(500_000);
    expect(onlineManualWarning(withQr)).toBe(
      "Tizimda shu kun QR orqali 500 000 so'm bor. Qo'lda Click faqat tizimdan o'tmagan to'lov uchun",
    );
  });

  it("tizimda onlayn yo'q yoki kalit kelmagan — ogohlantirish va tasdiq yo'q", () => {
    const none = mapCourierCash({ online_system: 0, online_manual: 0 });
    const old = mapCourierCash({ online_amount: 300_000 });
    expect(onlineManualWarning(none)).toBeNull();
    expect(onlineManualWarning(old)).toBeNull();
    expect(needsOnlineManualConfirm(900_000, none)).toBe(false);
    expect(needsOnlineManualConfirm(900_000, old)).toBe(false);
  });

  it("kiritilgan summa ≥ tizimdagi QR — tasdiq; kichik yoki o'chirish — tasdiqsiz", () => {
    expect(needsOnlineManualConfirm(500_000, withQr)).toBe(true);
    expect(needsOnlineManualConfirm(700_000, withQr)).toBe(true);
    expect(needsOnlineManualConfirm(499_999, withQr)).toBe(false);
    expect(needsOnlineManualConfirm(null, withQr)).toBe(false);
  });
});

describe("193 §2.4 — bosh kuryer zakaz tafsilotidagi isbot qismlari", () => {
  it("QR qismi provayder nomi bilan, naqd yonida", () => {
    const proof = mapDeliveryProof({
      payment_kind: "mixed",
      payments: [
        { method: "cash", amount: 200_000 },
        { method: "online", amount: 500_000, provider: "payme_merchant", online_payment_id: 41 },
      ],
    });
    expect(proof?.payments[1]?.onlinePaymentId).toBe(41);
    expect(proofPaymentParts(proof)).toEqual([
      { label: "Naqd", amount: 200_000 },
      { label: "QR · Payme", amount: 500_000 },
    ]);
  });

  it("provaydersiz onlayn — «Click/Payme»; `already_paid` — «Onlayn to'langan»", () => {
    const proof = mapDeliveryProof({ payments: [{ method: "online", amount: 100_000 }] });
    expect(proofPaymentParts(proof)).toEqual([{ label: "Click/Payme", amount: 100_000 }]);
    expect(paymentKindLabel("already_paid")).toBe("Onlayn to'langan");
  });
});
