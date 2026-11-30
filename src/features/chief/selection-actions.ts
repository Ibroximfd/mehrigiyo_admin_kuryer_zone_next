import type { LogistOrder } from "@/features/orders/types";

import { isOpenOrder } from "./order-view";

/**
 * Belgilangan zakazlarga qaysi amal mumkin (egasi, 2026-11-30) — qatordagi
 * «Kuryerga berish / Almashtirish / Olish» bilan bir xil qoida: faqat yo'ldagi
 * va kuryer hali yakunlamagan zakaz (`isOpenOrder`). Yetkazilgan va
 * «Kuryer: qaytaraman» dagi zakaz belgilansa ham amal unga tegmaydi.
 */
export type SelectionActions = {
  /** Kuryerga berish yoki almashtirish mumkin bo'lganlar. */
  assignable: LogistOrder[];
  /** Kuryerdan olish mumkin bo'lganlar (kuryeri bor). */
  takeable: LogistOrder[];
  /** Amal tegmaydiganlar soni. */
  skipped: number;
  /** Hammasining kuryeri bor — «Almashtirish», aks holda «Kuryerga berish». */
  isReassign: boolean;
};

export function selectionActions(orders: readonly LogistOrder[]): SelectionActions {
  const assignable = orders.filter(isOpenOrder);
  const takeable = assignable.filter((order) => order.courier !== null);
  return {
    assignable,
    takeable,
    skipped: orders.length - assignable.length,
    isReassign: assignable.length > 0 && takeable.length === assignable.length,
  };
}
