import { mapSalesCenter } from "@/features/sales-centers/types";
import type { SalesCenter } from "@/features/sales-centers/types";
import { parseDate } from "@/lib/format";
import { isoDayOrNull, mapChainStart, mapLogisticsRef } from "@/lib/logistics";
import type { ChainStart, LogisticsRef } from "@/lib/logistics";
import {
  asArray,
  asBool,
  asOptionalInt,
  asOptionalNumber,
  asOptionalString,
  asRecord,
  asString,
  isRecord,
} from "@/lib/parse";

/**
 * «Filiallar hisoboti» (hujjat 178 A, javob 187): bosh kuryer zakazlari
 * filial (markaz) kesimida — holat sonlari, manzillar, pul va `own` filialda
 * alohida pul zanjiri. Hamma son serverdan, sayt hech narsani qo'shmaydi va
 * ayirmaydi: kalit kelmasa — `null`, ekranda «—» (178 A.2 qoidasi). Sof modul.
 */

// ── Bloklar (178 A.2) ────────────────────────────────────────────────────────

/** Holat sonlari: `received/delivered/refused` — davr bo'yicha; qolgani — joriy holat. */
export type FilialOrders = {
  received: number | null;
  incoming: number | null;
  onRoad: number | null;
  inReview: number | null;
  delivered: number | null;
  refused: number | null;
  /**
   * «Yo'lda qolganlar» — hozir yopilmaganlar (`incoming + on_road + in_review`,
   * hujjat 190 §3). Server hisoblaydi; kalit kelmasa (eski server) — `null`, chizilmaydi.
   */
  undelivered: number | null;
  /** «Shoshilinch (hozir)» — hozir faol shoshilinchlar (197 H8); kalit kelmasa — `null`, chizilmaydi. */
  urgent: number | null;
};

/** Manzillar (149 Q2 dagi to'rt son): `addressesTotal = delivered + extra + refused` (server). */
export type FilialAddresses = {
  deliveredOrders: number | null;
  extraAddressesTotal: number | null;
  refusedAddresses: number | null;
  addressesTotal: number | null;
};

/**
 * Pul (187 §3). `salesAmount` — skidkadan keyingi sotuv; `dueAmount = sotuv − onlayn`
 * (karta ayirilmaydi, faqat ma'lumot). Zanjir kalitlari (`openingDebt`, `dueTotal`,
 * `handedOver`, `closingDebt`) faqat `own` filialda son, `hub` da `null`.
 */
export type FilialMoney = {
  salesAmount: number | null;
  onlineAmount: number | null;
  cardAmount: number | null;
  discountAmount: number | null;
  /** Tasdiqlanmagan (kuryer bosgan, hali yopilmagan) sotuv — `salesAmount` ichida, faqat ma'lumot. */
  pendingSalesAmount: number | null;
  dueAmount: number | null;
  openingDebt: number | null;
  dueTotal: number | null;
  handedOver: number | null;
  closingDebt: number | null;
};

/**
 * Fayldan yuklash (`last_import`, filial sahifasida `imports[]`, 197 A11). Hamma
 * son serverdan; eski server bermagan kalit — `null`, chizilmaydi.
 */
export type FilialImport = {
  id: number;
  fileName: string;
  rowsTotal: number | null;
  created: number | null;
  skipped: number | null;
  totalAmount: number | null;
  at: Date | null;
  by: { id: number | null; fullName: string } | null;
  committedAt: Date | null;
  deliveryDate: string | null;
  /** Yuklash bekor qilingan (undo, 189 §1.7). */
  undone: boolean;
};

/**
 * Karta (hujjat 216): bitta karta = bitta LOGISTIKA — hub va uning markazlari
 * jamlangan (Qo'qon 1 + 2 + 3), `own` filial — o'z kartasi. Sonlar serverda
 * jamlangan, sayt qo'shmaydi.
 */
export type FilialCard = {
  filial: SalesCenter;
  orders: FilialOrders;
  addresses: FilialAddresses;
  money: FilialMoney;
  lastImport: FilialImport | null;
  /** Logistika kartasimi (`true`) yoki boshqa logistikaga bog'langan `own` markaz (`false`); eski server — `null`. */
  logistics: boolean | null;
  /**
   * Kartaga kirgan markazlar, logistikaning o'zi birinchi (216 §3). Son ostidagi ro'yxat shu
   * markazlarning hammasi bilan ochiladi — kartadagi son bilan teng bo'lsin. Eski server — `[]`.
   */
  centerIds: number[];
  /** Shu logistika bo'yicha logist Kassasi zanjiri (`hub_settlements[]` qatorining o'zi); faoliyat yo'q — `null`. */
  logisticsSettlement: HubSettlement | null;
};

/**
 * Hub filiallar zanjiri — logist Kassasidagi shu bosh kuryer qatori (187 §3,
 * faqat o'qish). Hujjat 206 dan har LOGISTIKA alohida zanjir
 * (`hub_settlements[]`): o'sha logistika logist Kassasi bilan aynan bir xil.
 */
export type HubSettlement = {
  /** Qaysi logistika zanjiri (206); eski yagona `hub_settlement` da — `null`. */
  logistics: LogisticsRef | null;
  filialIds: number[];
  openingDebt: number | null;
  dueAmount: number | null;
  dueTotal: number | null;
  handedOver: number | null;
  closingDebt: number | null;
  since: string | null;
  /** «Karta (bosh kuryer yozgan)» — `online_manual` (192 §3.5); kalit kelmasa — `null`. */
  onlineManual: number | null;
  /**
   * Logist Kassasi qoidasi (hujjat 190 §2, 192 §3.5): kesim kunidan oldingi
   * kunlarda «Topshirish kerak» dan ayirilgan karta (`online_manual_deducted`).
   * Kalit kelmasa — `null`.
   */
  onlineManualDeducted: number | null;
  /** Karta davrda butunlay «sotuv ichida»mi (`card_in_due`); kalit kelmasa — `null`. */
  cardInDue: boolean | null;
  /** Kesim kuni (`card_included_from`): shu kundan karta sotuv ichida. Faqat serverdan. */
  cardIncludedFrom: string | null;
  /** Shu logistika bilan qarz zanjiri qaysi kundan (`chain_since`, 206); kelmasa — `null`. */
  chainSince: string | null;
  /** Egasi qo'ygan zanjir boshi (`chain_start`): undan oldingi qarz hisobga olinmaydi. */
  chainStart: ChainStart | null;
  /**
   * Kesim kuni eski umumiy zanjirdan o'tgan qarz (`cutover_carry_in`): asosiy
   * logistikada son, boshqalarida `0`; davr kesimga tegmasa — `null`.
   */
  cutoverCarryIn: number | null;
};

export type FilialReport = {
  dateFrom: string;
  dateTo: string;
  filials: FilialCard[];
  hubSettlement: HubSettlement | null;
  /**
   * Har logistika zanjiri (206 §2, `hub_settlements[]`). Kalit kelmasa (eski
   * server) — `null`: eski yagona `hubSettlement` ko'rsatiladi.
   */
  hubSettlements: HubSettlement[] | null;
  totals: { orders: FilialOrders; addresses: FilialAddresses; money: FilialMoney };
};

// ── Filial sahifasi (178 A.3, 187 §4) ───────────────────────────────────────

export type FilialDay = {
  date: string;
  orders: Pick<FilialOrders, "received" | "delivered" | "refused">;
  addresses: FilialAddresses;
  money: FilialMoney;
};

export type FilialCourierRow = {
  /** `null` — kuryersiz (bosh kuryerning o'zida yopilgan) zakazlar. */
  courier: { id: number; fullName: string } | null;
  region: string | null;
  orders: Pick<FilialOrders, "onRoad" | "delivered" | "refused">;
  addresses: FilialAddresses;
  money: FilialMoney;
};

export type QtyCell = { qty: number | null; pieces: number | null };

export type FilialProductRow = {
  id: number;
  name: string;
  order: number | null;
  sold: QtyCell;
  gift: QtyCell;
  amount: number | null;
};

export type RefusalReasonRow = { code: string | null; reason: string; count: number | null };

export type FilialHandover = {
  id: number;
  date: string;
  amount: number | null;
  note: string | null;
  by: { id: number | null; fullName: string } | null;
  at: Date | null;
  /** Faqat o'zi yozgan va yozilgan kuni (server hal qiladi). */
  canDelete: boolean;
  /** Bekor qilingan yozuv ro'yxatda qoladi, summaga kirmaydi (197 B5). */
  cancelled: boolean;
  cancelledAt: Date | null;
};

export type FilialDetail = FilialCard & {
  dateFrom: string;
  dateTo: string;
  days: FilialDay[];
  couriers: FilialCourierRow[];
  products: FilialProductRow[];
  refusalReasons: RefusalReasonRow[];
  handovers: FilialHandover[];
  imports: FilialImport[];
};

// ── Mapperlar ───────────────────────────────────────────────────────────────

const num = asOptionalNumber;

export function mapFilialOrders(raw: unknown): FilialOrders {
  const json = asRecord(raw);
  return {
    received: num(json.received),
    incoming: num(json.incoming),
    onRoad: num(json.on_road),
    inReview: num(json.in_review),
    delivered: num(json.delivered),
    refused: num(json.refused),
    undelivered: num(json.undelivered),
    urgent: num(json.urgent),
  };
}

export function mapFilialAddresses(raw: unknown): FilialAddresses {
  const json = asRecord(raw);
  return {
    deliveredOrders: num(json.delivered_orders),
    extraAddressesTotal: num(json.extra_addresses_total),
    refusedAddresses: num(json.refused_addresses),
    addressesTotal: num(json.addresses_total),
  };
}

export function mapFilialMoney(raw: unknown): FilialMoney {
  const json = asRecord(raw);
  return {
    salesAmount: num(json.sales_amount),
    onlineAmount: num(json.online_amount),
    cardAmount: num(json.card_amount),
    discountAmount: num(json.discount_amount),
    pendingSalesAmount: num(json.pending_sales_amount),
    dueAmount: num(json.due_amount),
    openingDebt: num(json.opening_debt),
    dueTotal: num(json.due_total),
    handedOver: num(json.handed_over),
    closingDebt: num(json.closing_debt),
  };
}

/** Shaxs — `{id, full_name}` yoki faqat ism satri; yo'q bo'lsa `null`. */
function mapPerson(raw: unknown): { id: number | null; fullName: string } | null {
  if (isRecord(raw)) return { id: asOptionalInt(raw.id), fullName: asString(raw.full_name ?? raw.name) };
  const name = asOptionalString(raw);
  return name ? { id: null, fullName: name } : null;
}

function mapFilialImport(raw: unknown): FilialImport | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id);
  if (id === null) return null;
  return {
    id,
    fileName: asString(raw.file_name).trim(),
    rowsTotal: num(raw.rows_total),
    created: num(raw.created),
    skipped: num(raw.skipped),
    totalAmount: num(raw.total_amount),
    at: parseDate(raw.at),
    by: mapPerson(raw.by),
    committedAt: parseDate(raw.committed_at),
    deliveryDate: isoDay(raw.delivery_date),
    undone: asBool(raw.undone),
  };
}

function isoDay(value: unknown): string | null {
  const text = asString(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

/** Karta — `filial` obyekti yo'q yoki id siz bo'lsa tashlanadi (bosib bo'lmaydi). */
export function mapFilialCard(raw: unknown): FilialCard | null {
  const json = asRecord(raw);
  const filial = mapSalesCenter(json.filial);
  if (!filial) return null;
  return {
    filial,
    orders: mapFilialOrders(json.orders),
    addresses: mapFilialAddresses(json.addresses),
    money: mapFilialMoney(json.money),
    lastImport: mapFilialImport(json.last_import),
    logistics: typeof json.logistics === "boolean" ? json.logistics : null,
    centerIds: asArray(json.center_ids)
      .map((id) => asOptionalInt(id))
      .filter((id): id is number => id !== null),
    logisticsSettlement: mapHubSettlement(json.logistics_settlement),
  };
}

export function mapHubSettlement(raw: unknown): HubSettlement | null {
  if (!isRecord(raw)) return null;
  return {
    logistics: mapLogisticsRef(raw.logistics),
    filialIds: asArray(raw.filial_ids)
      .map((id) => asOptionalInt(id))
      .filter((id): id is number => id !== null),
    openingDebt: num(raw.opening_debt),
    dueAmount: num(raw.due_amount),
    dueTotal: num(raw.due_total),
    handedOver: num(raw.handed_over),
    closingDebt: num(raw.closing_debt),
    since: isoDay(raw.since),
    onlineManual: num(raw.online_manual),
    onlineManualDeducted: num(raw.online_manual_deducted),
    cardInDue: typeof raw.card_in_due === "boolean" ? raw.card_in_due : null,
    cardIncludedFrom: isoDay(raw.card_included_from),
    chainSince: isoDayOrNull(raw.chain_since),
    chainStart: mapChainStart(raw.chain_start),
    cutoverCarryIn: num(raw.cutover_carry_in),
  };
}

/** `hub_settlements[]` — server tartibida; logistikasiz element tashlanadi (qaysi zanjir ekani noma'lum). */
function mapHubSettlements(raw: unknown): HubSettlement[] | null {
  if (!Array.isArray(raw)) return null;
  return raw
    .map(mapHubSettlement)
    .filter((item): item is HubSettlement => item !== null && item.logistics !== null);
}

/** Kartalar tartibi — serverniki (hub birinchi, 187 §3); sayt saralamaydi. */
export function mapFilialReport(raw: unknown): FilialReport {
  const json = asRecord(raw);
  const totals = asRecord(json.totals);
  return {
    dateFrom: asString(json.date_from),
    dateTo: asString(json.date_to),
    filials: asArray(json.filials)
      .map(mapFilialCard)
      .filter((card): card is FilialCard => card !== null),
    hubSettlement: mapHubSettlement(json.hub_settlement),
    hubSettlements: mapHubSettlements(json.hub_settlements),
    totals: {
      orders: mapFilialOrders(totals.orders),
      addresses: mapFilialAddresses(totals.addresses),
      money: mapFilialMoney(totals.money),
    },
  };
}

function mapQty(raw: unknown): QtyCell {
  const json = asRecord(raw);
  return { qty: num(json.qty), pieces: num(json.pieces) };
}

export function mapFilialHandover(raw: unknown): FilialHandover | null {
  const json = asRecord(raw);
  const id = asOptionalInt(json.id);
  if (id === null) return null;
  const cancelled = asBool(json.cancelled);
  return {
    id,
    date: asString(json.date),
    amount: num(json.amount),
    note: asOptionalString(json.note),
    by: mapPerson(json.by),
    at: parseDate(json.at),
    // Bekor qilingan yozuvni qayta bekor qilib bo'lmaydi — tugma chizilmaydi.
    canDelete: asBool(json.can_delete) && !cancelled,
    cancelled,
    cancelledAt: parseDate(json.cancelled_at),
  };
}

export function mapFilialDetail(raw: unknown): FilialDetail | null {
  const json = asRecord(raw);
  const card = mapFilialCard(json);
  if (!card) return null;
  return {
    ...card,
    dateFrom: asString(json.date_from),
    dateTo: asString(json.date_to),
    days: asArray(json.days).flatMap((item) => {
      const day = asRecord(item);
      const date = isoDay(day.date);
      if (!date) return [];
      const orders = mapFilialOrders(day.orders);
      return [
        {
          date,
          orders: { received: orders.received, delivered: orders.delivered, refused: orders.refused },
          addresses: mapFilialAddresses(day.addresses),
          money: mapFilialMoney(day.money),
        },
      ];
    }),
    couriers: asArray(json.couriers).map((item) => {
      const row = asRecord(item);
      const courier = asRecord(row.courier);
      const courierId = asOptionalInt(courier.id);
      const orders = mapFilialOrders(row.orders);
      return {
        courier: isRecord(row.courier) && courierId !== null ? { id: courierId, fullName: asString(courier.full_name ?? courier.name) } : null,
        region: asOptionalString(row.region),
        orders: { onRoad: orders.onRoad, delivered: orders.delivered, refused: orders.refused },
        addresses: mapFilialAddresses(row.addresses),
        money: mapFilialMoney(row.money),
      };
    }),
    products: asArray(json.products).flatMap((item) => {
      const row = asRecord(item);
      const id = asOptionalInt(row.id);
      if (id === null) return [];
      return [{ id, name: asString(row.name), order: num(row.order), sold: mapQty(row.sold), gift: mapQty(row.gift), amount: num(row.amount) }];
    }),
    refusalReasons: asArray(json.refusal_reasons).map((item) => {
      const row = asRecord(item);
      return { code: asOptionalString(row.code), reason: asString(row.reason), count: num(row.count) };
    }),
    handovers: asArray(json.handovers)
      .map(mapFilialHandover)
      .filter((row): row is FilialHandover => row !== null),
    imports: asArray(json.imports)
      .map(mapFilialImport)
      .filter((row): row is FilialImport => row !== null),
  };
}

/** `POST handovers/` → `{handover, money}`; `DELETE` → `{money}`. */
export function mapHandoverResult(raw: unknown): { handover: FilialHandover | null; money: FilialMoney | null } {
  const json = asRecord(raw);
  return {
    handover: isRecord(json.handover) ? mapFilialHandover(json.handover) : null,
    money: isRecord(json.money) ? mapFilialMoney(json.money) : null,
  };
}

// ── Ko'rinish qoidalari ─────────────────────────────────────────────────────

/** Alohida pul zanjiri (`own`) — «Topshirdim» va qarz qatorlari faqat shunda. */
export function isOwnSettlement(filial: Pick<SalesCenter, "settlement">): boolean {
  return filial.settlement === "own";
}

/**
 * Qarz katagini chizish kerakmi: `own` filial va server son bergan. `hub`
 * filialda zanjir kalitlari `null` — kataklar umuman chizilmaydi (187 §3).
 */
export function hasOwnChain(card: Pick<FilialCard, "filial" | "money">): boolean {
  return isOwnSettlement(card.filial) && card.money.closingDebt !== null;
}
