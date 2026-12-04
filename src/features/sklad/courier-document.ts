import type { TrackedProduct } from "@/features/catalog/types";
import { shownQuantity, shownUnit, stockQuantityOf } from "@/lib/item-ref";
import type { ItemRef } from "@/lib/item-ref";
import { mergeProducts, orderProducts, ownKey } from "@/lib/product-set";

import type { CourierStock, SkladStockRow } from "./types";

/**
 * Bosh kuryer hujjati qatorlari (sklad hujjati 2026-11-03 §6) — sof funksiyalar:
 * oynada qaysi mahsulotlar chiqadi, sukut qiymati va serverga nima ketadi.
 * Son ekrandagi birlikda (donada yuritiladigan mahsulot — donada, hujjat 84 §3).
 */

export type CourierDocumentMode = "courier_load" | "courier_return" | "adjustment";

export type DocumentRow = {
  item: ItemRef;
  /** Ekrandagi birlikda: berishda — skladdagi, qabul va tuzatishda — kuryerdagi qoldiq. */
  available: number;
  /** Kuryer qo'lida bor (noldan farqli, minus ham) — tuzatishda ro'yxat boshida. */
  held: boolean;
};

/** Hujjatga chiqadigan hamma mahsulot: sklad qoldig'idagilar ∪ katalog (nazoratdagi hammasi), yagona tartibda. */
function allItems(stock: readonly SkladStockRow[], catalog: readonly TrackedProduct[] | null): ItemRef[] {
  return mergeProducts<ItemRef, TrackedProduct>(stock.map((row) => row.item), catalog, (product) => product, ownKey);
}

/**
 * Oynadagi qatorlar — to'plam va tartib boshqa ekranlar bilan bir xil (egasi, 2026-12-04):
 *   • berish — sklad qoldig'idagi va katalogdagi hamma mahsulot, 0 va minus ham (hujjat 90: sklad minusga tushishi mumkin);
 *   • qabul — faqat kuryer qo'lidagi musbat mol;
 *   • tuzatish — hamma mahsulot (egasi, 2026-11-19): avval kuryer qo'lidagilar (minus ham —
 *     sanab tenglashtiriladi), keyin qolgan mahsulotlar 0 bilan — sanaganda chiqqan, tizimda
 *     yo'q molni yozish uchun. Skladda yo'q, lekin kuryerda bor mahsulot ham qoladi.
 * `catalog` — nazoratdagi mahsulotlar; `null` (katalog yopiq) — faqat sklad qoldig'idagilar.
 */
export function documentRows(
  mode: CourierDocumentMode,
  courier: CourierStock,
  stock: readonly SkladStockRow[],
  catalog: readonly TrackedProduct[] | null = null,
): DocumentRow[] {
  const heldIds = new Set(courier.items.filter((entry) => entry.quantity !== 0).map((entry) => entry.item.id));
  if (mode === "courier_load") {
    const inStore = new Map(stock.map((row) => [row.item.id, row.inSklad] as const));
    return allItems(stock, catalog).map((item) => ({ item, available: shownQuantity(item, inStore.get(item.id) ?? 0), held: heldIds.has(item.id) }));
  }
  const held = courier.items
    .filter((entry) => (mode === "adjustment" ? entry.quantity !== 0 : entry.quantity > 0))
    .map((entry) => ({ item: entry.item, available: shownQuantity(entry.item, entry.quantity), held: true }));
  const heldRows = orderProducts(held, catalog, (row) => row.item);
  if (mode === "courier_return") return heldRows;
  const rest = allItems(stock, catalog)
    .filter((item) => !heldIds.has(item.id))
    .map((item) => ({ item, available: 0, held: false }));
  return [...heldRows, ...rest];
}

/** Sukut: berishda bo'sh (0); qabulda hammasi; tuzatishda joriy qoldiq — o'zgarmagan qator yuborilmaydi. */
export function initialDraft(mode: CourierDocumentMode, rows: readonly DocumentRow[]): Record<number, string> {
  return Object.fromEntries(rows.map((row) => [row.item.id, mode === "courier_load" ? "" : String(row.available)]));
}

/** Maydondagi matn → son; bo'sh, noto'g'ri yoki manfiy — 0. */
export function draftQuantity(raw: string | undefined): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export type DocumentPlan = {
  /** Yuboriladigan qatorlar (ekrandagi birlikda): tuzatishda — o'zgargani, qolganida — musbati. */
  lines: Array<{ row: DocumentRow; qty: number }>;
  /** Server birligidagi qatorlar; butun karobka chiqmagan qator bu yerga tushmaydi. */
  sendable: Array<{ itemId: number; quantity: number }>;
  /** Karobkada turgan mahsulotda son butun karobka emas — saqlash yopiq. */
  notWhole: boolean;
  /** Bordan ko'p (berish va qabulda) — saqlanadi, faqat ogohlantirish (hujjat 90). */
  overLimit: boolean;
};

/**
 * Tuzatishda qator faqat logist/bosh kuryer maydonni o'zgartirgan bo'lsa ketadi.
 * Minus qoldiqli qatorning sukut matni «-3» — u `draftQuantity` da 0 o'qiladi;
 * matn solishtirilmasa, boshqa qatorni saqlaganda tegilmagan minus qatorlar ham
 * jimgina `actual_qty: 0` bo'lib ketardi.
 */
function adjustmentChanged(row: DocumentRow, raw: string | undefined, qty: number): boolean {
  return (raw ?? "") !== String(row.available) && qty !== row.available;
}

export function planDocument(mode: CourierDocumentMode, rows: readonly DocumentRow[], draft: Readonly<Record<number, string>>): DocumentPlan {
  const lines = rows
    .map((row) => ({ row, qty: draftQuantity(draft[row.item.id]) }))
    .filter(({ row, qty }) => (mode === "adjustment" ? adjustmentChanged(row, draft[row.item.id], qty) : qty > 0));
  const sendable = lines.flatMap(({ row, qty }) => {
    const quantity = stockQuantityOf(row.item, qty);
    return quantity === null ? [] : [{ itemId: row.item.id, quantity }];
  });
  return {
    lines,
    sendable,
    notWhole: sendable.length < lines.length,
    overLimit: mode !== "adjustment" && lines.some(({ row, qty }) => qty > row.available),
  };
}

// ── Juft tuzatish (hujjat 125 §A) ────────────────────────────────────────────

/**
 * Kuryer tuzatishi ombor bilan JUFT yoziladi (hujjat 125 §A, prodda 2026-11-24):
 * kuryerga qo'shilgan mol sklad omboridan chiqadi, kamaygani omborga qaytadi —
 * sklad jamisi o'zgarmaydi. Ilgari tuzatish faqat kuryerga yozilardi va jami
 * oshib ketardi (Vodiy, 23.11 — hujjat 113/114).
 */
export type StoreMove = {
  itemId: number;
  /** Mahsulot nomi; ro'yxatda topilmasa — `#id`. */
  name: string;
  /** Ekrandagi birlikda, doim musbat. */
  amount: number;
  /** Ekrandagi birlik («dona», «karobka»); mahsulot noma'lum — bo'sh. */
  unit: string;
};

export type StoreMoves = {
  /** Ombordan chiqadi — kuryerga qo'shilgan mol. */
  out: StoreMove[];
  /** Omborga qaytadi — kuryerda kamaygan mol. */
  back: StoreMove[];
};

export function hasStoreMoves(moves: StoreMoves): boolean {
  return moves.out.length > 0 || moves.back.length > 0;
}

/** Saqlashdan OLDIN: o'zgargan qatorlar omborga qanday ta'sir qiladi (ekrandagi birlikda). */
export function adjustmentStoreMoves(lines: DocumentPlan["lines"]): StoreMoves {
  const moves: StoreMoves = { out: [], back: [] };
  for (const { row, qty } of lines) {
    const diff = qty - row.available;
    if (diff === 0) continue;
    const move = { itemId: row.item.id, name: row.item.name, amount: Math.abs(diff), unit: shownUnit(row.item) };
    (diff > 0 ? moves.out : moves.back).push(move);
  }
  return moves;
}

/** Server javobidagi `store_effect[]`: `qty` ishorali, SERVER birligida (`-30` — ombordan 30 chiqdi). */
export type StoreEffect = { itemId: number; qty: number };

/**
 * Saqlangach: server aytgan natija ekrandagi birlikda. Hisob yo'q — faqat birlik
 * (skladda karobkada turgan dona mahsuloti donaga) va ishora → yo'nalish.
 */
export function storeEffectMoves(effects: readonly StoreEffect[], rows: readonly DocumentRow[]): StoreMoves {
  const itemOf = new Map(rows.map((row) => [row.item.id, row.item]));
  const moves: StoreMoves = { out: [], back: [] };
  for (const effect of effects) {
    if (effect.qty === 0) continue;
    const item = itemOf.get(effect.itemId);
    const size = Math.abs(effect.qty);
    const move = item
      ? { itemId: item.id, name: item.name, amount: shownQuantity(item, size), unit: shownUnit(item) }
      : { itemId: effect.itemId, name: `#${effect.itemId}`, amount: size, unit: "" };
    (effect.qty < 0 ? moves.out : moves.back).push(move);
  }
  return moves;
}
