import { format, isSameDay, isSameYear, subDays } from "date-fns";

import { formatClock, formatUzDate, parseDate } from "@/lib/format";

import { isLocalStaffMessage } from "./types";
import type { StaffMessage } from "./types";

/**
 * Lenta va ro'yxat ko'rinishi — sof yordamchilar (logist saytidagi chat bilan
 * bir xil qoidalar): kun ajratgichi, ketma-ket xabarda ism takrorlanmasligi,
 * ro'yxatdagi vaqt.
 */

/** Ro'yxat qatoridagi vaqt: bugun — soat, shu yil — kun.oy, aks holda to'liq sana. */
export function listTime(date: Date, now = new Date()): string {
  if (isSameDay(date, now)) return formatClock(date);
  if (isSameYear(date, now)) return format(date, "dd.MM");
  return format(date, "dd.MM.yyyy");
}

/** Kun ajratgichi: «Bugun», «Kecha», aks holda `24-avgust, dushanba`. */
export function dayLabel(date: Date, now = new Date()): string {
  if (isSameDay(date, now)) return "Bugun";
  if (isSameDay(date, subDays(now, 1))) return "Kecha";
  return formatUzDate(date);
}

export type TimelineRow = { message: StaffMessage; showSender: boolean };
export type TimelineDay = { key: string; label: string; rows: TimelineRow[] };

/** Bir odamning ketma-ket xabarlari shu oraliqda bitta guruh — ism bir marta. */
const SENDER_GAP_MS = 5 * 60 * 1000;

function senderKey(message: StaffMessage): string {
  if (message.isMine) return "me";
  return `${message.sender?.kind ?? ""}:${message.sender?.userId ?? message.sender?.fullName ?? ""}`;
}

/** Xabarlar (eskidan yangiga) → kunlar; har kunda ism faqat ketma-ketlik boshida. */
export function groupByDay(messages: readonly StaffMessage[], now = new Date()): TimelineDay[] {
  const days: TimelineDay[] = [];
  let previous: StaffMessage | null = null;
  for (const message of messages) {
    const created = parseDate(message.createdAt) ?? now;
    const key = format(created, "yyyy-MM-dd");
    let day = days.at(-1);
    if (!day || day.key !== key) {
      day = { key, label: dayLabel(created, now), rows: [] };
      days.push(day);
      previous = null;
    }
    const previousAt = previous ? (parseDate(previous.createdAt)?.getTime() ?? 0) : 0;
    const showSender =
      previous === null ||
      previous.kind === "system" ||
      senderKey(previous) !== senderKey(message) ||
      created.getTime() - previousAt > SENDER_GAP_MS;
    day.rows.push({ message, showSender });
    previous = message;
  }
  return days;
}

/**
 * Server lentasi + hali yuborilmagan mahalliy nusxalar. Aks-sadosi (`client_id`)
 * lentaga tushgan nusxa olib tashlanadi — bitta xabar ikki marta chiqmaydi.
 */
export function mergeTimeline(server: readonly StaffMessage[], outbox: readonly StaffMessage[]): StaffMessage[] {
  if (outbox.length === 0) return [...server];
  const echoed = new Set(server.flatMap((message) => (message.clientId ? [message.clientId] : [])));
  const pending = outbox.filter((message) => !(message.clientId && echoed.has(message.clientId)));
  return [...server, ...pending];
}

/** O'qildi kursori uchun: lentadagi eng katta server id (mahalliylarsiz). */
export function lastServerMessageId(messages: readonly StaffMessage[]): number | null {
  let last: number | null = null;
  for (const message of messages) {
    if (isLocalStaffMessage(message)) continue;
    if (last === null || message.id > last) last = message.id;
  }
  return last;
}

export function kindLabel(kind: string): string {
  switch (kind) {
    case "image":
      return "Rasm";
    case "video":
      return "Video";
    case "audio":
      return "Ovozli xabar";
    case "file":
      return "Fayl";
    case "system":
      return "Tizim xabari";
    default:
      return "Xabar";
  }
}

/** `75` → `1:15`. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
