"use client";

import { useQuery } from "@tanstack/react-query";

import { ApiError } from "@/lib/api-client";
import { DEMO_MODE } from "@/lib/demo/mode";
import { queryKeys } from "@/lib/query-keys";

import { fetchStaffUnread } from "./api";

/** Endpoint yo'q (eski server) yoki rolga yopiq — qayta urinish foydasiz. */
function isPermanent(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 403);
}

/**
 * Menyudagi «Chat» soni (185 §3.11). Soket hodisalari uni qayta so'ratadi;
 * soket uzilgan bo'lsa ham daqiqada bir yangilanadi. `data === undefined` —
 * chat bu serverda hali yo'q (yoki yuklanmoqda): belgi ham, soket ham yo'q.
 */
export function useStaffUnread() {
  return useQuery({
    queryKey: queryKeys.staffChatUnread,
    queryFn: ({ signal }) => fetchStaffUnread(signal),
    staleTime: 30_000,
    refetchInterval: DEMO_MODE ? false : 60_000,
    retry: (count, error) => !isPermanent(error) && count < 2,
  });
}
