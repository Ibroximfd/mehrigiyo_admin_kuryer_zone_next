import { mapLogisticsRef } from "@/lib/logistics";
import type { LogisticsRef } from "@/lib/logistics";
import { asArray, asBool, asOptionalBool, asOptionalInt, asRecord, asString } from "@/lib/parse";

/**
 * Yuklash filiallari (hujjat 206 §3, `chief/order-imports/filials/`): hamma faol
 * filial, logistikasida faol logist bo'lsa. `logistics` — zakazlar qaysi logist
 * doskasiga tushadi. Eski server (yo'l yo'q) — filiallar avvalgi manbadan
 * (`sales-centers/`), logistikasiz. Sof modul.
 */
export type ImportFilial = {
  id: number;
  name: string;
  code: string;
  isMain: boolean;
  /** Eski manbada — `null` (tanlagichda logistika izohi chiqmaydi). */
  logistics: LogisticsRef | null;
  /** Filialning o'zi logistikami (`own_logistics`); kelmasa — `null`. */
  ownLogistics: boolean | null;
};

export function mapImportFilials(raw: unknown): ImportFilial[] {
  const rows = Array.isArray(raw) ? raw : asArray(asRecord(raw).results);
  const seen = new Set<number>();
  return rows.flatMap((item) => {
    const row = asRecord(item);
    const id = asOptionalInt(row.id);
    if (id === null || id <= 0 || seen.has(id)) return [];
    seen.add(id);
    return [
      {
        id,
        name: asString(row.name).trim() || `#${id}`,
        code: asString(row.code),
        isMain: asBool(row.is_main),
        logistics: mapLogisticsRef(row.logistics),
        ownLogistics: asOptionalBool(row.own_logistics),
      },
    ];
  });
}

/** Avvalgi manba (`sales-centers/`) — logistika noma'lum. */
export function importFilialsFromCenters(
  centers: readonly { id: number; name: string; code: string; isHub: boolean }[],
): ImportFilial[] {
  return centers.map((center) => ({
    id: center.id,
    name: center.name,
    code: center.code,
    isMain: center.isHub,
    logistics: null,
    ownLogistics: null,
  }));
}

/** Tanlagich ostidagi kichik matn: zakazlar qaysi logist doskasiga tushadi. */
export function logisticsHint(filial: Pick<ImportFilial, "logistics"> | null | undefined): string | undefined {
  return filial?.logistics ? `Logistika: ${filial.logistics.name}` : undefined;
}
