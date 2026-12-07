"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { useSalesCenters } from "@/features/sales-centers/use-sales-centers";
import { queryKeys } from "@/lib/query-keys";

import { fetchImportFilials } from "./api";
import { importFilialsFromCenters } from "./filials";
import type { ImportFilial } from "./filials";

/**
 * Yuklash filiallari (206 §3) — tarix filtri, mosliklar va yuklash oynasi uchun
 * bitta ro'yxat. Yangi yo'l bo'lmasa (`null`) yoki xato bersa — avvalgi manba
 * (`sales-centers/`): filtr sahifani yiqitmaydi. `null` — hali kelmagan.
 */
export function useImportFilials(): ImportFilial[] | null {
  const query = useQuery({
    queryKey: queryKeys.chiefImportFilials,
    queryFn: ({ signal }) => fetchImportFilials(signal),
    staleTime: 10 * 60_000,
    retry: false,
  });
  const { centers } = useSalesCenters();
  const own = query.data ?? null;
  const fallback = query.isError || (query.isSuccess && own === null);
  return useMemo(() => {
    if (own) return own;
    if (!fallback) return null;
    return centers === null ? null : importFilialsFromCenters(centers);
  }, [own, fallback, centers]);
}
