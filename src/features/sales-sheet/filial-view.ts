import { hasCells, hasCourierlessActivity, isZeroCell } from "./types";
import type { CellMap, CourierSheet, SalesSheet, SheetDay, SheetFigures } from "./types";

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
 * Filial mahsulotlari: server aytgani (`filial_products`, javob 232-F) va davrda shu
 * filialda sotilgan yoki sovg'a qilinganlari — Excel ustunlari ham shu. Server aytmasa
 * (232-F dan oldingi) — faqat sotilganlari:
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

/**
 * Kuryerning shu filialga aloqasi bormi: sotuv, zakaz, manzil yoki shu mahsulotlardan
 * qo'lida bori. Faqat eski server uchun — 232-F da ro'yxatni serverning o'zi saralaydi.
 */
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

/**
 * Onlayn — faqat zakazlardagisi (`online_system`, javob 232-F §2): bosh kuryer qo'lda
 * yozgan Click kuryer-kunga tegishli, filialga bo'linmaydi. Excel ham shunday; jadval,
 * Telegram matni va plitalar bir xil chiqadi. Server ajratmasa — son o'zgarmaydi.
 */
function withOrderOnline<T extends SheetFigures>(figures: T): T {
  const online = figures.cash?.onlineSystem ?? null;
  if (!figures.cash || online === null) return figures;
  return { ...figures, onlineAmount: online, cash: { ...figures.cash, onlineAmount: online, onlineEntry: null } };
}

const withOrderOnlineDays = <T extends SheetFigures & { days: SheetDay[] }>(block: T): T => ({
  ...withOrderOnline(block),
  days: block.days.map(withOrderOnline),
});

export type FilialSheet = {
  sheet: SalesSheet;
  /** Shu filial bo'yicha harakati yo'q — chizilmagan kuryerlar soni (232-F da doim 0). */
  hiddenCouriers: number;
};

/** Jadval faqat shu filial ustunlari va kuryerlari bilan; sonlar — serverniki. */
export function toFilialSheet(sheet: SalesSheet): FilialSheet {
  const ids = filialProductIds(sheet);
  const couriers = sheet.filialProducts === null ? sheet.couriers.filter((courier) => hasFilialActivity(courier, ids)) : sheet.couriers;
  return {
    sheet: {
      ...sheet,
      products: sheet.products.filter((product) => ids.has(product.id)),
      couriers: couriers.map(withOrderOnlineDays),
      regions: sheet.regions?.map(withOrderOnline) ?? null,
      courierless: sheet.courierless ? withOrderOnlineDays(sheet.courierless) : null,
      totals: withOrderOnline(sheet.totals),
    },
    hiddenCouriers: sheet.couriers.length - couriers.length,
  };
}

/** Shu davrda filialda umuman hech narsa yo'q — jadval o'rniga bo'sh holat. */
export function isEmptyFilialSheet(sheet: SalesSheet): boolean {
  return sheet.couriers.length === 0 && !(sheet.courierless && hasCourierlessActivity(sheet.courierless));
}
