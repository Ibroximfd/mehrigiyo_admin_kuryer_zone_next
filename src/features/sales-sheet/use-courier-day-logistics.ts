"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import type { LogisticsRef } from "@/lib/logistics";
import { queryKeys } from "@/lib/query-keys";

import { logisticsChoiceOf } from "./cash";

const NONE: LogisticsRef[] = [];

/**
 * Kuryer-kun logistikalari (206 §5): skidka yoki Click `400` bilan qaytgan
 * tanlov ro'yxati shu kuryer va kun uchun eslab qolinadi — ikkala maydon
 * (skidka, Click) keyingi safar uni oldindan taklif qiladi. Serverdan
 * so'ralmaydi (`enabled: false`), faqat `remember` yozadi.
 */
export function useCourierDayLogistics(courierId: number, date: string) {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: queryKeys.chiefCourierDayLogistics(courierId, date),
    queryFn: () => NONE,
    enabled: false,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
  });
  const rememberFrom = useCallback(
    (error: unknown) => {
      const list = logisticsChoiceOf(error);
      if (list) queryClient.setQueryData(queryKeys.chiefCourierDayLogistics(courierId, date), list);
    },
    [queryClient, courierId, date],
  );
  return { known: data ?? NONE, rememberFrom };
}
