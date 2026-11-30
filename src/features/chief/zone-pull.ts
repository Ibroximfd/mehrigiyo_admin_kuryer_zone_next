import { isInReview } from "@/features/orders/review";
import type { CourierRef, LogistOrder } from "@/features/orders/types";

import { isOpenOrder } from "./order-view";

/**
 * Tuman boshqa zonaga o'tganda eski zakazlari ham yangi zona kuryeriga
 * (egasi, 2026-11-30). Misol: Uchko'prik «Farg'ona 2» da edi, zakazlari
 * kuryer A da qoldi; ertasi Uchko'prik «Farg'ona 3» ga olinadi — A dagi
 * ochiq Uchko'prik zakazlari «Farg'ona 3» kuryeriga o'tkaziladi.
 *
 * Server zakaz zonasini tumandan o'zi hisoblaydi, kuryerini esa
 * o'zgartirmaydi (`zone_mismatch`) — shuning uchun o'tkazish shu yerda,
 * bosh kuryer tasdig'i bilan.
 */

/** Zonaga YANGI qo'shilgan tumanlar (oldin bu zonada yo'q edi). */
export function addedDistricts(before: readonly string[], after: readonly string[]): string[] {
  const had = new Set(before);
  return [...new Set(after)].filter((code) => !had.has(code));
}

export type ZonePullPlan = {
  /** O'tkaziladi: yo'lda, kuryer yakunlamagan, kuryeri bu zonadan emas. */
  movable: LogistOrder[];
  /** O'tkazilmaydi: kuryer «qaytaraman/yetkazdim» degan (tekshiruvda). */
  blocked: LogistOrder[];
  /** Qaysi kuryerlardan nechta — oynada ko'rsatiladi. */
  fromCouriers: Array<{ courier: CourierRef; count: number }>;
};

/**
 * `zoneCourierIds` — yangi zonaning faol kuryerlari: ulardagi zakaz joyida
 * qoladi. Kuryersiz zakaz odatdagi taqsimlashda («Kelganlar»), bosh
 * kuryerning yashirin o'rnidagisi (`isVirtual`) — haqiqiy kuryerda emas.
 */
export function planZonePull(orders: readonly LogistOrder[], zoneCourierIds: ReadonlySet<number>): ZonePullPlan {
  const seen = new Set<string>();
  const movable: LogistOrder[] = [];
  const blocked: LogistOrder[] = [];
  for (const order of orders) {
    if (seen.has(order.id)) continue;
    seen.add(order.id);
    const courier = order.courier;
    if (!courier || courier.isVirtual || zoneCourierIds.has(courier.id)) continue;
    if (isOpenOrder(order)) movable.push(order);
    else if (order.status === "shipping" && isInReview(order)) blocked.push(order);
  }

  const counts = new Map<number, { courier: CourierRef; count: number }>();
  for (const order of movable) {
    const courier = order.courier!;
    const entry = counts.get(courier.id) ?? { courier, count: 0 };
    entry.count += 1;
    counts.set(courier.id, entry);
  }
  return {
    movable,
    blocked,
    fromCouriers: [...counts.values()].sort((a, b) => b.count - a.count),
  };
}
