"use client";

import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { parseAsInteger, parseAsStringLiteral, useQueryStates } from "nuqs";

import { useChiefMe } from "@/features/chief/use-chief-me";
import { isEndpointMissing } from "@/lib/api-availability";
import { queryKeys } from "@/lib/query-keys";

import { fetchCourierTransfers, fetchPendingTransferCount } from "./api";
import { DEFAULT_TRANSFER_FILTERS, hasActiveTransferFilters, TRANSFER_STATUS_FILTERS, transferSearchParams } from "./types";
import type { TransferFilters, TransferStatusFilter } from "./types";

/**
 * Soket uzilib qolsa ham son eskirmasin — zaxira so'rov oralig'i. Odatda son
 * hodisa kelganda darhol qayta so'raladi (`use-courier-transfer-live`).
 */
const COUNT_FALLBACK_POLL_MS = 60_000;

/**
 * Menyudagi son (`pending_count`) — faqat serverdan, saytda sanalmaydi (egasi).
 * `null` — server bo'limni bilmaydi (eski server, kodsiz `404`): menyuda band
 * chizilmaydi, soket ochilmaydi, qayta so'ralmaydi.
 */
export function useTransferPendingCount() {
  const { isChief } = useChiefMe();
  return useQuery<number | null>({
    queryKey: queryKeys.chiefCourierTransferCount,
    queryFn: async ({ signal }) => {
      try {
        return await fetchPendingTransferCount(signal);
      } catch (error) {
        if (isEndpointMissing(error)) return null;
        throw error;
      }
    },
    enabled: isChief,
    refetchInterval: (query) => (query.state.data === null ? false : COUNT_FALLBACK_POLL_MS),
    retry: 1,
  });
}

/** Bo'lim mavjud (son yuklangan va server uni biladi). */
export function useTransfersAvailable(): boolean {
  const count = useTransferPendingCount();
  return count.data !== undefined && count.data !== null;
}

/** Filtr URLda (`?status=&courier=`) — havola ulashilsa ayni ro'yxat ochiladi. */
export function useTransferFilters() {
  const [state, setState] = useQueryStates({
    status: parseAsStringLiteral(TRANSFER_STATUS_FILTERS),
    courier: parseAsInteger,
  });
  const filters: TransferFilters = {
    status: state.status ?? DEFAULT_TRANSFER_FILTERS.status,
    courierId: state.courier,
  };
  return {
    filters,
    filtered: hasActiveTransferFilters(filters),
    // Sukut qiymati URLga yozilmaydi — toza havola.
    setStatus: (status: TransferStatusFilter) =>
      void setState({ status: status === DEFAULT_TRANSFER_FILTERS.status ? null : status }),
    setCourier: (courierId: number | null) => void setState({ courier: courierId }),
    clear: () => void setState({ status: null, courier: null }),
  };
}

/**
 * Ro'yxat — sahifalab, oxiriga yetganda keyingisi (`NextPageSentinel`).
 * Javobdagi `pending_count` filtrsiz (205 E6) — menyudagi son shu bilan
 * darhol yangilanadi, alohida so'rov kutilmaydi.
 */
export function useCourierTransfers(filters: TransferFilters) {
  const queryClient = useQueryClient();
  return useInfiniteQuery({
    queryKey: queryKeys.chiefCourierTransferList(transferSearchParams(filters)),
    queryFn: async ({ pageParam, signal }) => {
      const page = await fetchCourierTransfers(filters, pageParam, signal);
      if (page.pendingCount !== null) queryClient.setQueryData(queryKeys.chiefCourierTransferCount, page.pendingCount);
      return page;
    },
    initialPageParam: 1,
    getNextPageParam: (last, all) => (last.hasMore ? all.length + 1 : undefined),
  });
}
