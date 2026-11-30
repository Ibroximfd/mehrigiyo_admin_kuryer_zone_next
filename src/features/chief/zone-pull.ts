import { isInReview } from "@/features/orders/review";
import type { LogistOrder } from "@/features/orders/types";
import { asArray, asInt, asOptionalInt, asRecord, asString, isRecord } from "@/lib/parse";

import { isOpenOrder } from "./order-view";

/**
 * Tuman boshqa zonaga o'tganda eski zakazlari ham yangi zona kuryeriga
 * (egasi, 2026-11-30). Misol: Uchko'prik «Farg'ona 2» da edi, zakazlari
 * kuryer A da qoldi; ertasi Uchko'prik «Farg'ona 3» ga olinadi — A dagi
 * ochiq Uchko'prik zakazlari «Farg'ona 3» kuryeriga o'tkaziladi.
 *
 * Server zakaz zonasini tumandan o'zi hisoblaydi, kuryerini esa
 * o'zgartirmaydi (`zone_mismatch`) — shuning uchun o'tkazish bosh kuryer
 * tasdig'i bilan. Yangi server qaysi zakazlarni o'zi aytadi (zona PATCH
 * javobida `foreign_open_orders`, 147-javob B5); eski server va yangi zona
 * (POST) da — ro'yxat frontendda yig'iladi (`planZonePull`).
 */

/** Zonaga YANGI qo'shilgan tumanlar (oldin bu zonada yo'q edi). */
export function addedDistricts(before: readonly string[], after: readonly string[]): string[] {
  const had = new Set(before);
  return [...new Set(after)].filter((code) => !had.has(code));
}

export type ZonePullPlan = {
  /** O'tkaziladi: yo'lda, kuryer yakunlamagan, kuryeri bu zonadan emas. */
  movableIds: string[];
  /** O'tkazilmaydi: kuryer «qaytaraman/yetkazdim» degan (tekshiruvda) — faqat soni aytiladi. */
  blockedCount: number;
  /** Qaysi kuryerlardan nechta — oynada ko'rsatiladi, ko'pi oldin. */
  fromCouriers: Array<{ id: number; fullName: string; count: number }>;
};

/** Zona PATCH javobidagi `foreign_open_orders` (147-javob B5) — faqat shu PATCH da qo'shilgan tumanlar. */
export type ForeignOpenOrders = {
  /** Kuryer yakunlagan, o'tkazilmaydigan zakazlar soni (ular `orderIds` da yo'q). */
  blockedCount: number;
  orderIds: string[];
  fromCouriers: Array<{ id: number; fullName: string; count: number }>;
};

/** Eski server kalitni yubormaydi — `null`: o'tkaziladigan zakazlar frontendda yig'iladi. */
export function mapForeignOpenOrders(raw: unknown): ForeignOpenOrders | null {
  if (!isRecord(raw)) return null;
  return {
    blockedCount: asInt(raw.blocked_count),
    orderIds: asArray(raw.order_ids).map((id) => asString(id)).filter(Boolean),
    fromCouriers: asArray(raw.from_couriers)
      .map((item) => {
        const row = asRecord(item);
        return { id: asOptionalInt(row.id), fullName: asString(row.full_name), count: asInt(row.count) };
      })
      .filter((row): row is { id: number; fullName: string; count: number } => row.id !== null),
  };
}

/** Server aytgani — reja shu, qo'shimcha so'rov yo'q. */
export function planFromServer(foreign: ForeignOpenOrders): ZonePullPlan {
  return {
    movableIds: [...new Set(foreign.orderIds)],
    blockedCount: foreign.blockedCount,
    fromCouriers: [...foreign.fromCouriers].sort((a, b) => b.count - a.count),
  };
}

/** O'tkaziladigan ham, aytiladigan ham yo'q — oyna kerak emas. */
export function isEmptyPlan(plan: ZonePullPlan): boolean {
  return plan.movableIds.length === 0 && plan.blockedCount === 0;
}

/**
 * Eski yo'l: qo'shilgan tumanlarning faol zakazlaridan. `zoneCourierIds` —
 * yangi zonaning faol kuryerlari: ulardagi zakaz joyida qoladi. Kuryersiz
 * zakaz odatdagi taqsimlashda («Kelganlar»), bosh kuryerning yashirin
 * o'rnidagisi (`isVirtual`) — haqiqiy kuryerda emas.
 */
export function planZonePull(orders: readonly LogistOrder[], zoneCourierIds: ReadonlySet<number>): ZonePullPlan {
  const seen = new Set<string>();
  const movableIds: string[] = [];
  let blockedCount = 0;
  const counts = new Map<number, { id: number; fullName: string; count: number }>();
  for (const order of orders) {
    if (seen.has(order.id)) continue;
    seen.add(order.id);
    const courier = order.courier;
    if (!courier || courier.isVirtual || zoneCourierIds.has(courier.id)) continue;
    if (isOpenOrder(order)) {
      movableIds.push(order.id);
      const entry = counts.get(courier.id) ?? { id: courier.id, fullName: courier.fullName, count: 0 };
      entry.count += 1;
      counts.set(courier.id, entry);
    } else if (order.status === "shipping" && isInReview(order)) {
      blockedCount += 1;
    }
  }
  return {
    movableIds,
    blockedCount,
    fromCouriers: [...counts.values()].sort((a, b) => b.count - a.count),
  };
}
