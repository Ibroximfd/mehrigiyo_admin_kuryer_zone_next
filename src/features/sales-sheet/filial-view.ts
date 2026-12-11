import { hasCells, hasCourierlessActivity, isZeroCell } from "./types";
import type { CellMap, CourierSheet, SalesSheet, SheetFigures } from "./types";

/**
 * Filial tanlangan jadval (egasi, 2026-12-11): «Alatoni tanlasa Alato mahsulotlarining
 * kunlik sotuvi». Sonlar — serverniki (`sales_filial`), bu yerda hech narsa
 * qo'shilmaydi: faqat filialga aloqasi yo'q ustun va kuryer qatori chizilmaydi.
 */

const FLOWS = ["opening", "issued", "given", "sold", "gift", "other", "closing"] as const;

function addIds(ids: Set<number>, cells: CellMap) {
  for (const [id, cell] of Object.entries(cells)) if (!isZeroCell(cell)) ids.add(Number(id));
}

/**
 * Filial mahsulotlari: server aytgani (`filial_products`, hujjat 232) va davrda shu
 * filialda sotilgan yoki sovg'a qilinganlari. Server aytmasa — faqat sotilganlari:
 * sklad kataklari (`given`, `closing`) hamma filialniki, ulardan bilib bo'lmaydi.
 */
export function filialProductIds(sheet: SalesSheet): ReadonlySet<number> {
  const ids = new Set(sheet.filialProducts ?? []);
  const blocks: SheetFigures[] = [sheet.totals, ...sheet.couriers, ...(sheet.courierless ? [sheet.courierless] : [])];
  for (const block of blocks) {
    addIds(ids, block.sold);
    addIds(ids, block.gift);
  }
  return ids;
}

/** Kuryerning shu filialga aloqasi bormi: sotuv, zakaz, manzil yoki shu mahsulotlardan qo'lida bori. */
function hasFilialActivity(courier: CourierSheet, products: ReadonlySet<number>): boolean {
  if (hasCells(courier.sold) || hasCells(courier.gift)) return true;
  const counts = [
    courier.salesAmount,
    courier.cashAmount,
    courier.onlineAmount,
    courier.addresses,
    courier.refusedAddresses,
    courier.deliveredOrders,
    courier.extraAddresses,
    courier.extraAddressesTotal,
    courier.openOrders,
  ];
  if (counts.some((count) => count !== null && count !== 0)) return true;
  return FLOWS.some((flow) => Object.entries(courier[flow]).some(([id, cell]) => products.has(Number(id)) && !isZeroCell(cell)));
}

export type FilialSheet = {
  sheet: SalesSheet;
  /** Shu filial bo'yicha harakati yo'q — chizilmagan kuryerlar soni. */
  hiddenCouriers: number;
};

/** Jadval faqat shu filial ustunlari va kuryerlari bilan; jami va bloklar o'zgarmaydi. */
export function toFilialSheet(sheet: SalesSheet): FilialSheet {
  const ids = filialProductIds(sheet);
  const couriers = sheet.couriers.filter((courier) => hasFilialActivity(courier, ids));
  return {
    sheet: { ...sheet, products: sheet.products.filter((product) => ids.has(product.id)), couriers },
    hiddenCouriers: sheet.couriers.length - couriers.length,
  };
}

/** Shu davrda filialda umuman hech narsa yo'q — jadval o'rniga bo'sh holat. */
export function isEmptyFilialSheet(sheet: SalesSheet): boolean {
  return sheet.couriers.length === 0 && !(sheet.courierless && hasCourierlessActivity(sheet.courierless));
}
