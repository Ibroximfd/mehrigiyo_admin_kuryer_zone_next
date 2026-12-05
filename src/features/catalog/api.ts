import { api, ApiError } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api-constants";

import { trackedProductsOf } from "./types";
import type { TrackedProduct } from "./types";

/** `available: false` — katalog bosh kuryerga yopiq yoki server bermaydi: ekranlar o'z javobidagi mahsulotlar bilan ishlaydi. */
export type TrackedCatalog = { available: true; products: TrackedProduct[] } | { available: false };

/**
 * Nazoratdagi mahsulotlar katalogi. Bosh kuryerga o'qish ochildi (javob 174 §1); javob
 * kelmagan eski serverda `403`/`404` — xato emas, natija (`available: false`): qayta urinish
 * halqasi yo'q, kesh muddati tugagunicha so'ralmaydi. Sukut `is_active=true` qoladi —
 * nofaol mahsulot ustun bo'lib qo'shilmaydi (server javobida bo'lsa, o'sha yerdan chiqadi).
 */
export async function fetchTrackedCatalog(signal?: AbortSignal): Promise<TrackedCatalog> {
  try {
    const raw = await api.get<unknown>(ENDPOINTS.skladItems, {
      searchParams: { tracking: "on", pagination: "false" },
      signal,
      fallbackError: "Mahsulotlar katalogini yuklashda xatolik",
    });
    return { available: true, products: trackedProductsOf(raw) };
  } catch (error) {
    if (error instanceof ApiError && (error.status === 403 || error.status === 404)) return { available: false };
    throw error;
  }
}
