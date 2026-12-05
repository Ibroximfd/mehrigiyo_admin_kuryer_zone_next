import { asOptionalInt } from "@/lib/parse";

/**
 * Mahsulotlar to'plami va yagona tartib (egasi, 2026-12-04): bosh kuryer hamma filial bilan
 * ishlaydi — mahsulot ishlatiladigan har ekranda (Sklad, Sotuv jadvali, Moliya, kuryer
 * hujjati, zakazlar filtri) to'plam bitta va tartib bitta. Qoldig'i yoki sotuvi 0 bo'lgan
 * mahsulot ham ko'rinadi (nol ustun/qator): bir ekranda bor, boshqasida yo'q — jiddiy xato.
 *
 * Bu yerda faqat to'plam va tartib — son qo'shilmaydi va hisoblanmaydi (faqat server sonlari);
 * katalogdan qo'shilgan mahsulotning hamma katagi 0. Sof modul.
 */

/** Tartib kaliti: server `order` i (yo'g'i oxirida) → nom (`uz`) → `id`. */
export type ProductSortKey = { id: number; name: string; order?: number };

export function compareProducts(a: ProductSortKey, b: ProductSortKey): number {
  const left = a.order ?? Number.POSITIVE_INFINITY;
  const right = b.order ?? Number.POSITIVE_INFINITY;
  if (left !== right) return left < right ? -1 : 1;
  return a.name.localeCompare(b.name, "uz") || a.id - b.id;
}

/** Javobdagi `order` (ustun tartibi) — faqat son bo'lsa; aks holda kalit yo'q (taxmin qilinmaydi). */
export function productOrderOf(json: Readonly<Record<string, unknown>>): { order?: number } {
  const order = asOptionalInt(json.order);
  return order === null ? {} : { order };
}

/**
 * Yagona tartib. `order` — javobniki (server hisobot ustunlari tartibi, javob 174 §1: hamma
 * endpointda bitta qoida); javobda yo'q bo'lsa — katalogniki. Nom (teng `order` da) —
 * katalogniki, shunda har ekranda bir xil o'rinda. Katalog mahsulotida `order` yo'q (174:
 * modelda maydon yo'q) — katalog kaliti javob tartibini bosib ketmasin. Kirish ro'yxati
 * o'zgartirilmaydi.
 */
export function orderProducts<T>(
  list: readonly T[],
  catalog: readonly ProductSortKey[] | null,
  keyOf: (entry: T) => ProductSortKey,
): T[] {
  const known = new Map((catalog ?? []).map((product) => [product.id, product] as const));
  return list
    .map((entry) => {
      const own = keyOf(entry);
      const listed = known.get(own.id);
      const order = own.order ?? listed?.order;
      const key: ProductSortKey = { id: own.id, name: listed?.name ?? own.name, ...(order === undefined ? {} : { order }) };
      return { entry, key };
    })
    .sort((a, b) => compareProducts(a.key, b.key))
    .map(({ entry }) => entry);
}

/**
 * Ekran mahsulotlari = ekranning o'z ro'yxati (server javobidan) ∪ katalog. Server yozuvi
 * ustun (birligi va nomi — o'sha javobniki); katalogda bor, javobda yo'q mahsulot —
 * `fromCatalog` bilan nol yozuv. Takrorsiz (birinchisi qoladi), yagona tartibda.
 * Katalog `null` (bosh kuryerga yopiq yoki hali kelmagan) — faqat o'z ro'yxati, shu tartibda.
 */
export function mergeProducts<T, C extends ProductSortKey>(
  list: readonly T[],
  catalog: readonly C[] | null,
  fromCatalog: (product: C) => T,
  keyOf: (entry: T) => ProductSortKey,
): T[] {
  const byId = new Map<number, T>();
  for (const entry of list) {
    const id = keyOf(entry).id;
    if (!byId.has(id)) byId.set(id, entry);
  }
  for (const product of catalog ?? []) {
    if (!byId.has(product.id)) byId.set(product.id, fromCatalog(product));
  }
  return orderProducts([...byId.values()], catalog, keyOf);
}

/** O'zi kalit bo'lgan yozuv (`{id, name, order?}`) uchun `keyOf`. */
export function ownKey<T extends ProductSortKey>(entry: T): ProductSortKey {
  return entry;
}
