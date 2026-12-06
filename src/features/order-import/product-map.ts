import { parseDate } from "@/lib/format";
import { asArray, asOptionalInt, asRecord, asString, isRecord } from "@/lib/parse";

import { mapPerson, mapRef } from "./types";
import type { Person, Ref } from "./types";

/**
 * Mahsulot mosliklari (189 B.4, javob 192 §4.5): fayldagi xom nom → katalog
 * mahsuloti, filial bo'yicha eslab qolingan. Bosh kuryer qatorda mahsulotni
 * qo'lda tanlaganda server o'zi saqlaydi; bu yerda faqat ko'rish va o'chirish.
 * Tartib — serverniki (nom kaliti bo'yicha). Sof modul.
 */

export type ProductMapping = {
  id: number;
  rawName: string;
  product: Ref | null;
  /** `piece` — donalab; bo'sh — katalog birligi. */
  piece: boolean;
  filial: Ref | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  /** Kim saqlagan (o'rin); eski server yoki noma'lum — `null`. */
  by: Person | null;
};

/** Yangi kalit `product: {id, name}`; eski server — `product_id` + `product_name`. */
function mapProduct(raw: Record<string, unknown>): Ref | null {
  const nested = mapRef(raw.product);
  if (nested) return nested;
  return mapRef({ id: raw.product_id, name: raw.product_name });
}

export function mapProductMapping(raw: unknown): ProductMapping | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id);
  if (id === null) return null;
  return {
    id,
    rawName: asString(raw.raw_name).trim(),
    product: mapProduct(raw),
    piece: asString(raw.unit).trim() === "piece",
    filial: mapRef(raw.filial),
    createdAt: parseDate(raw.created_at),
    updatedAt: parseDate(raw.updated_at),
    by: mapPerson(raw.by),
  };
}

/** `{results: [...]}` yoki to'g'ridan-to'g'ri ro'yxat. */
export function mapProductMappings(raw: unknown): ProductMapping[] {
  const list = Array.isArray(raw) ? raw : asArray(asRecord(raw).results);
  return list.map(mapProductMapping).filter((item): item is ProductMapping => item !== null);
}

/** Qidiruv — xom nom yoki mahsulot nomi bo'yicha (server tartibi saqlanadi). */
export function matchesMapping(mapping: Pick<ProductMapping, "rawName" | "product">, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return true;
  return (
    mapping.rawName.toLocaleLowerCase().includes(needle) ||
    (mapping.product?.name.toLocaleLowerCase().includes(needle) ?? false)
  );
}
