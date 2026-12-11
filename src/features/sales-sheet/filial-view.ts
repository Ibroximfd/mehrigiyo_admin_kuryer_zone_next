import type { LogisticsRef } from "@/lib/logistics";

import { hasCells, hasCourierlessActivity, isZeroCell } from "./types";
import type { CellMap, CourierSheet, SalesSheet, SheetDay, SheetFigures, SinceSettlement } from "./types";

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
    // «Oldim»dan beri (215, 234-A §3.3): qatorda blokning sotuvi chiziladi — ustuni yo'qolmasin.
    if (block.sinceSettlement) {
      addIds(ids, block.sinceSettlement.sold);
      addIds(ids, block.sinceSettlement.gift);
    }
  }
  return ids;
}

/** «Oldim»dan beri blokida sotuv yoki topshiriladigan pul bor (215): bugun harakatsiz bo'lsa ham qator kerak. */
function hasSinceActivity(block: SinceSettlement | null): boolean {
  if (!block) return false;
  if (hasCells(block.sold) || hasCells(block.gift)) return true;
  return [block.salesAmount, block.handoverDue].some((value) => value !== null && value !== 0);
}

/**
 * Kuryerning shu filialga aloqasi bormi: sotuv, zakaz, manzil yoki shu mahsulotlardan
 * qo'lida bori. Faqat eski server uchun — 232-F da ro'yxatni serverning o'zi saralaydi.
 */
function hasFilialActivity(courier: CourierSheet, products: ReadonlySet<number>): boolean {
  if (hasCells(courier.sold) || hasCells(courier.gift)) return true;
  if (hasSinceActivity(courier.sinceSettlement ?? null)) return true;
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
 * `not_by_sales_filial` dagi pul kalitlari (136 §4, 232-F): `cash_logistics` to'la bo'lsa
 * server ularni ro'yxatdan chiqaradi (234 §3.1) — faqat sklad qoldig'i qoladi.
 */
const MONEY_KEYS = ["cash", "fee", "handover_due", "discount", "online", "receipts", "received", "due_total", "closing_debt", "opening_debt"];

const isMoneyKey = (key: string) => MONEY_KEYS.some((money) => key === money || key.startsWith(`${money}.`));

/**
 * Filial tanlangan javobda pul shu filialnikimi (234-A §3.1): `cash_logistics` to'la va
 * server pul kalitini «bo'linmaydi» deb aytmagan bo'lsa — o'sha filial (skidka, xizmat,
 * topshirishi kerak va «Oldim» ochiq, yozuv shu filialga). Aks holda `null` — hozirgidek:
 * pul umumiy, faqat ko'rish. Sanaga qaralmaydi, faqat kalitga.
 */
export function ownFilialCash(sheet: Pick<SalesSheet, "cashLogistics" | "notSplit">): LogisticsRef | null {
  if (!sheet.cashLogistics || sheet.notSplit?.all) return null;
  return sheet.notSplit?.keys.some(isMoneyKey) ? null : sheet.cashLogistics;
}

/**
 * Onlayn — faqat zakazlardagisi (`online_system`, javob 232-F §2): bosh kuryer qo'lda
 * yozgan Click kuryer-kunga tegishli, filialga bo'linmaydi. Excel ham shunday; jadval,
 * Telegram matni va plitalar bir xil chiqadi. Server ajratmasa — son o'zgarmaydi.
 * Pul filialniki bo'lsa (234-A, `ownFilialCash`) qo'llanmaydi: onlayn ham serverniki —
 * tizimdagi + shu filialga qo'lda yozilgan Click.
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

function withOrderOnlineSheet(sheet: SalesSheet): SalesSheet {
  return {
    ...sheet,
    couriers: sheet.couriers.map(withOrderOnlineDays),
    regions: sheet.regions?.map(withOrderOnline) ?? null,
    courierless: sheet.courierless ? withOrderOnlineDays(sheet.courierless) : null,
    totals: withOrderOnline(sheet.totals),
  };
}

/** Jadval faqat shu filial ustunlari va kuryerlari bilan; sonlar — serverniki. */
export function toFilialSheet(sheet: SalesSheet): FilialSheet {
  const ids = filialProductIds(sheet);
  const couriers = sheet.filialProducts === null ? sheet.couriers.filter((courier) => hasFilialActivity(courier, ids)) : sheet.couriers;
  const shown = { ...sheet, products: sheet.products.filter((product) => ids.has(product.id)), couriers };
  return {
    sheet: ownFilialCash(sheet) ? shown : withOrderOnlineSheet(shown),
    hiddenCouriers: sheet.couriers.length - couriers.length,
  };
}

/** Shu davrda filialda umuman hech narsa yo'q — jadval o'rniga bo'sh holat. */
export function isEmptyFilialSheet(sheet: SalesSheet): boolean {
  return sheet.couriers.length === 0 && !(sheet.courierless && hasCourierlessActivity(sheet.courierless));
}
