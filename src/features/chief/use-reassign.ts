"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { queryKeys } from "@/lib/query-keys";

import { assignChiefOrder, bulkReassignChiefOrders } from "./api";
import { assignWarningToasts } from "./assign-toasts";
import { bulkReassignOrders, groupFailures, reassignOrders } from "./bulk-reassign";
import type { BulkReassignReason, ReassignResult } from "./bulk-reassign";

export type ReassignProgress = { done: number; total: number };

/**
 * Bir nechta zakazni kuryerga berish / almashtirish / kuryerdan olish
 * (`courier: null`) — natija bitta xabarda, sabab bo'yicha. Avval
 * `bulk-reassign/` (147-javob B1), server bilmasa — har zakazga `assign/`.
 * Ikkinchi bosish ketayotgan amalni takrorlamaydi. Tugagach ro'yxatlar bir
 * marta yangilanadi.
 */
export function useReassign() {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<ReassignProgress | null>(null);
  const runningRef = useRef(false);

  const run = async (
    orderIds: readonly string[],
    courier: { id: number; fullName: string } | null,
    reason: BulkReassignReason = "bulk",
  ): Promise<ReassignResult | null> => {
    if (runningRef.current || orderIds.length === 0) return null;
    runningRef.current = true;
    const total = orderIds.length;
    const onProgress = (done: number) => setProgress({ done, total });
    const courierId = courier?.id ?? null;
    setProgress({ done: 0, total });
    try {
      const result =
        (await bulkReassignOrders(
          orderIds,
          courierId,
          reason,
          { send: bulkReassignChiefOrders, newActionId: () => crypto.randomUUID() },
          onProgress,
        )) ?? (await reassignOrders(orderIds, courierId, assignChiefOrder, onProgress));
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
