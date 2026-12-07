import { parseDate } from "@/lib/format";

/**
 * Server soati (hujjat 205 E5/E14): `chief/courier-transfers/` ildizida va WS
 * hodisasida (`courier_transfer_requested` / `_updated`) `server_time`
 * (ISO-8601 UTC) keladi. Ortga sanoq kompyuter soatiga ishonmaydi: javob
 * olingan lahzada farq (`server_time − hozir`) bir marta olinadi, qolgan vaqt
 * esa `expires_at − (hozir + farq)`. Sof modul (logist saytidagi bilan bir xil).
 */
export type ServerClock = {
  /** Javob olingan lahza — SHU kompyuter soatida (ms). */
  receivedAt: number;
  /** `server_time − receivedAt` (ms); server bermasa yoki buzuq — `null`. */
  offsetMs: number | null;
};

export function serverClock(serverTime: unknown, receivedAt: number = Date.now()): ServerClock {
  const server = parseDate(serverTime);
  return { receivedAt, offsetMs: server ? server.getTime() - receivedAt : null };
}

/**
 * Ortga sanoq tugaydigan payt SHU kompyuter soatida: `expires_at − farq`.
 * `server_time` yo'q (zakaz kartasi, eski server) — olingan lahza +
 * `seconds_left` (server hisobi); u ham yo'q — `expires_at` (kompyuter soati).
 */
export function localDeadline(expiresAt: Date | null, secondsLeft: number | null, clock: ServerClock): Date | null {
  if (expiresAt && clock.offsetMs !== null) return new Date(expiresAt.getTime() - clock.offsetMs);
  if (secondsLeft !== null) return new Date(clock.receivedAt + Math.max(0, secondsLeft) * 1000);
  return expiresAt;
}
