import { ApiError, errorCode, errorMessage } from "@/lib/api-client";
import { isEndpointMissing } from "@/lib/api-availability";

/**
 * Tanlangan zakazlarni bitta kuryerga berish / almashtirish / kuryerdan olish
 * (egasi, 2026-11-30). Asosiy yo'l — `bulk-reassign/` (147-javob B1): id
 * ro'yxati bo'laklarda, har zakaz serverda alohida tranzaksiyada, push
 * yig'ilgan, lentada `courier_reassigned`. Server uni bilmasa (prod hali
 * eski) — har zakaz o'z `orders/{id}/assign/` so'rovi bilan, qo'lda
 * «Almashtirish» bosgandagidek. Birining xatosi qolganlarini to'xtatmaydi.
 */

export type ReassignFailure = { id: string; code: string | null; message: string };

export type ReassignResult = {
  succeeded: string[];
  failed: ReassignFailure[];
  /** Server ogohlantirishlari (`zone_mismatch`, `courier_off_shift`) — takrorsiz. */
  warnings: string[];
};

// ── Ommaviy so'rov (147-javob B1) ─────────────────────────────────────────

/** Server bir so'rovda ko'pi bilan shuncha zakaz qabul qiladi (147-javob §4.3). */
export const BULK_REASSIGN_LIMIT = 200;

/** Lenta va push matni uchun: `bulk` — belgilanganlar, `zone_pull` — tuman zonasi o'zgargani uchun. */
export type BulkReassignReason = "bulk" | "zone_pull";

export type BulkReassignRequest = {
  orderIds: string[];
  /** `null` — kuryerdan olish («Kelganlar» ga). */
  courierId: number | null;
  reason: BulkReassignReason;
  /** Takror bosishdan himoya: server 24 soat birinchi javobni qaytaradi. */
  clientActionId: string;
};

export type BulkReassignResponse = {
  assigned: string[];
  failed: Array<{ id: string; code: string }>;
  warnings: string[];
};

/**
 * Kuryer butun so'rov uchun bir marta tekshiriladi — bu xato keyingi
 * bo'laklarga ham tegadi, ular yuborilmaydi.
 */
const COURIER_ERRORS = new Set(["courier_not_yours", "courier_not_found", "courier_inactive"]);

/**
 * Eski server (prod) `bulk-reassign/` ni bilmaydi: kodsiz `404` yoki —
 * `orders/{id}/` marshruti ushlab qolsa — `405`. Shunda eski tsikl.
 */
export function isBulkReassignMissing(error: unknown): boolean {
  return isEndpointMissing(error) || (error instanceof ApiError && error.status === 405);
}

/**
 * `null` — endpoint yo'q (birinchi bo'lakdayoq aniqlanadi, hech narsa
 * o'zgarmagan): chaqiruvchi `reassignOrders` ga o'tadi. Butun so'rov xatosi
 * (`403 courier_not_yours`, `404 courier_not_found`, `400 courier_inactive`,
 * `409 duplicate_action`, tarmoq) — shu bo'lakdagi har zakaz `failed` ga.
 */
export async function bulkReassignOrders(
  ids: readonly string[],
  courierId: number | null,
  reason: BulkReassignReason,
  deps: { send: (request: BulkReassignRequest) => Promise<BulkReassignResponse>; newActionId: () => string },
  onProgress?: (done: number) => void,
): Promise<ReassignResult | null> {
  const succeeded: string[] = [];
  const failed: ReassignFailure[] = [];
  const warnings = new Set<string>();
  let courierError: { code: string; message: string } | null = null;

  for (let start = 0; start < ids.length; start += BULK_REASSIGN_LIMIT) {
    const chunk = ids.slice(start, start + BULK_REASSIGN_LIMIT);
    if (courierError) {
      const { code, message } = courierError;
      failed.push(...chunk.map((id) => ({ id, code, message })));
      continue;
    }
    try {
      const result = await deps.send({ orderIds: chunk, courierId, reason, clientActionId: deps.newActionId() });
      succeeded.push(...result.assigned);
      failed.push(...result.failed.map((row) => ({ id: row.id, code: row.code || null, message: "Kuryerga berib bo'lmadi" })));
      for (const warning of result.warnings) warnings.add(warning);
    } catch (error) {
      if (start === 0 && isBulkReassignMissing(error)) return null;
      const code = errorCode(error);
      const message = errorMessage(error, "Kuryerga berishda xatolik");
      failed.push(...chunk.map((id) => ({ id, code, message })));
      if (code && COURIER_ERRORS.has(code)) courierError = { code, message };
    }
    onProgress?.(start + chunk.length);
  }
  return inInputOrder(ids, { succeeded, failed, warnings: [...warnings] });
}

// ── Eski yo'l: har zakazga `assign/` ──────────────────────────────────────

/** Bir vaqtda ko'pi bilan shuncha `assign/` so'rovi. */
export const REASSIGN_CONCURRENCY = 4;

type Assign = (orderId: string, courierId: number | null) => Promise<{ warnings: string[] }>;

export async function reassignOrders(
  ids: readonly string[],
  courierId: number | null,
  assign: Assign,
  onProgress?: (done: number) => void,
): Promise<ReassignResult> {
  const succeeded: string[] = [];
  const failed: ReassignFailure[] = [];
  const warnings = new Set<string>();
  let next = 0;
  let done = 0;

  const worker = async () => {
    while (next < ids.length) {
      const id = ids[next]!;
      next += 1;
      try {
        const result = await assign(id, courierId);
        succeeded.push(id);
        for (const warning of result.warnings) warnings.add(warning);
      } catch (error) {
        failed.push({ id, code: errorCode(error), message: errorMessage(error, "Kuryerga berishda xatolik") });
      }
      done += 1;
      onProgress?.(done);
    }
  };

  await Promise.all(Array.from({ length: Math.min(REASSIGN_CONCURRENCY, ids.length) }, worker));
  return inInputOrder(ids, { succeeded, failed, warnings: [...warnings] });
}

/** Tartib — so'ralgan tartibda (parallel tugash yoki server tartibi emas). */
function inInputOrder(ids: readonly string[], result: ReassignResult): ReassignResult {
  const order = new Map(ids.map((id, index) => [id, index]));
  const byInput = (a: string, b: string) => (order.get(a) ?? 0) - (order.get(b) ?? 0);
  return {
    succeeded: [...result.succeeded].sort(byInput),
    failed: [...result.failed].sort((a, b) => byInput(a.id, b.id)),
    warnings: result.warnings,
  };
}

// ── Sabablar ──────────────────────────────────────────────────────────────

const REASONS: Record<string, string> = {
  courier_not_yours: "Kuryer jamoangizda emas",
  courier_not_found: "Kuryer topilmadi",
  courier_inactive: "Kuryer nofaol",
  order_not_found: "Zakaz endi sizda emas",
  order_closed: "Zakaz yopilgan — endi yo'lda emas",
  in_review: "Kuryer yakunlagan («qaytaraman» yoki «yetkazdim»)",
  duplicate_action: "Shu amal hali bajarilmoqda — birozdan keyin ro'yxatni yangilang",
};

/** Berilmaganlar — sabab bo'yicha bitta qator (ko'pi oldin). */
export function groupFailures(failed: readonly ReassignFailure[]): Array<{ label: string; count: number }> {
  const groups = new Map<string, number>();
  for (const row of failed) {
    const label = (row.code && REASONS[row.code]) || row.message;
    groups.set(label, (groups.get(label) ?? 0) + 1);
  }
  return [...groups.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}
