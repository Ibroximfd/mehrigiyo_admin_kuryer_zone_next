import {
  asArray,
  asBool,
  asInt,
  asOptionalInt,
  asRecord,
  asString,
  isRecord,
} from "@/lib/parse";
import { mapItemRef } from "@/lib/item-ref";
import type { ItemRef } from "@/lib/item-ref";
import { orderProducts } from "@/lib/product-set";

/**
 * Sklad (`21_TUZILMA_V2` §5; TZ 32 S bloki — `SKLAD_S_BLOK_2026-11-01`): bosh kuryer faqat ko'radi.
 *   • `GET sklad/me/` — `sklad {id, name, regions}` yoki `null` (biriktirilmagan — XATO EMAS, §10.1);
 *   • `GET sklad/sklads/` — faqat o'z skladi; bosh kuryerlar `chiefs[]` da (§1.1);
 *   • `GET sklad/stock/` — o'z skladi omborlari (`region`) va kuryerlari ombori (`courier`);
 *   • `GET sklad/couriers/` — o'z kuryerlari.
 * Ko'rishni asosiy filial B.L i dopusk bilan boshqaradi (`warehouse.view_courier_stores`,
 * `sklad/me.warehouse_permissions.view`).
 */

export type SkladChief = { id: number; fullName: string };

export type SkladInfo = {
  id: number;
  name: string;
  regions: string[];
  /** Biriktirilgan bosh kuryerlar — `chiefs[]` (bir nechta bo'lishi mumkin). */
  chiefs: SkladChief[];
};

/** `sklad/me/` — bosh kuryerga biriktirilgan sklad. */
export type SkladMe = {
  /** `null` — sklad biriktirilmagan yoki yopilgan (§10.1, §10.2). */
  sklad: { id: number; name: string; regions: string[] } | null;
  /** `warehouse_permissions.view` — `false` bo'lsa sklad yopiq; maydon yo'q (eski backend) — ochiq. */
  canView: boolean;
  /**
   * Kuryerga berish / qabul / tuzatish (sklad hujjati 2026-11-03 §6.2): `can_write` yoki
   * `warehouse_permissions.manage`. Dopusk ro'yxati bosh kuryerda o'qilmaydi (`grants_apply: false`).
   */
  canWrite: boolean;
};

function codes(value: unknown): string[] {
  return asArray(value)
    .map((code) => asString(code))
    .filter(Boolean);
}

/**
 * Yangi backend `sklad` obyektini beradi; eski (prod) — faqat `sklad_id` + `regions`.
 * ⚠️ `region` ga ishonilmaydi (§10.1): skladsiz bosh kuryerda ham to'ldirilgan bo'lishi
 * mumkin. Yagona belgi — `sklad == null` (eski javobda `sklad_id == null`).
 */
export function mapSkladMe(raw: unknown): SkladMe {
  const json = asRecord(raw);
  const permissions = isRecord(json.warehouse_permissions) ? json.warehouse_permissions : null;
  const canView = permissions ? asBool(permissions.view, true) : true;
  const canWrite = asBool(json.can_write) || (permissions ? asBool(permissions.manage) : false);
  if ("sklad" in json) {
    const sklad = isRecord(json.sklad) ? json.sklad : null;
    const id = sklad ? asOptionalInt(sklad.id) : null;
    return {
      sklad:
        sklad && id !== null
          ? { id, name: asString(sklad.name), regions: codes(sklad.regions).length ? codes(sklad.regions) : codes(json.regions) }
          : null,
      canView,
      canWrite,
    };
  }
  const skladId = asOptionalInt(json.sklad_id);
  return { sklad: skladId === null ? null : { id: skladId, name: "", regions: codes(json.regions) }, canView, canWrite };
}

/** `chiefs[]` — haqiqat manbai; eski javobda faqat `chief` (bitta yoki `null`). */
function mapChiefs(row: Record<string, unknown>): SkladChief[] {
  const list = Array.isArray(row.chiefs) ? row.chiefs : isRecord(row.chief) ? [row.chief] : [];
  return list.filter(isRecord).map((chief) => ({ id: asInt(chief.id), fullName: asString(chief.full_name) }));
}

/**
 * `sklads/` — server bosh kuryerga faqat o'z skladini beradi (§10). `me.sklad.id`
 * bo'yicha tanlanadi: begona qator (himoya) baribir chizilmaydi. Ro'yxat bo'sh bo'lsa —
 * `sklad/me` dagi nom va viloyatlar (ikkinchi so'rovsiz, §13).
 */
export function mapOwnSklad(raw: unknown, me: SkladMe["sklad"]): SkladInfo | null {
  if (!me) return null;
  const list = (Array.isArray(raw) ? raw : asArray(asRecord(raw).results)).filter(isRecord);
  const own = list.find((row) => asOptionalInt(row.id) === me.id);
  if (!own) return { ...me, chiefs: [] };
  const regions = codes(own.regions);
  return {
    id: me.id,
    name: asString(own.name) || me.name,
    regions: regions.length ? regions : me.regions,
    chiefs: mapChiefs(own),
  };
}

/** Sklad hodisasi (`/ws/sklad/`, §11): bosh kuryer o'rni boshqa skladga o'tdi yoki uzildi. */
export type SkladChangedEvent = { chiefId: number; skladId: number | null };

export function parseSkladChanged(raw: unknown): SkladChangedEvent | null {
  const json = asRecord(raw);
  if (json.type !== "sklad_changed") return null;
  const chiefId = asOptionalInt(json.chief_id);
  return chiefId === null ? null : { chiefId, skladId: asOptionalInt(json.sklad_id) };
}

export type CourierStock = {
  courier: { id: number; fullName: string; onShift: boolean };
  onHand: number;
  items: Array<{ item: ItemRef; quantity: number }>;
};

export function mapCourierStock(raw: unknown): CourierStock {
  const json = asRecord(raw);
  return {
    courier: {
      id: asInt(json.id),
      fullName: asString(json.full_name),
      onShift: asBool(json.on_shift),
    },
    onHand: asInt(json.on_hand),
    items: asArray(json.items)
      .map((entry) => {
        const row = asRecord(entry);
        return { item: mapItemRef(row.item), quantity: asInt(row.quantity) };
      })
      // Minus ham ko'rinadi — «kuryer qancha qarzdor» (sklad qo'llanmasi 2026-11-03); faqat 0 yashiriladi.
      .filter((row) => row.quantity !== 0),
  };
}

/** `stock/` qatori: ombor × mahsulot. */
export type StockCell = {
  kind: "region" | "courier";
  location: { id: number; name: string };
  item: ItemRef;
  onHand: number;
  minQuantity: number;
  isLow: boolean;
};

export function mapStockCell(raw: unknown): StockCell {
  const json = asRecord(raw);
  return {
    kind:
      asString(asRecord(json.location).kind) === "courier"
        ? "courier"
        : "region",
    location: { id: asInt(asRecord(json.location).id), name: asString(asRecord(json.location).name) },
    item: mapItemRef(json.item),
    onHand: asInt(json.on_hand),
    minQuantity: asInt(json.min_quantity),
    isLow: asBool(json.is_low),
  };
}

/** Sklad qoldig'i mahsulot bo'yicha (faqat sklad omborlari, kuryerlarnikisiz). */
export type SkladStockRow = {
  item: ItemRef;
  inSklad: number;
  withCouriers: number;
  /** Kam qoldiq chegarasi — omborlar minimumining eng kattasi (sklad birligida); 0 — chegara yo'q. */
  minQuantity: number;
  isLow: boolean;
};

/**
 * Sklad qoldig'i: `region` omborlari mahsulot bo'yicha yig'iladi, kuryerlardagi — kuryerlar omboridan.
 * Faqat kuryerlar qo'lidagi mahsulot (omborda katagi yo'q) ham qator bo'ladi — omborda 0
 * (egasi, 2026-12-04: mahsulot bir ekranda bor, boshqasida yo'q bo'lmasin). Tartib — yagona
 * (`compareProducts`: `order`, nom `uz`, `id`); katalog bilan qayta tartib — ekranda.
 */
export function skladStockRows(
  cells: readonly StockCell[],
  couriers: readonly CourierStock[],
): SkladStockRow[] {
  const regionCells = cells.filter((cell) => cell.kind === "region");
  const byItem = new Map<number, SkladStockRow>();
  // Sklad bitta (model «a»): birlashgan viloyat omborlari bo'sh qoladi va o'zi «kam» deb
  // belgilanadi. Shuning uchun «kam» — yig'indi bo'yicha: jami qoldiq eng katta minimumdan past.
  const minByItem = new Map<number, number>();
  for (const cell of regionCells) {
    const row = byItem.get(cell.item.id) ?? {
      item: cell.item,
      inSklad: 0,
      withCouriers: 0,
      minQuantity: 0,
      isLow: false,
    };
    byItem.set(cell.item.id, { ...row, inSklad: row.inSklad + cell.onHand });
    minByItem.set(
      cell.item.id,
      Math.max(minByItem.get(cell.item.id) ?? 0, cell.minQuantity),
    );
  }
  for (const [id, row] of byItem) {
    const min = minByItem.get(id) ?? 0;
    byItem.set(id, { ...row, minQuantity: min, isLow: min > 0 && row.inSklad < min });
  }
  for (const stock of couriers) {
    for (const entry of stock.items) {
      const row = byItem.get(entry.item.id) ?? { item: entry.item, inSklad: 0, withCouriers: 0, minQuantity: 0, isLow: false };
      byItem.set(entry.item.id, { ...row, withCouriers: row.withCouriers + entry.quantity });
    }
  }
  return orderProducts([...byItem.values()], null, (row) => row.item);
}

export type ChiefSklad =
  /** Sklad biriktirilmagan — bo'sh holat, xato emas (§10.1). */
  | { kind: "unassigned" }
  /** `warehouse_permissions.view: false` — sklad menyusi yopiq (§5.2). */
  | { kind: "forbidden" }
  | {
      kind: "ready";
      sklad: SkladInfo;
      stock: SkladStockRow[];
      couriers: CourierStock[];
      /** Kuryerga berish / qabul / tuzatish tugmalari. */
      canWrite: boolean;
      /** Sklad ombori — kuryerga berish/qabul shu yerdan (mol turgan, eng ko'p qoldiqli ombor). */
      store: { id: number; name: string } | null;
    };

/** Sklad ombori: skladdagi eng ko'p qoldiqli `region` ombori (bitta sklad — bitta joy). */
export function skladStore(cells: readonly StockCell[]): { id: number; name: string } | null {
  const totals = new Map<number, { id: number; name: string; onHand: number }>();
  for (const cell of cells) {
    if (cell.kind !== "region" || !cell.location.id) continue;
    const row = totals.get(cell.location.id) ?? { ...cell.location, onHand: 0 };
    totals.set(cell.location.id, { ...row, onHand: row.onHand + cell.onHand });
  }
  const best = [...totals.values()].sort((a, b) => b.onHand - a.onHand)[0];
  return best ? { id: best.id, name: best.name } : null;
}

/* ---------- Kuryer kirim so'rovlari (sklad hujjati 2026-11-03 §4) ---------- */

export type LoadRequestStatus = "pending" | "approved" | "rejected";

export type LoadRequest = {
  id: number;
  status: LoadRequestStatus;
  courier: { id: number; fullName: string; phone: string };
  location: { id: number; name: string } | null;
  note: string;
  rejectReason: string;
  /** `approvedQuantity` — `null` gacha qaror yo'q; ikkalasi ham qoladi (nizo uchun dalil). */
  /** `packageSize` — har safar javobdan (`item.package_size`), 1 = karobkasiz (hujjat 44 §2). */
  lines: Array<{ item: ItemRef; packageSize: number; quantity: number; approvedQuantity: number | null }>;
  totalQty: number;
  approvedQty: number;
  createdAt: string;
  decidedAt: string | null;
};

function asLoadStatus(value: unknown): LoadRequestStatus {
  return value === "approved" || value === "rejected" ? value : "pending";
}

export function mapLoadRequest(raw: unknown): LoadRequest {
  const json = asRecord(raw);
  const courier = asRecord(json.courier);
  const location = isRecord(json.location) ? json.location : null;
  return {
    id: asInt(json.id),
    status: asLoadStatus(json.status),
    courier: { id: asInt(courier.id), fullName: asString(courier.full_name), phone: asString(courier.phone) },
    location: location ? { id: asInt(location.id), name: asString(location.name) } : null,
    note: asString(json.note),
    rejectReason: asString(json.reject_reason),
    lines: asArray(json.lines).map((entry) => {
      const row = asRecord(entry);
      return {
        item: mapItemRef(row.item ?? { id: row.item_id }),
        packageSize: Math.max(1, asInt(asRecord(row.item).package_size, 1)),
        quantity: asInt(row.quantity),
        approvedQuantity: asOptionalInt(row.approved_quantity),
      };
    }),
    totalQty: asInt(json.total_qty),
    approvedQty: asInt(json.approved_qty),
    createdAt: asString(json.created_at),
    decidedAt: json.decided_at ? asString(json.decided_at) : null,
  };
}

/** `409 insufficient_stock` dagi `shortages[]` — qaysi mahsulot qancha yetmaydi. */
export function mapShortages(data: unknown): Array<{ name: string; need: number; available: number }> {
  return asArray(asRecord(data).shortages).map((entry) => {
    const row = asRecord(entry);
    return { name: asString(row.name), need: asInt(row.need), available: asInt(row.available) };
  });
}
