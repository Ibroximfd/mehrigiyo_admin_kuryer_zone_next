"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";

import type { LogistOrder } from "@/features/orders/types";
import { queryKeys } from "@/lib/query-keys";

import { assignChiefOrder } from "./api";
import { assignWarningToasts } from "./assign-toasts";
import { groupFailures, reassignOrders } from "./bulk-reassign";
import type { ReassignResult } from "./bulk-reassign";

export type ReassignProgress = { done: number; total: number };

/**
 * Bir nechta zakazni kuryerga berish / almashtirish / kuryerdan olish
 * (`courier: null`) — natija bitta xabarda, sabab bo'yicha. Ikkinchi bosish
 * ketayotgan amalni takrorlamaydi. Tugagach ro'yxatlar bir marta yangilanadi.
 */
export function useReassign() {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<ReassignProgress | null>(null);
  const runningRef = useRef(false);

  const run = async (
    orders: readonly LogistOrder[],
    courier: { id: number; fullName: string } | null,
  ): Promise<ReassignResult | null> => {
    if (runningRef.current || orders.length === 0) return null;
    runningRef.current = true;
    const total = orders.length;
    setProgress({ done: 0, total });
    try {
      const result = await reassignOrders(
        orders.map((order) => order.id),
        courier?.id ?? null,
        assignChiefOrder,
        (done) => setProgress({ done, total }),
      );
      report(result, courier);
      return result;
    } finally {
      runningRef.current = false;
      setProgress(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.chief });
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
    }
  };

  return { run, progress, running: progress !== null };
}

function report(result: ReassignResult, courier: { fullName: string } | null): void {
  const given = result.succeeded.length;
  if (given > 0) {
    if (courier) toast.success(`${given} ta zakaz berildi`, { description: courier.fullName });
    else toast.success(`${given} ta zakaz kuryerdan olindi`, { description: "Yana «Kelganlar» da" });
  }
  for (const group of groupFailures(result.failed)) {
    toast.error(`${group.count} ta zakaz o'tmadi`, { description: group.label });
  }
  assignWarningToasts(result.warnings);
}
