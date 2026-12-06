"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";

import { formatDeliveryAddress } from "@/features/orders/address";
import { requestNotificationPermission, setTitleAlert, showNotification } from "@/lib/alerts";
import { translateText } from "@/lib/i18n/translate";
import { useLocaleStore } from "@/stores/locale-store";

import { orderDetailHref, shortOrderNumber } from "./order-view";
import { awaitsAck, freshUnacked, isDirectNotice, urgentWording } from "./urgent";
import type { UrgentBoard, UrgentOrder } from "./urgent";

/** Sarlavha belgisi shu oraliqda qayta qo'yiladi — sahifa almashganda Next uni qayta yozadi. */
const TITLE_TICK_MS = 5_000;

const NO_ORDERS: UrgentOrder[] = [];

/** Zakaz detali `?order=` bilan «Zakazlar» sahifasida ochiladi. */
export function urgentOrderHref(orderId: string): string {
  return orderDetailHref(orderId);
}

/**
 * Tasdiqlanmagan shoshilinch zakaz signallari (hujjat 123 §4): «Qabul qildim»
 * bosilguncha tab sarlavhasida belgi; tab ko'rinmayotgan bo'lsa brauzer
 * bildirishnomasi (har zakazga bir marta). Ovoz yo'q — egasi qarori (2026-12-06).
 * Butun saytda bir marta ulanadi (`UrgentBanner`). `board: null` — server
 * funksiyani bilmaydi: hech narsa qilinmaydi, ruxsat ham so'ralmaydi.
 */
export function useUrgentAlarm(board: UrgentBoard | null) {
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocaleStore((state) => state.locale);
  const supported = board !== null;
  const orders = board?.orders ?? NO_ORDERS;
  const unacked = useMemo(() => orders.filter(awaitsAck), [orders]);
  const known = useRef<ReadonlySet<string>>(new Set());

  // Brauzer bildirishnoma ruxsatini faqat foydalanuvchi bosganidan keyin so'raydi.
  useEffect(() => {
    if (!supported) return;
    window.addEventListener("pointerdown", requestNotificationPermission, { once: true });
    window.addEventListener("keydown", requestNotificationPermission, { once: true });
    return () => {
      window.removeEventListener("pointerdown", requestNotificationPermission);
      window.removeEventListener("keydown", requestNotificationPermission);
    };
  }, [supported]);

  // Yangi tasdiqlanmagan zakaz — tab ko'rinmasa bildirishnoma.
  useEffect(() => {
    const fresh = freshUnacked(known.current, unacked);
    known.current = new Set(unacked.map((order) => order.id));
    if (fresh.length === 0 || !document.hidden) return;
    for (const order of fresh) {
      // Logist kuryerni o'zi tanlagan (hujjat 177) — sarlavha shuni aytadi, matnda kuryer ismi.
      const direct = isDirectNotice(order);
      showNotification({
        title: translateText(urgentWording(direct).title, locale),
        body: [
          `#${shortOrderNumber(order.orderNumber)}`,
          direct ? order.courier?.fullName : null,
          formatDeliveryAddress(order),
          order.urgent.reason,
        ]
          .filter(Boolean)
          .join(" · "),
        tag: `urgent-${order.id}`,
        onClick: () => router.push(urgentOrderHref(order.id)),
      });
    }
  }, [unacked, locale, router]);

  // «Qabul qildim» bosilguncha sarlavha belgisi turadi.
  const pending = unacked.length;
  useEffect(() => {
    if (pending === 0) return;
    const title = translateText(`Shoshilinch: ${pending}`, locale);
    setTitleAlert(title);
    const timer = setInterval(() => setTitleAlert(title), TITLE_TICK_MS);
    return () => {
      clearInterval(timer);
      setTitleAlert(null);
    };
  }, [pending, locale, pathname]);
}
