import { errorCode, errorMessage } from "@/lib/api-client";

/**
 * Tanlangan zakazlarni bitta kuryerga berish / almashtirish / kuryerdan olish
 * (egasi, 2026-11-30). Serverda id ro'yxati bo'yicha ommaviy almashtirish yo'q
 * (`bulk-assign/` faqat filtr va faqat kuryersizlar) — har zakaz o'z
 * `orders/{id}/assign/` so'rovi bilan, qo'lda «Almashtirish» bosgandagidek.
 * Bir vaqtda ko'pi bilan `CONCURRENCY` ta so'rov; birining xatosi
 * qolganlarini to'xtatmaydi.
 */
export const REASSIGN_CONCURRENCY = 4;

export type ReassignFailure = { id: string; code: string | null; message: string };

export type ReassignResult = {
  succeeded: string[];
  failed: ReassignFailure[];
  /** Server ogohlantirishlari (`zone_mismatch`, `courier_off_shift`) — takrorsiz. */
  warnings: string[];
};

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
  // Tartib — so'ralgan tartibda (parallel tugash tartibi emas).
  const order = new Map(ids.map((id, index) => [id, index]));
  const byInput = (a: string, b: string) => (order.get(a) ?? 0) - (order.get(b) ?? 0);
  return {
    succeeded: succeeded.sort(byInput),
    failed: failed.sort((a, b) => byInput(a.id, b.id)),
    warnings: [...warnings],
  };
}

const REASONS: Record<string, string> = {
  courier_not_yours: "Kuryer jamoangizda emas",
  courier_not_found: "Kuryer topilmadi",
  courier_inactive: "Kuryer nofaol",
  order_not_found: "Zakaz endi sizda emas yoki yopilgan",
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
