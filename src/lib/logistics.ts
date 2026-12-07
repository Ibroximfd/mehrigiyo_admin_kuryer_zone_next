import { asArray, asOptionalInt, asOptionalString, asString, isRecord } from "@/lib/parse";

/**
 * Ko'p logistika (hujjat 206, egasi 2026-12-06): logistika — `delivery_filial`
 * bo'sh filial (o'z logistlari bor: Qo'qon 1, Toshkent 1, Alato). Bosh kuryer
 * har logistika bilan ALOHIDA pul zanjiri yuritadi. Filiallar hisoboti, fayldan
 * yuklash va sotuv jadvali shu umumiy shakllardan o'qiydi. Sof modul.
 */
export type LogisticsRef = { id: number; name: string };

/** `{id, name}`; id yo'q yoki noto'g'ri — `null` (bunday logistikani tanlab bo'lmaydi). */
export function mapLogisticsRef(raw: unknown): LogisticsRef | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id);
  if (id === null || id <= 0) return null;
  return { id, name: asString(raw.name).trim() || `#${id}` };
}

/** Ro'yxat — server tartibida, takror id tashlanadi. */
export function mapLogisticsList(raw: unknown): LogisticsRef[] {
  const seen = new Set<number>();
  return asArray(raw).flatMap((item) => {
    const ref = mapLogisticsRef(item);
    if (!ref || seen.has(ref.id)) return [];
    seen.add(ref.id);
    return [ref];
  });
}

/** Bir nechta manbadagi logistikalar — birinchi uchragan tartibda, takrorsiz. */
export function mergeLogistics(...lists: readonly (readonly LogisticsRef[])[]): LogisticsRef[] {
  const seen = new Set<number>();
  const merged: LogisticsRef[] = [];
  for (const list of lists) {
    for (const ref of list) {
      if (seen.has(ref.id)) continue;
      seen.add(ref.id);
      merged.push(ref);
    }
  }
  return merged;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** `YYYY-MM-DD` yoki `null` — server bermagan kun taxmin qilinmaydi. */
export function isoDayOrNull(value: unknown): string | null {
  const text = asString(value).trim();
  return ISO_DAY.test(text) ? text : null;
}

/**
 * Egasi qo'ygan zanjir boshi (206 §1, `chain_start`): shu kundan oldingi qarz
 * hisobga olinmaydi. `since` siz obyekt — `null`.
 */
export type ChainStart = { since: string; note: string | null };

export function mapChainStart(raw: unknown): ChainStart | null {
  if (!isRecord(raw)) return null;
  const since = isoDayOrNull(raw.since);
  return since ? { since, note: asOptionalString(raw.note) } : null;
}
