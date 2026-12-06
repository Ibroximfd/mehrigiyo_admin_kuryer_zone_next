import { parseDate } from "@/lib/format";
import { asArray, asBool, asInt, asOptionalInt, asOptionalNumber, asOptionalString, asRecord, asString, isRecord } from "@/lib/parse";

/**
 * Birlashtirilgan manzil — backendda «to'xtash» (`stop`, hujjat 188 §2;
 * logistdagi 76/129 bilan bir qoida). Bir mijozning ikki zakazi (masalan
 * Qo'qon 1 va Toshkent 1 dan) bitta manzil bo'ladi — kuryer bir marta boradi.
 * Zakazlar o'zicha qoladi: pul, sklad, hisobot — har biri o'z markaziga.
 *
 * Qamrov — shu bosh kuryerning zakazlari (server cheklaydi): to'xtashdagi
 * boshqa bosh kuryer zakazi bu yerda ko'rinmaydi. Sof modul.
 */

export type StopStatus = "open" | "delivered" | "cancelled";

export const STOP_STATUS_FILTERS = [
  { value: "open", label: "Ochiq" },
  { value: "delivered", label: "Yetkazilgan" },
  { value: "cancelled", label: "Tarqatilgan" },
  { value: "all", label: "Hammasi" },
] as const;

export type StopStatusFilter = (typeof STOP_STATUS_FILTERS)[number]["value"];

export function isStopStatusFilter(value: string | null | undefined): value is StopStatusFilter {
  return STOP_STATUS_FILTERS.some((item) => item.value === value);
}

const STOP_STATUS_LABELS: Record<StopStatus, string> = {
  open: "Ochiq",
  delivered: "Yetkazilgan",
  cancelled: "Tarqatilgan",
};

export function stopStatusLabel(status: string): string {
  return STOP_STATUS_LABELS[status as StopStatus] ?? status;
}

export type StopCourier = { id: number; fullName: string };
export type StopFilial = { id: number; name: string };

/** To'xtash yoki taklif ichidagi zakaz (188 §2.1/§2.2). */
export type StopOrder = {
  id: string;
  orderNumber: string;
  status: string;
  /** Kuryer natijasi (`none` — hali bosmagan); taklifda kelmaydi — `null`. */
  courierOutcome: string | null;
  createdAt: Date | null;
  courier: StopCourier | null;
  salesFilial: StopFilial | null;
  payableAmount: number | null;
};

export type DeliveryStop = {
  id: number;
  status: string;
  /** `YYYY-MM-DD`. */
  date: string;
  addressText: string;
  courier: StopCourier | null;
  orderIds: string[];
  orderNumbers: string[];
  /** Server sonlari — shu bosh kuryer zakazlari bo'yicha (188 §2.1). */
  ordersCount: number;
  openCount: number;
  payableTotal: number | null;
  deliveredAt: Date | null;
  orders: StopOrder[];
};

/** Berish javobidagi qisqa iz (`stop: {id, order_ids}`, 188 §3). */
export type StopRef = { id: number; orderIds: string[] };

/**
 * Taklif asosi: `phone_address` — bir telefon va bir manzil (kunga, kuryerga
 * bog'liq emas); `address` — bir kuryer, bir kun, bir manzil, telefon boshqa.
 */
export type SuggestionMatch = "phone_address" | "address";

export type StopSuggestion = {
  match: SuggestionMatch;
  date: string;
  crossDay: boolean;
  addressText: string;
  clientName: string | null;
  clientPhone: string | null;
  courier: StopCourier | null;
  /** Zakazlar ≥2 xil haqiqiy kuryerda (`couriers_differ`). */
  couriersDiffer: boolean;
  /** Kamida bitta zakaz kuryersiz (`couriers_missing`). */
  couriersMissing: boolean;
  orderIds: string[];
  orderNumbers: string[];
  orders: StopOrder[];
};

/**
 * Taklifni birlashtirish yo'li:
 *   `ready`          — bir bosishda. `courierId` — manzil shu kuryerda (kuryersizlar
 *                      ham unga o'tadi); `null` — kuryersiz manzil «Kelganlar»da turadi,
 *                      keyin bittasiga kuryer berilsa hammasi birga ketadi (129 §4.2);
 *   `choose_courier` — zakazlar ≥2 xil kuryerda: qaysi kuryerda qolishini tanlaysiz.
 */
export type SuggestionState =
  | { kind: "ready"; courierId: number | null; note: string | null }
  | { kind: "choose_courier"; couriers: StopCourier[] };

/** Zakazlardagi turli haqiqiy kuryerlar (id bo'yicha bittadan, kelgan tartibda). */
export function suggestionCouriers(suggestion: Pick<StopSuggestion, "orders" | "courier">): StopCourier[] {
  const byId = new Map<number, StopCourier>();
  for (const order of suggestion.orders) {
    if (order.courier && !byId.has(order.courier.id)) byId.set(order.courier.id, order.courier);
  }
  if (byId.size === 0 && suggestion.courier) byId.set(suggestion.courier.id, suggestion.courier);
  return [...byId.values()];
}

export function suggestionState(suggestion: Pick<StopSuggestion, "orders" | "courier" | "couriersDiffer" | "couriersMissing">): SuggestionState {
  const couriers = suggestionCouriers(suggestion);
  if (suggestion.couriersDiffer || couriers.length > 1) return { kind: "choose_courier", couriers };
  const [only] = couriers;
  if (only) {
    return {
      kind: "ready",
      courierId: only.id,
      note: suggestion.couriersMissing ? "Kuryersiz zakazlar ham shu kuryerga o'tadi" : null,
    };
  }
  return {
    kind: "ready",
    courierId: null,
    note: "Manzil kuryersiz bo'ladi — zakazlardan biriga kuryer berilsa, hammasi o'sha kuryerga o'tadi",
  };
}

/** Guruh kaliti — bir taklif ikki marta birlashtirilmasin (tugma qulfi). */
export function suggestionKey(suggestion: Pick<StopSuggestion, "orderIds">): string {
  return [...suggestion.orderIds].sort().join("|");
}

/**
 * Kuryer manzilni yopdi, lekin band zakaz o'tkazib yuborildi — manzil `open`
 * qoladi. Qaytaradi: nechtasi yopilgan / nechtasi qolgan; qisman bo'lmasa `null`.
 */
export function partialStopProgress(
  stop: Pick<DeliveryStop, "status" | "ordersCount" | "openCount">,
): { closed: number; left: number } | null {
  if (stop.status !== "open") return null;
  const closed = stop.ordersCount - stop.openCount;
  if (closed <= 0 || stop.openCount <= 0) return null;
  return { closed, left: stop.openCount };
}

/** Manzildan zakazni ajratsa bo'ladimi: manzil ochiq, zakaz ochiq va kuryer natija bosmagan. */
export function canDetachOrder(stop: Pick<DeliveryStop, "status">, order: Pick<StopOrder, "status" | "courierOutcome">): boolean {
  if (stop.status !== "open") return false;
  if (order.status !== "confirmed" && order.status !== "shipping") return false;
  return order.courierOutcome === null || order.courierOutcome === "" || order.courierOutcome === "none";
}

// ── Mapperlar ──────────────────────────────────────────────────────────────

function mapCourier(raw: unknown): StopCourier | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id);
  return id === null ? null : { id, fullName: asString(raw.full_name ?? raw.name) };
}

function mapFilial(raw: unknown): StopFilial | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id);
  return id === null ? null : { id, name: asString(raw.name) };
}

function strings(raw: unknown): string[] {
  return asArray(raw)
    .map((item) => asString(item))
    .filter(Boolean);
}

function mapStopOrder(raw: unknown): StopOrder | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  if (!id) return null;
  return {
    id,
    orderNumber: asString(raw.order_number),
    status: asString(raw.status),
    courierOutcome: asOptionalString(raw.courier_outcome),
    createdAt: parseDate(raw.created_at),
    courier: mapCourier(raw.courier),
    salesFilial: mapFilial(raw.sales_filial),
    payableAmount: asOptionalNumber(raw.payable_amount),
  };
}

/** `orders[]` kelmasa (eski shakl) — `order_ids`/`order_numbers` dan bo'sh kartalar. */
function mapOrders(json: Record<string, unknown>): StopOrder[] {
  const detailed = asArray(json.orders)
    .map(mapStopOrder)
    .filter((order): order is StopOrder => order !== null);
  if (detailed.length > 0) return detailed;
  const numbers = strings(json.order_numbers);
  return strings(json.order_ids).map((id, index) => ({
    id,
    orderNumber: numbers[index] ?? "",
    status: "",
    courierOutcome: null,
    createdAt: null,
    courier: null,
    salesFilial: null,
    payableAmount: null,
  }));
}

export function mapStop(raw: unknown): DeliveryStop | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id);
  if (id === null) return null;
  const orderIds = strings(raw.order_ids);
  // Kuryer obyekt (`courier`) bo'lib keladi; faqat id kelsa — ismsiz.
  const courierId = asOptionalInt(raw.courier_id);
  return {
    id,
    status: asString(raw.status) || "open",
    date: asString(raw.date),
    addressText: asString(raw.address_text),
    courier: mapCourier(raw.courier) ?? (courierId === null ? null : { id: courierId, fullName: "" }),
    orderIds,
    orderNumbers: strings(raw.order_numbers),
    ordersCount: asInt(raw.orders_count, orderIds.length),
    openCount: asInt(raw.open_count),
    payableTotal: asOptionalNumber(raw.payable_total),
    deliveredAt: parseDate(raw.delivered_at),
    orders: mapOrders(raw),
  };
}

/** `GET chief/stops/` → `{success, results}` (yoki massiv). */
export function mapStopList(raw: unknown): DeliveryStop[] {
  const list = Array.isArray(raw) ? raw : asArray(asRecord(raw).results);
  return list.map(mapStop).filter((stop): stop is DeliveryStop => stop !== null);
}

/** `POST chief/stops/` / `DELETE …/orders/{id}/` → `{success, stop}`. */
export function mapStopResponse(raw: unknown): DeliveryStop | null {
  const json = asRecord(raw);
  return mapStop(isRecord(json.stop) ? json.stop : raw);
}

/** Berish javobidagi `stop: {id, order_ids}`; yo'q — `null` (oddiy berish). */
export function mapStopRef(raw: unknown): StopRef | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id);
  return id === null ? null : { id, orderIds: strings(raw.order_ids) };
}

/** Ommaviy berishdagi `stops: [{id, order_ids}]` — birga ko'chgan manzillar. */
export function mapStopRefs(raw: unknown): StopRef[] {
  return asArray(raw)
    .map(mapStopRef)
    .filter((stop): stop is StopRef => stop !== null);
}

/** `GET chief/stops/suggestions/` — massiv yoki `{results}`; telefon+manzil mosligi oldinda. */
export function mapSuggestions(raw: unknown): StopSuggestion[] {
  const json = asRecord(raw);
  const list = Array.isArray(raw) ? raw : asArray(json.results ?? json.suggestions);
  return list
    .filter(isRecord)
    .map((item): StopSuggestion => {
      const client = asRecord(item.client);
      return {
        match: asString(item.match) === "phone_address" ? "phone_address" : "address",
        date: asString(item.date),
        crossDay: asBool(item.cross_day),
        addressText: asString(item.address_text),
        clientName: asOptionalString(client.full_name ?? item.client_name),
        clientPhone: asOptionalString(client.phone ?? item.client_phone),
        courier: mapCourier(item.courier),
        couriersDiffer: asBool(item.couriers_differ),
        couriersMissing: asBool(item.couriers_missing),
        orderIds: strings(item.order_ids),
        orderNumbers: strings(item.order_numbers),
        orders: mapOrders(item),
      };
    })
    .filter((suggestion) => suggestion.orderIds.length >= 2)
    .sort((a, b) => Number(b.match === "phone_address") - Number(a.match === "phone_address"));
}
