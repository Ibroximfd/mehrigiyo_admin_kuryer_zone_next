import { mapLogistOrder } from "@/features/orders/types";
import type { LogistOrder } from "@/features/orders/types";
import { api, ApiError } from "@/lib/api-client";
import type { QueryValue } from "@/lib/api-client";
import { isEndpointMissing } from "@/lib/api-availability";
import { ENDPOINTS } from "@/lib/api-constants";
import { todayIso } from "@/lib/format";
import { asPage } from "@/lib/paginate";
import { saveBlob } from "@/lib/save-file";

import { filialExcelName } from "./links";
import { ordersExportName, ordersExportParams } from "./orders-export";
import type { ExportFilial, OrdersExportKind } from "./orders-export";
import type { DrillRange } from "./links";
import { mapFilialDetail, mapFilialReport, mapHandoverResult } from "./types";
import type { FilialDetail, FilialMoney, FilialReport, FilialHandover } from "./types";
import type { HandoverInput } from "./handover";

/**
 * «Filiallar hisoboti» tarmoq qatlami (hujjat 187). Endpoint hali chiqmagan
 * (kodsiz 404) — `endpoint_missing`: sahifa «server hali chiqarmagan» deb
 * xotirjam aytadi. Kodli 404 (`filial_not_found`) o'z kodi bilan qoladi.
 */
function notReady(): ApiError {
  return new ApiError("Filiallar hisoboti serverda hali yo'q", 404, { code: "endpoint_missing" }, "endpoint_missing");
}

async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (isEndpointMissing(error)) throw notReady();
    throw error;
  }
}

function period(range: DrillRange): Record<string, QueryValue> {
  return { date_from: range.dateFrom, date_to: range.dateTo };
}

export function fetchFilialReport(range: DrillRange, signal?: AbortSignal): Promise<FilialReport> {
  return call(async () =>
    mapFilialReport(
      await api.get<unknown>(ENDPOINTS.chiefFilialReport, {
        searchParams: period(range),
        signal,
        fallbackError: "Filiallar hisobotini yuklashda xatolik",
      }),
    ),
  );
}

export function fetchFilialDetail(filialId: number, range: DrillRange, signal?: AbortSignal): Promise<FilialDetail> {
  return call(async () => {
    const detail = mapFilialDetail(
      await api.get<unknown>(ENDPOINTS.chiefFilialReportDetail(filialId), {
        searchParams: period(range),
        signal,
        fallbackError: "Filial hisobotini yuklashda xatolik",
      }),
    );
    if (!detail) throw new ApiError("Filial topilmadi", 404, { code: "filial_not_found" }, "filial_not_found");
    return detail;
  });
}

/** Excel (187 §8) — fayl serverda yasaladi, rasmiy nom bilan. Qaytaradi: fayl nomi. */
export async function downloadFilialExcel(filial: { id: number; code: string }, range: DrillRange): Promise<string> {
  const file = await call(() =>
    api.download(ENDPOINTS.chiefFilialReportExport(filial.id), {
      searchParams: period(range),
      fallbackError: "Excel faylini yuklab bo'lmadi",
    }),
  );
  const name = file.fileName ?? filialExcelName(filial, range);
  saveBlob(file.blob, name);
  return name;
}

/**
 * Filial zakazlari Excel'i (190 §3): `received` — davr bilan, `undelivered` —
 * faqat hozir (`date` yuborilmaydi). Qaytaradi: saqlangan fayl nomi.
 */
export async function downloadFilialOrdersExcel(input: {
  kind: OrdersExportKind;
  selected: readonly ExportFilial[];
  /** Tanlov hisobotdagi hamma karta filiali — `sales_filial` yuborilmaydi. */
  everyCard: boolean;
  range: DrillRange;
}): Promise<string> {
  const file = await call(() =>
    api.download(ENDPOINTS.chiefFilialOrdersExport, {
      searchParams: ordersExportParams(input.kind, input.selected, input.everyCard, input.range),
      fallbackError: "Excel faylini yuklab bo'lmadi",
    }),
  );
  const name = file.fileName ?? ordersExportName(input.kind, input.selected, input.range, todayIso());
  saveBlob(file.blob, name);
  return name;
}

/**
 * «Topshirdim» (187 §5). `clientActionId` — oyna ochilganda bir marta: internet
 * uzilib qayta yuborilsa server o'sha yozuvni qaytaradi, ikkinchisi yozilmaydi.
 * Davr — ekrandagi: javobdagi `money` shu davr bo'yicha keladi.
 * `chosenFilialId` — `400 filial_required` dan keyin tanlangan logistika (206 §2):
 * qayta yuborishda `filial_id` bo'lib ketadi; tanlanmagan bo'lsa kalit yo'q.
 */
export async function createHandover(
  filialId: number,
  input: HandoverInput & { clientActionId: string; chosenFilialId: number | null },
  range: DrillRange,
): Promise<{ handover: FilialHandover | null; money: FilialMoney | null }> {
  const json: Record<string, unknown> = { date: input.date, amount: input.amount, client_action_id: input.clientActionId };
  if (input.note.trim()) json.note = input.note.trim();
  if (input.chosenFilialId !== null) json.filial_id = input.chosenFilialId;
  return mapHandoverResult(
    await api.post<unknown>(ENDPOINTS.chiefFilialHandovers(filialId), {
      json,
      searchParams: period(range),
      fallbackError: "Topshirilgan pulni yozishda xatolik",
    }),
  );
}

/** Bekor qilish — faqat o'zi yozgan va yozilgan kuni; yozuv o'chmaydi, izi qoladi. */
export async function cancelHandover(filialId: number, handoverId: number, range: DrillRange): Promise<FilialMoney | null> {
  return mapHandoverResult(
    await api.delete<unknown>(ENDPOINTS.chiefFilialHandover(filialId, handoverId), {
      searchParams: period(range),
      fallbackError: "Yozuvni bekor qilishda xatolik",
    }),
  ).money;
}

const DRILL_PAGE_SIZE = 50;

/** Son ostidagi zakazlar — `chief/orders/` 187 §3 parametrlari bilan, sahifalab. */
export function fetchDrillOrders(
  params: Record<string, QueryValue>,
  page: number,
  signal?: AbortSignal,
): Promise<{ orders: LogistOrder[]; count: number | null; hasMore: boolean }> {
  return call(async () => {
    const result = asPage(
      await api.get<unknown>(ENDPOINTS.chiefOrders, {
        searchParams: { ...params, page, page_size: DRILL_PAGE_SIZE },
        signal,
        fallbackError: "Zakazlarni yuklashda xatolik",
      }),
    );
    return { orders: result.items.map(mapLogistOrder), count: result.total, hasMore: result.hasMore };
  });
}
