import { parseDate } from "@/lib/format";
import { asOptionalInt, asOptionalNumber, asOptionalString, asString, isRecord } from "@/lib/parse";

import { localDeadline, serverClock } from "./server-clock";

/**
 * Kuryerdan kuryerga uzatish so'rovi (hujjat 203 §4) — hamma endpoint va WS
 * hodisasida bir xil shakl. Kuryer A so'raydi, faqat logist tasdiqlaydi yoki
 * rad etadi; bosh kuryer faqat ko'radi (§1, §7). Zakaz kartasida (`chief/orders/`
 * ro'yxati va detali) — ochiq (`pending`) so'rov yoki `null` (§7.2). Sof modul.
 */

export const TRANSFER_STATUSES = ["pending", "approved", "rejected", "cancelled", "expired", "auto_closed"] as const;
export type TransferStatus = (typeof TRANSFER_STATUSES)[number];

/** Kuryer, bosh kuryer yoki logist; o'chirilgan bo'lsa `null` (§4). */
export type TransferPerson = { id: number | null; fullName: string };

/**
 * Uzatish tartibi (hujjat 226 §A1): `direct` — kuryer o'zi berdi, logist
 * tasdig'isiz (darhol `approved`); `approval` — eski tartib. Kalit yo'q yoki
 * notanish — `approval`.
 */
export type TransferMode = "direct" | "approval";

export type CourierTransfer = {
  id: number;
  orderId: string;
  orderNumber: string;
  status: TransferStatus;
  mode: TransferMode;
  /** Faqat `auto_closed` da (§3); boshqasida `null`. */
  closeReason: string | null;
  fromCourier: TransferPerson | null;
  toCourier: TransferPerson | null;
  chief: TransferPerson | null;
  /** Kuryer A yozgan sabab (majburiy, ≤ 255). */
  reason: string;
  requestedAt: Date | null;
  expiresAt: Date | null;
  /**
   * Ortga sanoq tugaydigan payt — SHU kompyuter soatida (§4: qurilma soatiga
   * ishonilmaydi). Ro'yxat va WS da `server_time` bor (205 E5): `expires_at −
   * (server_time − olingan payt)`. U yo'q (zakaz kartasi, eski server) —
   * olingan payt + `seconds_left`; u ham yo'q — `expires_at`. Ochiq bo'lmagan
   * so'rovda `null`.
   */
  deadline: Date | null;
  decidedAt: Date | null;
  /** Logist; kuryer bekor qilgan yoki tizim yopgan bo'lsa `null`. */
  decidedBy: TransferPerson | null;
  decisionNote: string | null;
};

function mapPerson(raw: unknown): TransferPerson | null {
  if (!isRecord(raw)) return null;
  const fullName = asString(raw.full_name ?? raw.name).trim();
  const id = asOptionalInt(raw.id);
  return fullName || id !== null ? { id, fullName } : null;
}

function asTransferStatus(value: unknown): TransferStatus {
  const text = asString(value).trim();
  // Notanish holat — yopilgan so'rov deb olinadi (sababi «So'rov yopildi», §3 qoidasi kabi).
  return (TRANSFER_STATUSES as readonly string[]).includes(text) ? (text as TransferStatus) : "auto_closed";
}

/**
 * `null` — obyekt yo'q yoki id siz (zakazda ochiq so'rov yo'q). `receivedAt` —
 * javob olingan lahza (kompyuter soatida; testda qat'iy beriladi);
 * `serverTime` — javob yoki hodisa ildizidagi `server_time` (205 E5).
 */
export function mapCourierTransfer(
  raw: unknown,
  receivedAt: number = Date.now(),
  serverTime: unknown = null,
): CourierTransfer | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id);
  if (id === null) return null;
  const status = asTransferStatus(raw.status);
  const expiresAt = parseDate(raw.expires_at);
  const clock = serverClock(serverTime, receivedAt);
  return {
    id,
    orderId: asString(raw.order_id),
    orderNumber: asString(raw.order_number),
    status,
    mode: asString(raw.mode).trim() === "direct" ? "direct" : "approval",
    closeReason: asOptionalString(raw.close_reason),
    fromCourier: mapPerson(raw.from_courier),
    toCourier: mapPerson(raw.to_courier),
    chief: mapPerson(raw.chief),
    reason: asString(raw.reason).trim(),
    requestedAt: parseDate(raw.requested_at),
    expiresAt,
    deadline: status === "pending" ? localDeadline(expiresAt, asOptionalNumber(raw.seconds_left), clock) : null,
    decidedAt: parseDate(raw.decided_at),
    decidedBy: mapPerson(raw.decided_by),
    decisionNote: asOptionalString(raw.decision_note),
  };
}

export function isTransferPending(transfer: CourierTransfer | null | undefined): transfer is CourierTransfer {
  return transfer?.status === "pending";
}

/** Bosh kuryer ko'zi bilan holat (§3). */
export const TRANSFER_STATUS_LABELS: Record<TransferStatus, string> = {
  pending: "Logist tasdig'i kutilmoqda",
  approved: "Tasdiqlandi",
  rejected: "Rad etildi",
  cancelled: "Kuryer qaytarib oldi",
  expired: "Muddati tugadi",
  auto_closed: "Avtomatik yopildi",
};

/** Kuryer o'zi bergani (hujjat 226) — logist tasdig'isiz. */
export function isDirectTransfer(transfer: Pick<CourierTransfer, "status" | "mode">): boolean {
  return transfer.status === "approved" && transfer.mode === "direct";
}

/** Qator belgisi: kuryer o'zi bergani — «Uzatildi», qolgani holat bo'yicha. */
export function transferStatusLabel(transfer: Pick<CourierTransfer, "status" | "mode">): string {
  return isDirectTransfer(transfer) ? "Uzatildi" : TRANSFER_STATUS_LABELS[transfer.status];
}

/** Holat nishonchasi rangi — token o'zgaruvchisi. */
export function transferStatusColor(status: TransferStatus): string {
  if (status === "pending") return "var(--warn)";
  if (status === "approved") return "var(--ok)";
  if (status === "rejected") return "var(--danger)";
  return "var(--ink-muted)";
}

/**
 * Yopilish sababi (§3 jadvali, bosh kuryer ko'zi bilan). Kuryer ismi alohida
 * (`who`) — ekranda tarjimasiz bo'lak (`data-no-translit`), matn esa tarjima
 * qilinadi. Ism yo'q (kuryer o'chirilgan, tarix qatori) — ismsiz jumla.
 */
export type TransferCloseText = { who: string | null; text: string };

type CloseRule = { subject: "from" | "to" | null; withName: string; withoutName: string };

const CLOSE_RULES: Readonly<Record<string, CloseRule>> = {
  delivered: { subject: null, withName: "", withoutName: "Kuryer zakazni o'zi yetkazdi" },
  refused: { subject: null, withName: "", withoutName: "Zakaz atkaz bo'ldi" },
  order_closed: { subject: null, withName: "", withoutName: "Zakaz yopildi" },
  status_changed: { subject: null, withName: "", withoutName: "Zakaz holati o'zgardi" },
  courier_changed: { subject: null, withName: "", withoutName: "Zakaz boshqa kuryerga berildi" },
  in_stop: { subject: null, withName: "", withoutName: "Zakaz birlashgan manzilga qo'shildi" },
  online_payment: { subject: null, withName: "", withoutName: "Onlayn to'lov boshlandi" },
  order_deleted: { subject: null, withName: "", withoutName: "Zakaz o'chirildi" },
  to_courier_off_shift: { subject: "to", withName: "smenadan chiqdi", withoutName: "Qabul qiluvchi kuryer smenadan chiqdi" },
  to_courier_inactive: { subject: "to", withName: "faol emas", withoutName: "Qabul qiluvchi kuryer faol emas" },
  to_courier_other_chief: { subject: "to", withName: "boshqa jamoada", withoutName: "Qabul qiluvchi kuryer boshqa jamoada" },
  from_courier_inactive: { subject: "from", withName: "faol emas", withoutName: "So'ragan kuryer faol emas" },
  from_courier_other_chief: { subject: "from", withName: "boshqa jamoaga o'tdi", withoutName: "So'ragan kuryer boshqa jamoaga o'tdi" },
};

/** Notanish yoki bo'sh sabab — keyin yangi sabab qo'shilishi mumkin (§3). */
export const UNKNOWN_CLOSE_TEXT = "So'rov yopildi";

export function transferCloseText(
  closeReason: string | null,
  names: { from: string | null; to: string | null } = { from: null, to: null },
): TransferCloseText {
  const rule = closeReason ? CLOSE_RULES[closeReason] : undefined;
  if (!rule) return { who: null, text: UNKNOWN_CLOSE_TEXT };
  const name = rule.subject === "from" ? names.from : rule.subject === "to" ? names.to : null;
  return name ? { who: name, text: rule.withName } : { who: null, text: rule.withoutName };
}

/** So'rov obyektidan — ismlar so'rovning o'zidan. */
export function closeTextOf(transfer: CourierTransfer): TransferCloseText {
  return transferCloseText(transfer.closeReason, {
    from: transfer.fromCourier?.fullName || null,
    to: transfer.toCourier?.fullName || null,
  });
}

/**
 * Qolgan daqiqa — faqat `pending` da, `deadline` bo'yicha (yuqoriga yaxlitlanadi:
 * 30 soniya qolsa ham «1 daq»). `0` — muddat o'tdi, server hali yopmagan (§11:
 * yopilish ~1 daqiqagacha kechikadi). Muddat noma'lum yoki so'rov yopiq — `null`.
 */
export function transferMinutesLeft(transfer: CourierTransfer, now: Date): number | null {
  if (transfer.status !== "pending" || !transfer.deadline) return null;
  const ms = transfer.deadline.getTime() - now.getTime();
  return ms <= 0 ? 0 : Math.ceil(ms / 60_000);
}

/** Ortga sanoq daqiqalik — 15 soniyalik tik yetarli (yaxlitlash bir daqiqadan ko'p adashmaydi). */
export const TRANSFER_TICK_MS = 15_000;
