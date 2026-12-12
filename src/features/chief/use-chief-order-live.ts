"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";

import { listenOperatorSocket } from "@/lib/operator-socket-bus";
import { createQueryRefresher } from "@/lib/query-refresher";

import {
  LOGIST_ASSIGN_REASON,
  acceptLogistAssign,
  chiefOrderRefreshKeys,
  logistAssignToast,
  readChiefOrderUpdate,
  readLogistAssignNotice,
} from "./logist-assign";

/**
 * Bosh kuryer zakazlarining jonli yangilanishi (javob 235-F §7): logist
 * kuryersiz zakazga kuryer biriktirsa `chief_order_updated` keladi — ro'yxat,
 * detal va sonlar qayta so'raladi; `courier_assigned_by_logist` bildirishnomasi
 * qisqa xabar (toast) bo'lib chiqadi, tasdiq kerak emas. Hodisalar ikki
 * guruhdan ikki marta kelishi mumkin — xabar bitta, qayta so'rov debounce bilan
 * bitta. Soket alohida ochilmaydi (`operator-socket-bus`). Eski server bu
 * hodisalarni yubormaydi — hech narsa o'zgarmaydi.
 */
export function useChiefOrderLive() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const refresher = createQueryRefresher(queryClient);
    let seen: readonly string[] = [];

    const stopListening = listenOperatorSocket({
      onEvent: (raw) => {
        const update = readChiefOrderUpdate(raw);
        if (update) {
          for (const key of chiefOrderRefreshKeys(update)) refresher.schedule(key);
          return;
        }
        const notice = readLogistAssignNotice(raw);
        if (!notice) return;
        const result = acceptLogistAssign(seen, notice);
        seen = result.seen;
        if (!result.fresh) return;
        const { title, description } = logistAssignToast(notice);
        toast.info(title, { description: description || undefined, duration: 8_000 });
        // Sayt hodisasi kechiksa ham ro'yxat eskirib qolmasin.
        for (const key of chiefOrderRefreshKeys({ orderId: notice.orderId, reason: LOGIST_ASSIGN_REASON })) {
          refresher.schedule(key);
        }
      },
    });

    return () => {
      stopListening();
      refresher.dispose();
    };
  }, [queryClient]);
}
