import { api } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api-constants";

import { mapCourierTransferPage, TRANSFER_PAGE_SIZE, transferSearchParams } from "./types";
import type { CourierTransferPage, TransferFilters } from "./types";

/** `GET chief/courier-transfers/` (203 §7.1) — sahifali; tartib serverniki. */
export async function fetchCourierTransfers(
  filters: TransferFilters,
  page: number,
  signal?: AbortSignal,
): Promise<CourierTransferPage> {
  return mapCourierTransferPage(
    await api.get<unknown>(ENDPOINTS.chiefCourierTransfers, {
      searchParams: { ...transferSearchParams(filters), page, page_size: TRANSFER_PAGE_SIZE },
      signal,
      fallbackError: "Kuryer almashish so'rovlarini yuklashda xatolik",
    }),
  );
}

/**
 * Menyudagi son — ochiq so'rovlar (`pending_count`, bosh kuryer jamoasi,
 * FILTRSIZ — 205 E6). Bitta qatorli so'rov: qatorlar kerak emas. Kalit
 * kelmasa — `pending` filtridagi `count`. Ro'yxat ochiq bo'lsa son uning
 * javobidan ham yoziladi (`useCourierTransfers`).
 */
export async function fetchPendingTransferCount(signal?: AbortSignal): Promise<number> {
  const page = mapCourierTransferPage(
    await api.get<unknown>(ENDPOINTS.chiefCourierTransfers, {
      searchParams: { status: "pending", page: 1, page_size: 1 },
      signal,
      fallbackError: "Kuryer almashish sonini yuklashda xatolik",
    }),
  );
  return page.pendingCount ?? page.count ?? 0;
}
