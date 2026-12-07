import { mapLogistOrder } from "@/features/orders/types";
import type { LogistOrder } from "@/features/orders/types";
import { api, ApiError, errorCode } from "@/lib/api-client";
import type { QueryValue } from "@/lib/api-client";
import { isEndpointMissing } from "@/lib/api-availability";
import { ENDPOINTS } from "@/lib/api-constants";
import { asPage } from "@/lib/paginate";
import { saveBlob } from "@/lib/save-file";

import { mapImportFilials } from "./filials";
import type { ImportFilial } from "./filials";
import { mapProductMappings } from "./product-map";
import type { ProductMapping } from "./product-map";
import {
  mapCommitResult,
  mapImportDetail,
  mapImportHistory,
  mapOrderImport,
  mapParserStatus,
  mapRowsUpdate,
  mapUndoResult,
} from "./types";
import type {
  CommitResult,
  ImportDetail,
  ImportHistory,
  OrderImport,
  ParserChoice,
  ParserStatus,
  RowsUpdate,
  UndoResult,
} from "./types";

/**
 * Fayldan yuklash tarmoq qatlami (hujjat 178-B, javob 189 §1). Marshrut hali
 * yo'q server (kodsiz 404) — `endpoint_missing`: sahifa «server hali
 * chiqarmagan» deb xotirjam aytadi. Kodli 404 (`import_not_found`) o'z kodi bilan.
 */
function notReady(): ApiError {
  return new ApiError("Fayldan yuklash serverda hali yo'q", 404, { code: "endpoint_missing" }, "endpoint_missing");
}

async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (isEndpointMissing(error)) throw notReady();
    throw error;
  }
}

function notFound(): ApiError {
  return new ApiError("Yuklash topilmadi", 404, { code: "import_not_found" }, "import_not_found");
}

/** AI holati (189 §1.2). Server bermasa — `null` (oyna oldindan ogohlantirmaydi, javobga qaraydi). */
export async function fetchParserStatus(signal?: AbortSignal): Promise<ParserStatus | null> {
  try {
    return mapParserStatus(
      await api.get<unknown>(ENDPOINTS.chiefImportParserStatus, { signal, fallbackError: "AI holatini yuklashda xatolik" }),
    );
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) return null;
    throw error;
  }
}

/**
 * Yuklash filiallari (206 §3). Eski server (marshrutsiz 404) — `null`: chaqiruvchi
 * avvalgi manbaga (`sales-centers/`) qaytadi.
 */
export async function fetchImportFilials(signal?: AbortSignal): Promise<ImportFilial[] | null> {
  try {
    return mapImportFilials(
      await api.get<unknown>(ENDPOINTS.chiefImportFilials, { signal, fallbackError: "Filiallar ro'yxatini yuklashda xatolik" }),
    );
  } catch (error) {
    if (isEndpointMissing(error)) return null;
    throw error;
  }
}

export type UploadPayload = {
  file: File;
  filialId: number;
  note: string;
  parser: ParserChoice;
};

/**
 * `POST order-imports/` (multipart). O'qish fonda — javob `201`, `status: parsing`.
 * `delivery_date` yuborilmaydi: sana fayl qatorida, bo'lmasa server bugunni oladi (189 §1.1).
 */
export function uploadImport(payload: UploadPayload): Promise<OrderImport> {
  const form = new FormData();
  form.append("file", payload.file, payload.file.name);
  form.append("filial_id", String(payload.filialId));
  if (payload.note.trim()) form.append("note", payload.note.trim());
  form.append("parser", payload.parser);
  return call(async () => {
    const result = mapOrderImport(
      await api.post<unknown>(ENDPOINTS.chiefImports, {
        body: form,
        // 10 MB fayl sekin internetda 30 soniyadan uzoq ketadi.
        timeout: 180_000,
        fallbackError: "Faylni yuklashda xatolik",
      }),
    );
    if (!result) throw new ApiError("Server yuklash raqamini qaytarmadi", undefined, null);
    return result;
  });
}

/** Tarix filtri — faqat filial (egasi, 2026-12-06: holat va sana filtri kerak emas). */
export type HistoryFilters = {
  filialId: number | null;
  page: number;
};

export const HISTORY_PAGE_SIZE = 20;

export function historyParams(filters: HistoryFilters): Record<string, QueryValue> {
  return {
    filial_id: filters.filialId,
    page: filters.page,
    page_size: HISTORY_PAGE_SIZE,
  };
}

export function fetchImportHistory(filters: HistoryFilters, signal?: AbortSignal): Promise<ImportHistory> {
  return call(async () =>
    mapImportHistory(
      await api.get<unknown>(ENDPOINTS.chiefImports, {
        searchParams: historyParams(filters),
        signal,
        fallbackError: "Yuklashlar tarixini yuklashda xatolik",
      }),
      filters.page,
    ),
  );
}

export function fetchImportDetail(importId: number, signal?: AbortSignal): Promise<ImportDetail> {
  return call(async () => {
    const detail = mapImportDetail(
      await api.get<unknown>(ENDPOINTS.chiefImport(importId), { signal, fallbackError: "Yuklashni ochishda xatolik" }),
    );
    if (!detail) throw notFound();
    return detail;
  });
}

/** Qatorni tuzatish — faqat o'zgargan maydonlar (`edit.ts` `rowPatch`), `confirm_amount`, `include`. */
export function patchImportRow(importId: number, row: number, body: Record<string, unknown>): Promise<RowsUpdate> {
  return call(async () =>
    mapRowsUpdate(
      await api.patch<unknown>(ENDPOINTS.chiefImportRow(importId, row), {
        json: body,
        fallbackError: "Qatorni saqlashda xatolik",
      }),
    ),
  );
}

/** Ko'p qator: `include` yoki taxminiy mahsulotlarni tasdiqlash (`confirm: true`). */
export function bulkImportRows(
  importId: number,
  body: { rows: number[]; include: boolean } | { rows: number[]; confirm: true },
): Promise<RowsUpdate> {
  return call(async () =>
    mapRowsUpdate(
      await api.post<unknown>(ENDPOINTS.chiefImportRowsBulk(importId), {
        json: body,
        fallbackError: "Qatorlarni saqlashda xatolik",
      }),
    ),
  );
}

/** Mahsulot mosliklari — faqat filial bilan (`filial_id` majburiy, 192 §4.5). */
export function fetchProductMap(filialId: number, signal?: AbortSignal): Promise<ProductMapping[]> {
  return call(async () =>
    mapProductMappings(
      await api.get<unknown>(ENDPOINTS.chiefImportProductMap, {
        searchParams: { filial_id: filialId },
        signal,
        fallbackError: "Mosliklarni yuklashda xatolik",
      }),
    ),
  );
}

/**
 * Moslikni o'chirish: `204`. `404 not_found` — allaqachon yo'q (kimdir
 * o'chirgan): natija bir xil, ro'yxat yangilanadi — xato ko'rsatilmaydi.
 */
export async function deleteProductMapping(id: number): Promise<"deleted" | "gone"> {
  try {
    await call(() => api.delete<unknown>(ENDPOINTS.chiefImportProductMapItem(id), { fallbackError: "Moslikni o'chirishda xatolik" }));
    return "deleted";
  } catch (error) {
    if (errorCode(error) === "not_found") return "gone";
    throw error;
  }
}

/** Zakazlarni yaratish — `Idempotency-Key` bilan (`commit-key.ts`). Ko'p qatorda server 120 s gacha ishlaydi. */
export function commitImport(importId: number, idempotencyKey: string): Promise<CommitResult> {
  return call(async () =>
    mapCommitResult(
      await api.post<unknown>(ENDPOINTS.chiefImportCommit(importId), {
        headers: { "Idempotency-Key": idempotencyKey },
        timeout: 150_000,
        fallbackError: "Zakazlarni yaratishda xatolik",
      }),
    ),
  );
}

export function cancelImport(importId: number): Promise<OrderImport | null> {
  return call(async () =>
    mapOrderImport(
      await api.post<unknown>(ENDPOINTS.chiefImportCancel(importId), { fallbackError: "Yuklashni yopishda xatolik" }),
    ),
  );
}

export function undoImport(importId: number): Promise<UndoResult | null> {
  return call(async () =>
    mapUndoResult(
      await api.post<unknown>(ENDPOINTS.chiefImportUndo(importId), {
        timeout: 120_000,
        fallbackError: "Yuklashni bekor qilishda xatolik",
      }),
    ),
  );
}

async function downloadTo(path: string, searchParams: Record<string, QueryValue> | undefined, fallbackName: string) {
  const file = await call(() => api.download(path, { searchParams, fallbackError: "Faylni yuklab bo'lmadi" }));
  const name = file.fileName ?? fallbackName;
  saveBlob(file.blob, name);
  return name;
}

/** `zakaz_shablon.xlsx` — filial berilsa, faqat uning sotuv mahsulotlari. */
export function downloadTemplate(filialId: number | null): Promise<string> {
  return downloadTo(ENDPOINTS.chiefImportTemplate, filialId ? { filial_id: filialId } : undefined, "zakaz_shablon.xlsx");
}

/** Xato va o'tkazilgan qatorlar (xlsx) — filialga qaytarish uchun. */
export function downloadImportErrors(importId: number): Promise<string> {
  return downloadTo(ENDPOINTS.chiefImportErrors(importId), undefined, `xatolar_${importId}.xlsx`);
}

/** Asl fayl. */
export function downloadImportFile(importId: number, fileName: string): Promise<string> {
  return downloadTo(ENDPOINTS.chiefImportFile(importId), undefined, fileName || `yuklash_${importId}`);
}

export const IMPORT_ORDERS_PAGE_SIZE = 50;

/** Shu yuklashdan yaratilgan zakazlar — hozirgi holati bilan (`chief/orders/?import_id=`). */
export function fetchImportOrders(
  importId: number,
  page: number,
  signal?: AbortSignal,
): Promise<{ orders: LogistOrder[]; count: number | null; hasMore: boolean }> {
  return call(async () => {
    const result = asPage(
      await api.get<unknown>(ENDPOINTS.chiefOrders, {
        searchParams: { import_id: importId, scope: "all", page, page_size: IMPORT_ORDERS_PAGE_SIZE },
        signal,
        fallbackError: "Zakazlarni yuklashda xatolik",
      }),
    );
    return { orders: result.items.map(mapLogistOrder), count: result.total, hasMore: result.hasMore };
  });
}
