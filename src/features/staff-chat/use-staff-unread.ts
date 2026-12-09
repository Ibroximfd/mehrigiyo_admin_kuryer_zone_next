"use client";

import { useQuery } from "@tanstack/react-query";

import { DEMO_MODE } from "@/lib/demo/mode";
import { queryKeys } from "@/lib/query-keys";

import { fetchStaffUnread } from "./api";
import { isChatUnavailable } from "./error-hints";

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
    retry: (count, error) => !isChatUnavailable(error) && count < 2,
  });
}
