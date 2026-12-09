import { transferCloseText } from "@/features/orders/courier-transfer";
import type { TransferCloseText } from "@/features/orders/courier-transfer";
import { asOptionalInt, asOptionalString, asRecord, asString, isRecord } from "@/lib/parse";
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
  /** Kuryer o'zi berdi, logist tasdig'isiz (hujjat 226): `mode: "direct"` — qatorda yoki `payload` da. */
  direct: boolean;
  /**
   * Qaysi so'rov (205 E3): `courier_transfer_id` — qatorda yoki `payload` da.
   * Tasdiq va qayta biriktirish juftligi shu bo'yicha; eski qatorda `null`.
   */
  transferId: number | null;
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

/** Kuryer o'zi bergani (hujjat 226) — «logist tasdiqladi» deyilmaydi. */
const DIRECT_TITLE = "Kuryer zakazni boshqa kuryerga berdi";

/** Tasdiqdagi qayta biriktirish belgisi (`payload.reason`). */
export const COURIER_TRANSFER_REASON = "courier_transfer";

/** Tarixdagi shaxs — satr (205 E2: bosh kuryer tarixida ism MATN) yoki `{full_name}`. */
function personName(value: unknown): string | null {
  return isRecord(value) ? asOptionalString(value.full_name ?? value.name) : asOptionalString(value);
}

/** Birinchi bo'sh bo'lmagan matn — bo'sh satr (`""`) keyingisiga o'tkazadi. */
function firstText(...values: unknown[]): string | null {
  for (const value of values) {
    const text = asOptionalString(value);
    if (text) return text;
  }
  return null;
}

function actionCode(action: string): string {
  return action.replace(/^order\./, "");
}

/**
 * Uzatish qatori bo'lmasa — `null` (tarix oddiy yorliq bilan chiziladi).
 *
 * 205 E2: bosh kuryer tarixi qatorida `from_courier`/`to_courier`/`actor` —
 * ism MATN, yonida `payload` (logist lentasidagi tekis kalitlar:
 * `from_courier_name`, `to_courier_name`, `reason`, `note`, `close_reason`,
 * `courier_transfer_id`). Ustunlik `payload` niki; obyekt shakli ham o'qiladi.
 */
export function mapTransferHistory(row: Json): TransferHistory | null {
  const payload = asRecord(row.payload);
  const text = (key: string): string | null => firstText(payload[key], row[key]);
  const person = (key: string): string | null =>
    firstText(payload[`${key}_name`]) ?? personName(payload[key]) ?? personName(row[key]);
  const code = actionCode(asString(row.action));
  const reassigned =
    code === "courier_reassigned" &&
    [payload.reason, row.reason].some((value) => asString(value) === COURIER_TRANSFER_REASON);
  const kind = KIND_BY_ACTION[code] ?? (reassigned ? "reassigned" : undefined);
  if (!kind) return null;
  const direct = text("mode") === "direct";
  return {
    kind,
    fromCourier: person("from_courier"),
    toCourier: person("to_courier"),
    // `reassigned` da `reason` — belgi (`courier_transfer`), kuryer matni emas.
    reason: kind === "requested" || (kind === "approved" && direct) ? text("reason") : null,
    note: (kind === "approved" && !direct) || kind === "rejected" ? text("note") : null,
    closeReason: kind === "auto_closed" ? text("close_reason") : null,
    actor: personName(row.actor) ?? personName(payload.actor),
    transferId: asOptionalInt(row.courier_transfer_id ?? payload.courier_transfer_id),
    direct,
  };
}

export function transferHistoryTitle(history: TransferHistory): string {
  if (history.direct && (history.kind === "approved" || history.kind === "reassigned")) return DIRECT_TITLE;
  if (history.kind === "reassigned") return REASSIGNED_TITLE;
  return TRANSFER_HISTORY_LABELS[`courier_transfer_${history.kind}`] ?? REASSIGNED_TITLE;
}

/** `auto_closed` sababi (§3); boshqa qatorda — `null`. */
export function transferHistoryClose(history: TransferHistory): TransferCloseText | null {
  if (history.kind !== "auto_closed") return null;
  return transferCloseText(history.closeReason, { from: history.fromCourier, to: history.toCourier });
}

/** Qatorda ko'rsatiladigan iqtibos: kuryer sababi (so'rov, o'zi bergani) yoki logist izohi. */
export function transferHistoryQuote(history: TransferHistory): string | null {
  return history.reason ?? history.note;
}

/** Eski qatorlar zaxirasi: tasdiq va qayta biriktirish orasidagi eng katta farq — «bir daqiqa ichida». */
const TWIN_WINDOW_MS = 60_000;

type TimedTransferRow = { at: Date | null; transfer: TransferHistory | null };

/**
 * Zaxira (id siz eski qator): `reassigned` yonidagi `approved` qatorining
 * egizagimi — o'sha kuryerlar, bir daqiqa ichida. Ikkalasida id bo'lsa vaqtga
 * tayanilmaydi (205 E3) — juftlikni faqat id hal qiladi.
 */
function isLegacyApprovedTwin(reassigned: TimedTransferRow, neighbour: TimedTransferRow | undefined): boolean {
  const a = reassigned.transfer;
  const b = neighbour?.transfer;
  if (!a || !b || b.kind !== "approved" || !reassigned.at || !neighbour?.at) return false;
  if (a.transferId !== null && b.transferId !== null) return false;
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
 * 205 E3: qayta biriktirish yashiriladi, agar uning `courier_transfer_id` si
 * biror tasdiq qatorinikiga teng bo'lsa (vaqt va joyidan qat'i nazar). Biror
 * tomonda id yo'q (eski qator) — zaxira: yonma-yon, o'sha kuryerlar, bir daqiqa
 * ichida. Mos tasdiq bo'lmasa qayta biriktirish qoladi; `courier_assigned`
 * qatoriga tegilmaydi. Faqat ko'rinish — ma'lumot o'zgarmaydi. Sof funksiya.
 */
export function collapseTransferHistory<T extends TimedTransferRow>(entries: readonly T[]): T[] {
  const approvedIds = new Set<number>();
  for (const entry of entries) {
    if (entry.transfer?.kind === "approved" && entry.transfer.transferId !== null) approvedIds.add(entry.transfer.transferId);
  }
  return entries.filter((entry, index) => {
    const transfer = entry.transfer;
    if (transfer?.kind !== "reassigned") return true;
    if (transfer.transferId !== null && approvedIds.has(transfer.transferId)) return false;
    return !isLegacyApprovedTwin(entry, entries[index - 1]) && !isLegacyApprovedTwin(entry, entries[index + 1]);
  });
}
