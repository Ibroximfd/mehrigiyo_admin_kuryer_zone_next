import { isEndpointMissing } from "@/lib/api-availability";
import { ApiError, errorMessage } from "@/lib/api-client";

/** Server nom bermasa (hujjat 149 §E4): `kuryer_17_2026-11-30.xlsx`. */
export function courierOrdersFileName(courierId: number, day: string): string {
  return `kuryer_${courierId}_${day}.xlsx`;
}

export type ExportNotice = { tone: "info" | "error"; message: string };

/**
 * Yuklab bo'lmaganda nima deyiladi (hujjat 149 §E5). Endpoint hali chiqmagan (kodsiz 404) va kuryerda
 * yo'ldagi zakaz yo'q (`no_open_orders`) — xato emas, oddiy xabar; qolgani — serverning o'z matni.
 */
export function courierExportNotice(error: unknown): ExportNotice {
  if (isEndpointMissing(error)) return { tone: "info", message: "Excel serverda hali yoqilmagan" };
  if (error instanceof ApiError && error.code === "no_open_orders") {
    return { tone: "info", message: "Kuryerda yo'ldagi zakaz yo'q" };
  }
  return { tone: "error", message: errorMessage(error, "Excel faylini yuklab bo'lmadi") };
}
