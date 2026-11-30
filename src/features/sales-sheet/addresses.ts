import { groupThousands } from "@/lib/format";

import type { SheetFigures } from "./types";

/**
 * Manzillar logistdagidek to'rtga bo'linadi (149-javob Q2, egasi 2026-11-30):
 * «Yetkazildi» — zakaz soni (har zakaz 1), «Qo'shimcha manzil», «Borganda
 * atkaz» — faqat atkaz zakazlar, «Jami manzil» = uchalasi. Server shart
 * qo'yadi: `addresses_total == delivered_orders + extra_addresses_total +
 * refused_addresses`. Sayt hech birini hisoblamaydi.
 *
 * Bo'linish jadval darajasida aniqlanadi (`totals.delivered_orders` keldimi):
 * ustunlar butun jadvalda bir xil bo'lsin. Eski server (prod) — avvalgi ikki
 * ustun va 2026-11-26 qoidasi (`refusedWithExtra`).
 */
export type AddressLayout = {
  /** To'rt ustun (149 Q2); `false` — avvalgi «Manzil soni / Borganda atkaz». */
  split: boolean;
  /** «Jami manzil» ustuni — server `addresses_total` bersagina. */
  withTotal: boolean;
};

export const LEGACY_ADDRESS_LAYOUT: AddressLayout = { split: false, withTotal: false };

export function addressLayoutOf(totals: Pick<SheetFigures, "deliveredOrders" | "addressesTotal">): AddressLayout {
  const split = totals.deliveredOrders !== null;
  return { split, withTotal: split && totals.addressesTotal !== null };
}

/** Manzil ustunlari soni — jadval kengligi (`colSpan`) uchun. */
export function addressColumnCount(layout: AddressLayout): number {
  if (!layout.split) return 2;
  return layout.withTotal ? 4 : 3;
}

/** To'rt son — faqat serverdan; kalit kelmagan qator (masalan sayt yig'gan viloyat) — `null` («—»). */
export type AddressSplit = { delivered: number | null; extra: number | null; refused: number | null; total: number | null };

export function addressSplitOf(
  figures: Pick<SheetFigures, "deliveredOrders" | "extraAddressesTotal" | "refusedAddresses" | "addressesTotal">,
): AddressSplit {
  // `refused_addresses` yangi ma'nosi (faqat atkaz zakazlar) bo'linish bilan birga keladi;
  // qatorda `delivered_orders` yo'q bo'lsa — bu son boshqa ma'noda (yoki sayt yig'indisi), ko'rsatilmaydi.
  const fromServer = figures.deliveredOrders !== null;
  return {
    delivered: figures.deliveredOrders,
    extra: figures.extraAddressesTotal,
    refused: fromServer ? figures.refusedAddresses : null,
    total: figures.addressesTotal,
  };
}

/** Kalit yo'q — «—»: nol deb ko'rsatilmaydi. */
export function countText(value: number | null): string {
  return value === null ? "—" : groupThousands(value);
}

/**
 * Eski ko'rinish: «Borganda atkaz» qo'shimcha manzil bilan (2026-11-26, egasi):
 * yetkazilgan zakazning asosiy manzili — 1 ta «yetkazilgan», unga qo'shilgan
 * qo'shimcha manzil — «borganda atkaz» (alohida ustun emas). Server
 * `refused_addresses_total` bersa — shu (backend hujjati 134); bermaguncha
 * ikki server sonining yig'indisi. Bo'linish (149 Q2) kelganda ishlatilmaydi.
 */
export function refusedWithExtra(
  figures: Pick<SheetFigures, "refusedAddresses" | "refusedAddressesTotal" | "extraAddresses">,
): number {
  return figures.refusedAddressesTotal ?? figures.refusedAddresses + (figures.extraAddresses ?? 0);
}

/** Eski ko'rinish, katak izohi: shundan qo'shimcha manzil; yo'q bo'lsa — `undefined` (izoh chiqmaydi). */
export function extraShareHint(figures: Pick<SheetFigures, "extraAddresses">): string | undefined {
  return figures.extraAddresses ? `shundan qo'shimcha manzil: ${groupThousands(figures.extraAddresses)}` : undefined;
}
