import { api, ApiError } from "@/lib/api-client";
import { isEndpointMissing } from "@/lib/api-availability";
import { ENDPOINTS } from "@/lib/api-constants";

import { mapStopList, mapStopResponse, mapSuggestions } from "./types";
import type { DeliveryStop, StopStatusFilter, StopSuggestion } from "./types";

/**
 * Birlashtirish tarmoq qatlami (hujjat 188 §2). Endpoint hali chiqmagan
 * (kodsiz 404) — `endpoint_missing`: bo'lim «server hali chiqarmagan» deydi.
 * Kodli xatolar (`different_address`, `already_in_stop`…) — `stopErrorMessage`.
 */
function notReady(): ApiError {
  return new ApiError("Birlashtirish serverda hali yo'q", 404, { code: "endpoint_missing" }, "endpoint_missing");
}

async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (isEndpointMissing(error)) throw notReady();
    throw error;
  }
}

/**
 * Kun parametri (192 §3.4): `date` siz server bugunni EMAS, hamma kunni beradi —
 * shuning uchun bugungisi kerak bo'lsa sana aniq yuboriladi (oyna sukuti — bugun).
 * Bo'sh yoki chala sana — ataylab «Hamma kun» (noto'g'ri sana serverda `400`).
 */
export function stopDayParam(date: string): string | null {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
}

/** Manzillar ro'yxati — server ko'pi bilan 200 ta beradi, sahifalamaydi. Bo'sh sana — hamma kun. */
export function fetchStops(params: { status: StopStatusFilter; date: string }, signal?: AbortSignal): Promise<DeliveryStop[]> {
  return call(async () =>
    mapStopList(
      await api.get<unknown>(ENDPOINTS.chiefStops, {
        searchParams: { status: params.status, date: stopDayParam(params.date) },
        signal,
        fallbackError: "Manzillarni yuklashda xatolik",
      }),
    ),
  );
}

/** Takliflar — bosh kuryer uchun WS hodisasi yo'q (188 §7): bo'lim ochilganda va berishdan keyin so'raladi. */
export function fetchStopSuggestions(date: string, signal?: AbortSignal): Promise<StopSuggestion[]> {
  return call(async () =>
    mapSuggestions(
      await api.get<unknown>(ENDPOINTS.chiefStopSuggestions, {
        searchParams: { date: stopDayParam(date) },
        signal,
        fallbackError: "Takliflarni yuklashda xatolik",
      }),
    ),
  );
}

/**
 * Zakazlarni bitta manzilga birlashtirish (188 §2.3). `courierId`:
 *   `null`  — server qoidasi (bitta kuryer bo'lsa unga, hech biri bo'lmasa kuryersiz manzil);
 *   raqam   — hammasi shu kuryerga beriladi va birlashadi (bitta tranzaksiya).
 * Xato bo'lsa hech bir zakaz ko'chmaydi.
 */
export function createStop(orderIds: readonly string[], courierId: number | null): Promise<DeliveryStop | null> {
  return call(async () =>
    mapStopResponse(
      await api.post<unknown>(ENDPOINTS.chiefStops, {
        json: courierId === null ? { order_ids: orderIds } : { order_ids: orderIds, courier_id: courierId },
        fallbackError: "Zakazlarni birlashtirishda xatolik",
      }),
    ),
  );
}

/** Zakazni manzildan ajratish (188 §2.4); bitta qolsa manzil tarqaladi (`cancelled`). */
export function removeOrderFromStop(stopId: number, orderId: string): Promise<DeliveryStop | null> {
  return call(async () =>
    mapStopResponse(
      await api.delete<unknown>(ENDPOINTS.chiefStopOrder(stopId, orderId), {
        fallbackError: "Zakazni manzildan ajratishda xatolik",
      }),
    ),
  );
}
