import { mapItemRef } from "@/lib/item-ref";
import type { ItemRef } from "@/lib/item-ref";
import { asPage } from "@/lib/paginate";
import { asBool, asOptionalString, asRecord } from "@/lib/parse";
import { orderProducts, ownKey, productOrderOf } from "@/lib/product-set";

/**
 * Nazoratdagi mahsulotlar katalogi (`sklad/items/?tracking=on`; egasi, 2026-12-04): bosh
 * kuryer ekranlaridagi yagona mahsulot to'plami — qoldiq nazorati yoqilgan HAMMA mahsulot.
 * Har mahsulot sklad havolasi (`ItemRef` — birlik faktlari: `stock_unit`, `pieces_per_box`,
 * `unit_label`, `count_unit`) va server tartibi bilan. Nom — `name_uz`, bo'lmasa `name`
 * (jadvallardagidek).
 */
export type TrackedProduct = ItemRef & {
  /** Server ustun tartibi (`order`); kelmasa — kalit yo'q, nom bo'yicha. */
  order?: number;
};

export function mapTrackedProduct(raw: unknown): TrackedProduct {
  const json = asRecord(raw);
  const item = mapItemRef(json);
  return { ...item, name: asOptionalString(json.name_uz) ?? item.name, ...productOrderOf(json) };
}

/**
 * Javob → nazoratdagi mahsulotlar, yagona tartibda. Server filtri ishonchsiz (hujjat 170:
 * `tracking=on` ham katalogning hammasini beradi) — `stock_tracking: true` shu yerda qayta
 * tekshiriladi (logistdagi `matrixScope` kabi); id siz va takror yozuv tashlanadi.
 */
export function trackedProductsOf(raw: unknown): TrackedProduct[] {
  const seen = new Set<number>();
  const products = asPage(raw).items.flatMap((entry) => {
    const json = asRecord(entry);
    if (!asBool(json.stock_tracking)) return [];
    const product = mapTrackedProduct(json);
    if (product.id <= 0 || seen.has(product.id)) return [];
    seen.add(product.id);
    return [product];
  });
  return orderProducts(products, null, ownKey);
}
