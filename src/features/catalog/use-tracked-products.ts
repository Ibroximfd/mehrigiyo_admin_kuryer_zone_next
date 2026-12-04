"use client";

import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "@/lib/query-keys";

import { fetchTrackedCatalog } from "./api";
import type { TrackedProduct } from "./types";

export type TrackedProducts = {
  /** Katalog keldi — ekran to'plami katalog ∪ o'z javobi. */
  available: boolean;
  /** Nazoratdagi mahsulotlar, yagona tartibda; `null` — katalog yo'q (yopiq, xato) yoki hali kelmagan. */
  products: readonly TrackedProduct[] | null;
  isPending: boolean;
};

/**
 * Nazoratdagi mahsulotlar — butun sayt uchun bitta kesh (kam o'zgaradi). Katalog yo'q
 * (`403`/`404`, tarmoq xatosi) — `available: false`, ekran o'z javobidagi mahsulotlarni
 * ko'rsatadi (`mergeProducts` katalogsiz). Yopiq katalog xato emas — so'rov kesh muddati
 * (`staleTime`) tugagunicha qayta ketmaydi.
 */
export function useTrackedProducts(): TrackedProducts {
  const query = useQuery({
    queryKey: queryKeys.trackedProducts,
    queryFn: ({ signal }) => fetchTrackedCatalog(signal),
    staleTime: 10 * 60_000,
  });
  const data = query.data;
  return data?.available
    ? { available: true, products: data.products, isPending: false }
    : { available: false, products: null, isPending: query.isPending };
}
