import { asOptionalString, asRecord, isRecord } from "@/lib/parse";
import { queryKeys } from "@/lib/query-keys";

/**
 * Logist kuryersiz zakazga kuryerni o'zi biriktirdi (javob 235-F §7). Bosh
 * kuryerga `/ws/operator/` orqali ikki signal keladi:
 *   • sayt hodisasi `chief_order_updated` (`reason: "logist_assign"`) — zakaz
 *     ro'yxatlari va detali yangilanadi;
 *   • bildirishnoma `courier_assigned_by_logist` (`notification` hodisasi,
 *     `payload: {order_id, order_number, to_courier, by, reason, chief,
 *     action_required: false}`) — qisqa xabar (toast), tasdiq kerak emas.
 * Eski server ikkalasini ham yubormaydi — sayt hozirgidek ishlaydi. Sof modul.
 */

export const CHIEF_ORDER_UPDATED = "chief_order_updated";
export const LOGIST_ASSIGN_REASON = "logist_assign";
export const LOGIST_ASSIGN_KIND = "courier_assigned_by_logist";

export type ChiefOrderUpdate = { orderId: string | null; reason: string | null };

/** `chief_order_updated` — zakaz id si (yuqorida yoki `order` kartasida) va sabab; boshqa hodisa — `null`. */
export function readChiefOrderUpdate(raw: unknown): ChiefOrderUpdate | null {
  if (!isRecord(raw) || raw.type !== CHIEF_ORDER_UPDATED) return null;
  return {
    orderId: asOptionalString(raw.order_id) ?? asOptionalString(asRecord(raw.order).id),
    reason: asOptionalString(raw.reason),
  };
}

/**
 * Hodisadan keyin qayta so'raladigan keshlar: zakaz ro'yxatlari, detali (id
 * bo'lmasa hammasi), menyu sonlari va shoshilinch blok. Logist kuryer bergan
 * bo'lsa natija bosh kuryer berganidek (to'xtash, sklad, «Oldim») — to'xtashlar,
 * sklad va sotuv jadvali ham (faqat ochiq sahifa qayta so'raladi).
 */
export function chiefOrderRefreshKeys(update: ChiefOrderUpdate): ReadonlyArray<readonly unknown[]> {
  const keys: Array<readonly unknown[]> = [
    queryKeys.chiefMe,
    queryKeys.chiefOrderLists,
    update.orderId ? queryKeys.chiefOrderDetail(update.orderId) : queryKeys.chiefOrderDetails,
    queryKeys.chiefUrgent,
  ];
  if (update.reason === LOGIST_ASSIGN_REASON) {
    keys.push(queryKeys.chiefStops, queryKeys.chiefSklad, queryKeys.chiefSalesSheets);
  }
  return keys;
}

export type LogistAssignNotice = {
  /** Takrorni tashlash kaliti: bildirishnoma `id` si, bo'lmasa zakaz. */
  key: string;
  orderId: string | null;
  orderNumber: string | null;
  /** Biriktirilgan kuryer. */
  toCourier: string | null;
  /** Biriktirgan logist. */
  by: string | null;
  /** Logist yozgan sabab (xom matn). */
  reason: string | null;
};

/** Ism: matn yoki `{full_name | name}`. */
function personName(raw: unknown): string | null {
  if (isRecord(raw)) return asOptionalString(raw.full_name) ?? asOptionalString(raw.name);
  return asOptionalString(raw);
}

/**
 * `notification` hodisasidagi `courier_assigned_by_logist`. Yuk REST
 * bildirishnomasi bilan bir xil (`{id, kind, payload, …}`), hodisa ichida
 * `notification` kalitida yoki o'zida. Boshqa tur — `null`.
 */
export function readLogistAssignNotice(raw: unknown): LogistAssignNotice | null {
  if (!isRecord(raw) || raw.type !== "notification") return null;
  const notification = isRecord(raw.notification) ? raw.notification : raw;
  if (asOptionalString(notification.kind) !== LOGIST_ASSIGN_KIND) return null;
  const payload = asRecord(notification.payload);
  const orderId = asOptionalString(payload.order_id) ?? asOptionalString(notification.order_id);
  const id = asOptionalString(notification.id);
  return {
    key: id ? `n:${id}` : `o:${orderId ?? ""}`,
    orderId,
    orderNumber: asOptionalString(payload.order_number),
    toCourier: personName(payload.to_courier),
    by: personName(payload.by),
    reason: asOptionalString(payload.reason),
  };
}

export const LOGIST_ASSIGN_TITLE = "Logist zakazga kuryer biriktirdi";

/**
 * Toast matni: sarlavha (tarjima qilinadi) va «#100234 → Aziz · Logist: Nilufar ·
 * Sabab: …» — raqam va ismlar tarjima qilinmaydi, «Logist»/«Sabab» bo'lak sifatida.
 */
export function logistAssignToast(notice: LogistAssignNotice): { title: string; description: string } {
  const number = notice.orderNumber ? `#${notice.orderNumber}` : null;
  const target = number && notice.toCourier ? `${number} → ${notice.toCourier}` : (number ?? notice.toCourier);
  const parts = [target, notice.by ? `Logist: ${notice.by}` : null, notice.reason ? `Sabab: ${notice.reason}` : null];
  return { title: LOGIST_ASSIGN_TITLE, description: parts.filter(Boolean).join(" · ") };
}

/** Eslab qolinadigan oxirgi kalitlar — xotira cheksiz o'smasin. */
export const SEEN_LOGIST_ASSIGN_LIMIT = 100;

/**
 * Takrorni tashlash: bosh kuryer soketi filial va `chief_{seat}` guruhlarida
 * turadi — bir bildirishnoma ikki marta kelishi mumkin (hujjat 203 §11).
 */
export function acceptLogistAssign(
  seen: readonly string[],
  notice: LogistAssignNotice,
): { fresh: boolean; seen: readonly string[] } {
  if (seen.includes(notice.key)) return { fresh: false, seen };
  return { fresh: true, seen: [...seen, notice.key].slice(-SEEN_LOGIST_ASSIGN_LIMIT) };
}
