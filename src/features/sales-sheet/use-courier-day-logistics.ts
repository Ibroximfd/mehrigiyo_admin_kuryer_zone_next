"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import type { LogisticsRef } from "@/lib/logistics";
import { queryKeys } from "@/lib/query-keys";

import { logisticsChoiceOf } from "./cash";

const NONE: LogisticsRef[] = [];

/** Qaysi yozuvning tanlovi (234-A §2.3): skidka/Click, xizmat yoki «Oldim» — server ro'yxati har birida boshqa. */
export type DayLogisticsScope = "entry" | "fee" | "receipt";

/**
 * Javob 208 F1 dan keyin asosiy manba — javobdagi `logistics_choices`; bu
 * eslab qolish faqat zaxira (kalitni hali bermaydigan server uchun).
 *
 * Kuryer-kun logistikalari (206 §5): skidka yoki Click `400` bilan qaytgan
 * tanlov ro'yxati shu kuryer va kun uchun eslab qolinadi — ikkala maydon
 * (skidka, Click) keyingi safar uni oldindan taklif qiladi. Serverdan
 * so'ralmaydi (`enabled: false`), faqat `remember` yozadi.
 */
export function useCourierDayLogistics(courierId: number, date: string, scope: DayLogisticsScope = "entry") {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: queryKeys.chiefCourierDayLogistics(courierId, date, scope),
    queryFn: () => NONE,
    enabled: false,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
  });
  const rememberFrom = useCallback(
    (error: unknown) => {
      const list = logisticsChoiceOf(error);
      if (list) queryClient.setQueryData(queryKeys.chiefCourierDayLogistics(courierId, date, scope), list);
    },
    [queryClient, courierId, date, scope],
  );
  return { known: data ?? NONE, rememberFrom };
}
