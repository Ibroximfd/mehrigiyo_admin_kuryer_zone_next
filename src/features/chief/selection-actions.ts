import type { LogistOrder } from "@/features/orders/types";

import { isOpenOrder } from "./order-view";

/**
 * Belgilangan zakazlarga qaysi amal mumkin (egasi, 2026-11-30) — qatordagi
 * «Kuryerga berish / Almashtirish / Olish» bilan bir xil qoida: faqat yo'ldagi
 * va kuryer hali yakunlamagan zakaz (`isOpenOrder`). Yopilgan zakaz
 * («Yetkazildi», «Atkaz», «Jarayonda») — faqat «Yo'lga qaytarish», server
 * ruxsat bergan bo'lsa (`can_reopen`, javob 166). Boshqasiga amal tegmaydi.
 */
export type SelectionActions = {
  /** Kuryerga berish yoki almashtirish mumkin bo'lganlar. */
  assignable: LogistOrder[];
  /** Kuryerdan olish mumkin bo'lganlar (kuryeri bor). */
  takeable: LogistOrder[];
  /** «Yo'lda»ga qaytarish mumkin bo'lganlar (`canReopen`). */
  reopenable: LogistOrder[];
  /** Qaytarib bo'lmaydiganlar — qaytarish oynasida sababi bilan aytiladi. */
  notReopenable: LogistOrder[];
  /** Hech bir amal tegmaydiganlar soni. */
  skipped: number;
  /** Hammasining kuryeri bor — «Almashtirish», aks holda «Kuryerga berish». */
  isReassign: boolean;
};

/** «Hammasini tanlash» qaysi zakazlarni oladi — biror amal tegadiganlarini. */
export function isSelectable(order: LogistOrder): boolean {
  return isOpenOrder(order) || order.canReopen;
}

export function selectionActions(orders: readonly LogistOrder[]): SelectionActions {
  const assignable = orders.filter(isOpenOrder);
  const takeable = assignable.filter((order) => order.courier !== null);
  return {
    assignable,
    takeable,
    reopenable: orders.filter((order) => order.canReopen),
    notReopenable: orders.filter((order) => !order.canReopen),
    skipped: orders.filter((order) => !isSelectable(order)).length,
    isReassign: assignable.length > 0 && takeable.length === assignable.length,
  };
}
