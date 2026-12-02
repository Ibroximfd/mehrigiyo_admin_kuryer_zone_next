import type { LogistOrder } from "@/features/orders/types";
import { errorCode, errorMessage } from "@/lib/api-client";
import { asArray, asRecord, asString, isRecord } from "@/lib/parse";

import { knownLockText, lockedReasonText } from "./closed-fix";

/**
 * Belgilangan zakazlarni «Yo'lda»ga qaytarish (javob 166 §1.2): `chief/orders/reopen/`,
 * bir so'rovda ko'pi bilan 200 id. Server har zakazni alohida tekshiradi — biri
 * o'tmasa qolgani to'xtamaydi, javobda `reopened` va sababli `skipped`.
 * Ruxsati yo'q zakaz (`can_reopen: false`) umuman yuborilmaydi.
 */

export const BULK_REOPEN_LIMIT = 200;

export type ReopenSkip = { orderId: string; code: string; message: string };
export type BulkReopenResult = { reopened: string[]; skipped: ReopenSkip[] };

export function mapBulkReopenResult(raw: unknown): BulkReopenResult {
  const json = asRecord(raw);
  return {
    reopened: asArray(json.reopened)
      .map((item) => asString(isRecord(item) ? (item.order_id ?? item.id) : item))
      .filter(Boolean),
    skipped: asArray(json.skipped)
      .filter(isRecord)
      .map((row) => ({ orderId: asString(row.order_id ?? row.id), code: asString(row.code), message: asString(row.message).trim() })),
  };
}

/**
 * Bo'laklab yuborish. Birinchi bo'lak xatosi tashqariga otiladi — serverda hech
 * narsa o'zgarmagan, oyna xatoni ko'rsatadi (sabab/izoh xatosi, endpoint yo'q,
 * tarmoq). Keyingi bo'lak xatosi — shu bo'lakdagi har zakaz `skipped` ga.
 */
export async function reopenInChunks(
  ids: readonly string[],
  send: (chunk: string[]) => Promise<BulkReopenResult>,
  onProgress?: (done: number) => void,
): Promise<BulkReopenResult> {
  const reopened: string[] = [];
  const skipped: ReopenSkip[] = [];
  for (let start = 0; start < ids.length; start += BULK_REOPEN_LIMIT) {
    const chunk = ids.slice(start, start + BULK_REOPEN_LIMIT);
    try {
      const result = await send(chunk);
      reopened.push(...result.reopened);
      skipped.push(...result.skipped);
    } catch (error) {
      if (start === 0) throw error;
      const code = errorCode(error) ?? "";
      const message = errorMessage(error, "Yo'lga qaytarib bo'lmadi");
      skipped.push(...chunk.map((orderId) => ({ orderId, code, message })));
    }
    onProgress?.(start + chunk.length);
  }
  return { reopened, skipped };
}

/** Qaytarilmagan zakaz sababi: tanilgan kod — bizning matn, aks holda server matni. */
export function skipLabel(skip: Pick<ReopenSkip, "code" | "message">): string {
  return knownLockText(skip.code) ?? (skip.message || "Yo'lga qaytarib bo'lmadi");
}

export type ReasonGroup = { label: string; count: number };

/** Yuborilmaydiganlar (ruxsati yo'q) — sabab bo'yicha, ko'pi oldin. */
export function leftOutReasons(orders: ReadonlyArray<Pick<LogistOrder, "reopenLockedReason">>): ReasonGroup[] {
  const counts = new Map<string, number>();
  for (const order of orders) {
    const label = lockedReasonText(order.reopenLockedReason) ?? "Yo'lga qaytarib bo'lmaydi";
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}
