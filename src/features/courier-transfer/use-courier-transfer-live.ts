"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";

import { listenOperatorSocket } from "@/lib/operator-socket-bus";
import { queryKeys } from "@/lib/query-keys";

import { acceptTransferEvent, directTransferNotice, readTransferEvent } from "./live";
import type { SeenTransferEvents } from "./live";

/** Hodisalar to'lqini (beat bir daqiqada bir nechtasini yopadi) — oxirgisidan keyin bitta qayta so'rov. */
const REFRESH_MS = 400;

/** Debounce bilan qayta so'rov — kalit bo'yicha alohida taymer. */
function createRefresher(queryClient: QueryClient) {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  return {
    schedule(queryKey: readonly unknown[]) {
      const id = JSON.stringify(queryKey);
      const current = timers.get(id);
      if (current) clearTimeout(current);
      timers.set(
        id,
        setTimeout(() => {
          timers.delete(id);
          void queryClient.invalidateQueries({ queryKey });
        }, REFRESH_MS),
      );
    },
    dispose() {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    },
  };
}

/**
 * Kuryer almashish jonli yangilanishi (hujjat 203 §7.3) — `/ws/operator/`
 * dagi `courier_transfer_requested` / `courier_transfer_updated`. Har hodisa ikki
 * marta keladi (§11) — takror tashlanadi (`acceptTransferEvent`). Yangi o'tishda:
 * ro'yxat va menyudagi son (serverdan), zakaz detali (tarix qatorlari, belgi) va
 * zakaz ro'yxatlari (belgi; tasdiqda kuryer B ga o'tadi) qayta so'raladi.
 * Uzilishdan keyin ham — uzilish paytidagi hodisalar qaytmaydi.
 * Ro'yxatning o'zi mahalliy tahrirlanmaydi: tartib va son serverniki. Kuryer
 * zakazni o'zi bersa (hujjat 226 §A4) — qisqa xabar (toast).
 *
 * Soket alohida ochilmaydi — chat soketi (`staff-chat/use-chat-live`) hodisani
 * `operator-socket-bus` orqali beradi. Faqat server bo'limni bilganda tinglanadi
 * (`enabled`).
 */
export function useCourierTransferLive(enabled: boolean) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;
    const refresher = createRefresher(queryClient);
    let seen: SeenTransferEvents = [];

    const stopListening = listenOperatorSocket({
      onEvent: (raw) => {
        const event = readTransferEvent(raw);
        if (!event) return;
        const result = acceptTransferEvent(seen, event);
        seen = result.seen;
        if (!result.fresh) return;
        // Takror tashlangandan keyin — ikki guruhdan kelgan bir hodisa bitta xabar.
        const notice = directTransferNotice(event);
        if (notice) toast.info(notice.title, { description: notice.description, duration: 8_000 });
        refresher.schedule(queryKeys.chiefCourierTransfers);
        refresher.schedule(queryKeys.chiefOrderLists);
        if (event.orderId) refresher.schedule(queryKeys.chiefOrderDetail(event.orderId));
      },
      // Uzilishdan keyin: qaysi zakaz o'zgargani noma'lum — hodisa tegadigan hamma kesh
      // (ro'yxat va son, zakaz ro'yxatlari, zakaz detallari). Butun `chief` emas: sotuv
      // jadvali, sklad, moliya kabi og'ir sahifalar har uzilishda qayta yuklanmasin.
      onReconnect: () => {
        refresher.schedule(queryKeys.chiefCourierTransfers);
        refresher.schedule(queryKeys.chiefOrderLists);
        refresher.schedule(queryKeys.chiefOrderDetails);
      },
    });

    return () => {
      stopListening();
      refresher.dispose();
    };
  }, [enabled, queryClient]);
}
