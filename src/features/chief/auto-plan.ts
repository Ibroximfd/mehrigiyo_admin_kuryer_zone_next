import type { Courier } from "@/features/couriers/types";
import type { LogistOrder } from "@/features/orders/types";

import type { AutoAssignPreviewRow, AutoAssignReason } from "./types";

/**
 * Avto-taqsimlash rejasi (§5a, 2-bosqich; backend V5): reja serverdan
 * (`auto-assign/preview/`), bosh kuryer uni ko'rib chiqadi — zona yoki
 * kuryerni almashtiradi, zakazni chiqaradi — va `apply/` bilan yuboradi.
 */
export type PlanRow = {
  order: LogistOrder;
  zoneId: number | null;
  courierId: number | null;
  /** Server sababi — kuryer topilmagan qatorlarda ko'rsatiladi. */
  reason: AutoAssignReason;
  /** Bosh kuryer ro'yxatdan chiqargan — yuborilmaydi. */
  excluded: boolean;
  /** Birlashtirilgan manzil (188 §3) — `null` yo'q. */
  stopId: number | null;
  /** Bitta kuryerga birga ketadigan guruh (zakazning o'zi bilan); guruhsiz — `[]`. */
  groupIds: string[];
  /** Server ogohlantirishlari (`same_client_open`). */
  warnings: string[];
};

/** Server rejasi + zakaz kartasi; rejada yo'q zakaz qatorga tushmaydi. Karta avval rejaning o'zidan. */
export function planFromPreview(rows: readonly AutoAssignPreviewRow[], orders: readonly LogistOrder[]): PlanRow[] {
  const byId = new Map(orders.map((order) => [order.id, order]));
  return rows.flatMap((row) => {
    const order = row.order ?? byId.get(row.orderId);
    if (!order) return [];
    return [
      {
        order,
        zoneId: row.zone?.id ?? null,
        courierId: row.courier?.id ?? null,
        reason: row.reason,
        excluded: false,
        stopId: row.stopId,
        groupIds: row.groupOrderIds,
        warnings: row.warnings,
      },
    ];
  });
}

/** Reja zakaz kartalari bilan keldimi (`include_order`) — kelsa `chief/orders/` so'ralmaydi. */
export function previewHasOrders(rows: readonly AutoAssignPreviewRow[]): boolean {
  return rows.every((row) => row.order !== null);
}

export function couriersOfZone(couriers: readonly Courier[], zoneId: number | null): Courier[] {
  if (zoneId === null) return [];
  return couriers.filter((courier) => courier.isActive && courier.zoneIds.includes(zoneId));
}

/** Qo'lda zona almashtirilganda — shu zonaning smenadagi, eng kam yuklamali kuryeri. */
export function pickCourier(couriers: readonly Courier[], zoneId: number | null): Courier | null {
  return (
    [...couriersOfZone(couriers, zoneId)].sort(
      (a, b) => Number(b.live.onShift) - Number(a.live.onShift) || (a.load ?? 0) - (b.load ?? 0),
    )[0] ?? null
  );
}

/** Yuboriladigan qatorlar: chiqarilmagan va kuryeri tanlangan. */
export function readyRows(rows: readonly PlanRow[]): Array<PlanRow & { courierId: number }> {
  return rows.filter((row): row is PlanRow & { courierId: number } => !row.excluded && row.courierId !== null);
}

/**
 * Kuryer tanlovi: zona bo'lsa — shu zonaning kuryerlari, zonasiz — hamma faol
 * kuryer. Server tanlagan (yoki qo'lda tanlangan) kuryer ro'yxatda doim bor —
 * u boshqa zonadan bo'lsa ham tanlov bo'sh ko'rinmaydi.
 */
export function courierOptions(couriers: readonly Courier[], row: PlanRow): Courier[] {
  const pool = row.zoneId === null ? couriers.filter((courier) => courier.isActive) : couriersOfZone(couriers, row.zoneId);
  const current = couriers.find((courier) => courier.id === row.courierId);
  return current && !pool.includes(current) ? [current, ...pool] : pool;
}

/** Guruhdagi boshqa zakazlar soni bilan birga — kartadagi belgi uchun; guruhsiz — `0`. */
export function groupSize(row: Pick<PlanRow, "groupIds" | "order">): number {
  const ids = new Set(row.groupIds);
  ids.add(row.order.id);
  return ids.size > 1 ? ids.size : 0;
}

function sameGroup(a: PlanRow, b: PlanRow): boolean {
  return a.groupIds.includes(b.order.id) || b.groupIds.includes(a.order.id);
}

/** Guruhga tegishli maydonlar: zona, kuryer va chiqarish — bittasida o'zgarsa hammasida. */
type GroupPatch = Partial<Pick<PlanRow, "zoneId" | "courierId" | "excluded">>;

/**
 * Reja qatorini o'zgartirish. Guruh (to'xtash yoki bir mijozning bir manzildagi
 * zakazlari, 188 §3) bitta kuryerga ketadi: kuryer, zona yoki chiqarish
 * guruhning hamma zakaziga qo'llanadi — aks holda server oxirgi yuborilganini
 * butun to'xtashga beradi va reja ekrandagidan farq qiladi.
 */
export function patchPlanRow(rows: readonly PlanRow[], orderId: string, patch: GroupPatch): PlanRow[] {
  const target = rows.find((row) => row.order.id === orderId);
  if (!target) return [...rows];
  return rows.map((row) => (row === target || sameGroup(row, target) ? { ...row, ...patch } : row));
}
