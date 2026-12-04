import { api, ApiError } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api-constants";

import { trackedProductsOf } from "./types";
import type { TrackedProduct } from "./types";

/** `available: false` — katalog bosh kuryerga yopiq yoki server bermaydi: ekranlar o'z javobidagi mahsulotlar bilan ishlaydi. */
export type TrackedCatalog = { available: true; products: TrackedProduct[] } | { available: false };

/**
 * Nazoratdagi mahsulotlar katalogi. Bosh kuryerga hozircha `403` (prod, 2026-12-04 —
 * backenddan o'qish ruxsati so'raladi) yoki eski serverda `404` — xato emas, natija
 * (`available: false`): qayta urinish halqasi yo'q, kesh muddati tugagunicha so'ralmaydi.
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
