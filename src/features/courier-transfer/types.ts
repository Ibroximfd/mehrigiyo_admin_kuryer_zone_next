import { mapCourierTransfer } from "@/features/orders/courier-transfer";
import type { CourierTransfer } from "@/features/orders/courier-transfer";
import type { QueryValue } from "@/lib/api-client";
import { asArray, asBool, asOptionalInt, asOptionalNumber, asOptionalString, asRecord, asString, isRecord } from "@/lib/parse";

/**
 * «Kuryer almashish» bo'limi (hujjat 203 §7.1, §7.4): bosh kuryer jamoasidagi
 * so'rovlar — faqat ko'rish. Shakl logist ro'yxati bilan bir xil (§6.1):
 * `{count, next, previous, pending_count, results: [§4 + order{…}]}`. Sof modul.
 */

/**
 * Holat filtri — server qiymatlari; `all` — hammasi. Sukut — `all`, birinchi
 * chip (hujjat 226: kuryer o'zi beradi, yangi `pending` ochilmaydi).
 */
export const TRANSFER_STATUS_FILTERS = ["all", "pending", "approved", "rejected", "cancelled", "expired", "auto_closed"] as const;
export type TransferStatusFilter = (typeof TRANSFER_STATUS_FILTERS)[number];

export const TRANSFER_STATUS_FILTER_LABELS: Record<TransferStatusFilter, string> = {
  pending: "Kutilmoqda",
  // Kuryer o'zi berganlari ham shu yerda (hujjat 226) — logist sayti bilan bir xil so'z.
  approved: "Uzatilgan",
  rejected: "Rad etilgan",
  // Logist sayti bilan bir xil so'zlar.
  cancelled: "Kuryer qaytarib olgan",
  expired: "Muddati tugagan",
  auto_closed: "Avtomatik yopilgan",
  all: "Hammasi",
};

export type TransferFilters = {
  status: TransferStatusFilter;
  /** A yoki B shu kuryer bo'lgan so'rovlar (`courier_id`). */
  courierId: number | null;
};

export const DEFAULT_TRANSFER_FILTERS: TransferFilters = { status: "all", courierId: null };

/** Sukutdan farqli filtr bormi — bo'sh ro'yxat «topilmadi» (no-results) bo'ladi, «hali yo'q» (empty) emas. */
export function hasActiveTransferFilters(filters: TransferFilters): boolean {
  return filters.status !== DEFAULT_TRANSFER_FILTERS.status || filters.courierId !== null;
}

/** Sahifa hajmi — server chegarasi 200 (§6.1). */
export const TRANSFER_PAGE_SIZE = 50;

export function transferSearchParams(filters: TransferFilters): Record<string, QueryValue> {
  return { status: filters.status, courier_id: filters.courierId };
}

/** Ro'yxat qatoridagi zakaz qisqachasi (§6.1 `order{…}`); kalit kelmasa `null`. */
export type TransferOrderSummary = {
  id: string;
  orderNumber: string;
  clientName: string | null;
  district: string | null;
  address: string | null;
  payableAmount: number | null;
  isUrgent: boolean;
};

export type CourierTransferRow = { transfer: CourierTransfer; order: TransferOrderSummary | null };

export type CourierTransferPage = {
  rows: CourierTransferRow[];
  /** Filtrdagi jami so'rovlar; server bermasa `null`. */
  count: number | null;
  hasMore: boolean;
  /** Bosh kuryer jamoasidagi hamma ochiq so'rovlar — menyudagi son (§7.1); faqat serverdan. */
  pendingCount: number | null;
};

function mapOrderSummary(raw: unknown): TransferOrderSummary | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  if (!id) return null;
  return {
    id,
    orderNumber: asString(raw.order_number),
    clientName: asOptionalString(raw.client_name),
    district: asOptionalString(raw.district),
    address: asOptionalString(raw.address),
    payableAmount: asOptionalNumber(raw.payable_amount),
    isUrgent: asBool(raw.is_urgent),
  };
}

/**
 * `receivedAt` — javob olingan lahza; ildizdagi `server_time` (205 E5) har
 * qatorning ortga sanog'iga qo'llanadi. `pending_count` filtrsiz (205 E6).
 */
export function mapCourierTransferPage(raw: unknown, receivedAt: number = Date.now()): CourierTransferPage {
  const json = asRecord(raw);
  const list = Array.isArray(raw) ? raw : asArray(json.results);
  const rows = list.flatMap((item): CourierTransferRow[] => {
    const transfer = mapCourierTransfer(item, receivedAt, json.server_time);
    return transfer ? [{ transfer, order: mapOrderSummary(asRecord(item).order) }] : [];
  });
  return {
    rows,
    count: asOptionalInt(json.count) ?? (Array.isArray(raw) ? rows.length : null),
    hasMore: Boolean(json.next),
    pendingCount: asOptionalInt(json.pending_count),
  };
}

/**
 * Zakaz o'chirilgan (`auto_closed/order_deleted`, §3) — ro'yxatda ko'rsatilmaydi:
 * ochadigan zakaz yo'q.
 */
export function isRemovedTransfer(transfer: Pick<CourierTransfer, "status" | "closeReason">): boolean {
  return transfer.status === "auto_closed" && transfer.closeReason === "order_deleted";
}

/**
 * Ko'rsatiladigan qatorlar — tartib serverniki (§6.1: `pending` da eng eskisi tepada).
 * Sahifalar soket hodisasidan keyin qayta so'raladi: orada yangi so'rov qo'shilsa
 * qatorlar suriladi va bitta so'rov ikki sahifada kelishi mumkin — birinchisi qoladi
 * (React kaliti `transfer.id` takrorlanmasin).
 */
export function visibleTransferRows(rows: readonly CourierTransferRow[]): CourierTransferRow[] {
  const seen = new Set<number>();
  return rows.filter((row) => {
    if (isRemovedTransfer(row.transfer) || seen.has(row.transfer.id)) return false;
    seen.add(row.transfer.id);
    return true;
  });
}
