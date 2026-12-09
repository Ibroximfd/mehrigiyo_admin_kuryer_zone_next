import { mapCourierTransfer } from "@/features/orders/courier-transfer";
import type { CourierTransfer } from "@/features/orders/courier-transfer";
import { asString, isRecord } from "@/lib/parse";

/**
 * Kuryer almashish hodisalari (hujjat 203 §7.3, §6.6):
 * `{type, order_id, order_number, courier_transfer: §4, pending_count}`.
 *
 * Bosh kuryer soketi filial guruhida ham, `chief_{seat}` guruhida ham turadi —
 * har hodisa IKKI MARTA keladi (§11, 3-bosqich). Takror `courier_transfer.id` +
 * `status` bo'yicha tashlanadi: so'rov holati faqat oldinga yuradi (`pending` →
 * yopiq), shuning uchun bu juftlik bitta o'tishni aniq bildiradi. Hodisadagi
 * `pending_count` olinmaydi — filial nusxasida u butun filialniki; son
 * `chief/courier-transfers/` dan qayta so'raladi. Sof modul.
 */

export const TRANSFER_EVENT_TYPES = ["courier_transfer_requested", "courier_transfer_updated"] as const;
export type TransferEventType = (typeof TRANSFER_EVENT_TYPES)[number];

export type TransferEvent = { type: TransferEventType; orderId: string; transfer: CourierTransfer };

function isTransferEventType(value: string): value is TransferEventType {
  return (TRANSFER_EVENT_TYPES as readonly string[]).includes(value);
}

/**
 * Boshqa hodisa yoki buzuq yuk — `null`. `receivedAt` — hodisa kelgan lahza;
 * ortga sanoq hodisadagi `server_time` bo'yicha (205 E5).
 */
export function readTransferEvent(raw: unknown, receivedAt: number = Date.now()): TransferEvent | null {
  if (!isRecord(raw)) return null;
  const type = asString(raw.type);
  if (!isTransferEventType(type)) return null;
  const transfer = mapCourierTransfer(raw.courier_transfer, receivedAt, raw.server_time);
  if (!transfer) return null;
  const orderId = asString(raw.order_id) || transfer.orderId;
  return { type, orderId, transfer };
}

/** Bitta o'tish kaliti: so'rov id si + holati. */
export function transferEventKey(event: TransferEvent): string {
  return `${event.transfer.id}:${event.transfer.status}`;
}

/** Eslab qolinadigan oxirgi kalitlar — xotira cheksiz o'smasin. */
export const SEEN_TRANSFER_EVENTS_LIMIT = 200;

export type SeenTransferEvents = readonly string[];

/**
 * Takrorni tashlash reduktori: yangi o'tish — `fresh: true` va kalit eslab
 * qolinadi; ko'rilgani — `fresh: false`, holat o'zgarmaydi.
 */
export function acceptTransferEvent(
  seen: SeenTransferEvents,
  event: TransferEvent,
): { fresh: boolean; seen: SeenTransferEvents } {
  const key = transferEventKey(event);
  if (seen.includes(key)) return { fresh: false, seen };
  return { fresh: true, seen: [...seen, key].slice(-SEEN_TRANSFER_EVENTS_LIMIT) };
}
