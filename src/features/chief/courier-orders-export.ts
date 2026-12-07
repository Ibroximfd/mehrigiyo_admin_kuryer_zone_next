import { isEndpointMissing } from "@/lib/api-availability";
import { ApiError, errorMessage } from "@/lib/api-client";

/** Eksport turi: yuklab olish — Excel, Telegram'ga ulashish — PDF (egasi, 2026-12-07). */
export type CourierExportFormat = "xlsx" | "pdf";

/**
 * Server nom bermasa (hujjat 149 §E4, 213): kuryer tanlangan — `kuryer_17_2026-11-30.xlsx`,
 * aks holda `zakazlar_2026-11-30.xlsx` (yoki `.pdf`).
 */
export function ordersFileName(courierId: number | null, day: string, format: CourierExportFormat = "xlsx"): string {
  return courierId === null ? `zakazlar_${day}.${format}` : `kuryer_${courierId}_${day}.${format}`;
}

/**
 * Server bergan faylni ulashiladigan PDF ga aylantirish. Chrome ham turini (`application/pdf`), ham
 * kengaytmasini (`.pdf`) tekshiradi — ikkalasi to'g'ri qo'yiladi. Server `format=pdf` ni bilmasa
 * (eski server Excel qaytaradi) — `null`: PDF hali yoqilmagan.
 */
export function asCourierOrdersPdf(blob: Blob, serverName: string | null, fallbackName: string): File | null {
  const mime = blob.type.split(";")[0]?.trim().toLowerCase() ?? "";
  const pdfName = serverName !== null && serverName.toLowerCase().endsWith(".pdf") ? serverName : null;
  if (mime !== "application/pdf" && pdfName === null) return null;
  return new File([blob], pdfName ?? fallbackName, { type: "application/pdf" });
}

export type ExportNotice = { tone: "info" | "error"; message: string };

/**
 * Yuklab bo'lmaganda nima deyiladi (hujjat 149 §E5, 213). Endpoint hali chiqmagan (kodsiz 404) va
 * filtrga mos zakaz yo'q (`no_orders`; 213 gacha server — `no_open_orders`) — xato emas, oddiy xabar.
 * Qolgani (`too_many_orders`, `out_of_scope`, `courier_not_found` …) — serverning o'z matni (`detail`).
 */
export function courierExportNotice(error: unknown, format: CourierExportFormat = "xlsx"): ExportNotice {
  if (isEndpointMissing(error)) {
    return { tone: "info", message: format === "pdf" ? "PDF serverda hali yoqilmagan" : "Excel serverda hali yoqilmagan" };
  }
  if (error instanceof ApiError && error.code === "no_orders") {
    return { tone: "info", message: "Filtrga mos zakaz yo'q" };
  }
  if (error instanceof ApiError && error.code === "no_open_orders") {
    return { tone: "info", message: "Kuryerda yo'ldagi zakaz yo'q" };
  }
  return {
    tone: "error",
    message: errorMessage(error, format === "pdf" ? "PDF faylini tayyorlab bo'lmadi" : "Excel faylini yuklab bo'lmadi"),
  };
}
