import { transferCloseText } from "@/features/orders/courier-transfer";
import type { TransferCloseText } from "@/features/orders/courier-transfer";
import { asOptionalString, asRecord, asString, isRecord } from "@/lib/parse";
import type { Json } from "@/lib/parse";

/**
 * Zakaz tarixidagi kuryerdan kuryerga uzatish qatorlari (hujjat 203 §7.2):
 * `courier_transfer_*` va tasdiqdagi `courier_reassigned` (`reason:
 * "courier_transfer"`). Qo'shimcha kalitlar qatorning o'zida yoki `payload`
 * ichida kelishi mumkin — ikkalasi ham o'qiladi. Sof modul.
 */

export type TransferHistoryKind = "requested" | "approved" | "rejected" | "cancelled" | "expired" | "auto_closed" | "reassigned";

export type TransferHistory = {
  kind: TransferHistoryKind;
  fromCourier: string | null;
  toCourier: string | null;
  /** Kuryer A yozgan sabab — `requested`. */
  reason: string | null;
  /** Logist izohi — `approved` / `rejected`. */
  note: string | null;
  /** Yopilish sababi — `auto_closed` (§3). */
  closeReason: string | null;
  /** Qatorni yozgan (A, logist); seed yoki tizim qatorida `null`. */
  actor: string | null;
};

const KIND_BY_ACTION: Readonly<Record<string, TransferHistoryKind>> = {
  courier_transfer_requested: "requested",
  courier_transfer_approved: "approved",
  courier_transfer_rejected: "rejected",
  courier_transfer_cancelled: "cancelled",
  courier_transfer_expired: "expired",
  courier_transfer_auto_closed: "auto_closed",
};

/** `HISTORY_LABELS` ga qo'shiladi — `historyLabel()` ham shu yorliqlarni beradi. */
export const TRANSFER_HISTORY_LABELS: Readonly<Record<string, string>> = {
  courier_transfer_requested: "Kuryer almashish so'raldi",
  courier_transfer_approved: "Logist kuryer almashishni tasdiqladi",
  courier_transfer_rejected: "Logist kuryer almashishni rad etdi",
  courier_transfer_cancelled: "Kuryer so'rovni qaytarib oldi",
  courier_transfer_expired: "Kuryer almashish so'rovi muddati tugadi",
  courier_transfer_auto_closed: "Kuryer almashish so'rovi yopildi",
};

/** Tasdiqdagi qayta biriktirish — server `text` i o'rniga (u oddiy almashtirishdagidek yozadi). */
const REASSIGNED_TITLE = "Kuryer almashdi — logist so'rovni tasdiqladi";

/** Tasdiqdagi qayta biriktirish belgisi (`payload.reason`). */
export const COURIER_TRANSFER_REASON = "courier_transfer";

/** Tarixdagi shaxs — satr yoki `{full_name}`. */
function personName(value: unknown): string | null {
  return isRecord(value) ? asOptionalString(value.full_name ?? value.name) : asOptionalString(value);
}

function actionCode(action: string): string {
  return action.replace(/^order\./, "");
}

/** Uzatish qatori bo'lmasa — `null` (tarix oddiy yorliq bilan chiziladi). */
export function mapTransferHistory(row: Json): TransferHistory | null {
  const payload = asRecord(row.payload);
  const read = (key: string): unknown => row[key] ?? payload[key];
  const code = actionCode(asString(row.action));
  const kind =
    KIND_BY_ACTION[code] ??
    (code === "courier_reassigned" && asString(read("reason")) === COURIER_TRANSFER_REASON ? "reassigned" : undefined);
  if (!kind) return null;
  return {
    kind,
    fromCourier: personName(read("from_courier")),
    toCourier: personName(read("to_courier")),
    // `reassigned` da `reason` — belgi (`courier_transfer`), kuryer matni emas.
    reason: kind === "requested" ? asOptionalString(read("reason")) : null,
    note: kind === "approved" || kind === "rejected" ? asOptionalString(read("note")) : null,
    closeReason: kind === "auto_closed" ? asOptionalString(read("close_reason")) : null,
    actor: personName(read("actor")),
  };
}

export function transferHistoryTitle(history: TransferHistory): string {
  if (history.kind === "reassigned") return REASSIGNED_TITLE;
  return TRANSFER_HISTORY_LABELS[`courier_transfer_${history.kind}`] ?? REASSIGNED_TITLE;
}

/** `auto_closed` sababi (§3); boshqa qatorda — `null`. */
export function transferHistoryClose(history: TransferHistory): TransferCloseText | null {
  if (history.kind !== "auto_closed") return null;
  return transferCloseText(history.closeReason, { from: history.fromCourier, to: history.toCourier });
}

/** Qatorda ko'rsatiladigan iqtibos: kuryer sababi yoki logist izohi. */
export function transferHistoryQuote(history: TransferHistory): string | null {
  return history.reason ?? history.note;
}

/** Tasdiq va qayta biriktirish qatorlari orasidagi eng katta farq — «bir daqiqa ichida». */
const TWIN_WINDOW_MS = 60_000;

type TimedTransferRow = { at: Date | null; transfer: TransferHistory | null };

/** `reassigned` qatori yonidagi `approved` qatorining egizagimi: o'sha kuryerlar, bir daqiqa ichida. */
function isApprovedTwin(reassigned: TimedTransferRow, neighbour: TimedTransferRow | undefined): boolean {
  const a = reassigned.transfer;
  const b = neighbour?.transfer;
  if (!a || !b || b.kind !== "approved" || !reassigned.at || !neighbour?.at) return false;
  if (!a.fromCourier || !a.toCourier) return false;
  return (
    a.fromCourier === b.fromCourier &&
    a.toCourier === b.toCourier &&
    Math.abs(reassigned.at.getTime() - neighbour.at.getTime()) <= TWIN_WINDOW_MS
  );
}

/**
 * Tasdiqda server ikki qator yozadi (203 §7.2): `courier_transfer_approved` va
 * `courier_reassigned` (`reason: "courier_transfer"`) — ekranda bir xil «A → B».
 * Yonma-yon turgan, o'sha kuryerlar va bir daqiqa ichidagi juftlikda faqat tasdiq
 * qatori ko'rsatiladi; mos tasdiq qatori bo'lmasa qayta biriktirish qatori qoladi.
 * Faqat ko'rinish — ma'lumot o'zgarmaydi. Sof funksiya.
 */
export function collapseTransferHistory<T extends TimedTransferRow>(entries: readonly T[]): T[] {
  return entries.filter((entry, index) => {
    if (entry.transfer?.kind !== "reassigned") return true;
    return !isApprovedTwin(entry, entries[index - 1]) && !isApprovedTwin(entry, entries[index + 1]);
  });
}
