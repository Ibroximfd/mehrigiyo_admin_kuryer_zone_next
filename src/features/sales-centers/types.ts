import { asArray, asBool, asOptionalInt, asRecord, asString, isRecord } from "@/lib/parse";

/**
 * Markazlar (136-javob «Markazlar, bitta logistika», 2026-11-26): bir nechta
 * call-markaz (Qo'qon 1, 2, 3) sotgan zakazlarni bitta logistika filiali —
 * uning bosh kuryeri va kuryerlari — yetkazadi. «Markaz» filtri —
 * `?sales_filial=3`; berilmasa umumiy. Har zakaz aniq bitta markazga tushadi.
 *
 * Ro'yxatning birinchisi — logistika filialining o'zi (`is_hub`): uning
 * ustuniga o'zi sotgani, eski va transfer zakazlar ham kiradi. Bitta element
 * yoki eski server (marshrutsiz 404) — filtr ko'rsatilmaydi va parametr
 * yuborilmaydi. Sof modul.
 */
export type SalesCenter = {
  id: number;
  name: string;
  code: string;
  isHub: boolean;
  /**
   * Filial xususiyatlari (hujjat 187 §2). Eski server bermasa yoki notanish
   * qiymat — `null` (sayt taxmin qilmaydi: bo'lim chizilmaydi, tugma ko'rinmaydi).
   *   `ordersSource` — zakazlar asosan qayerdan: CRM yoki fayldan yuklash (faqat ko'rsatish);
   *   `settlement`   — pul zanjiri: `hub` (logist Kassasi, hamma hub filial birga) yoki `own` (alohida);
   *   `autoConfirm`  — logistsiz: kuryer bosgan zahoti zakaz yopiladi (atkaz sababini bosh kuryer tuzatadi);
   *   `since`        — `own` zanjiri boshlangan kun (`YYYY-MM-DD`); `null` — hali boshlanmagan.
   */
  ordersSource: OrdersSource | null;
  settlement: Settlement | null;
  autoConfirm: boolean;
  since: string | null;
};

export type OrdersSource = "crm" | "upload";
export type Settlement = "hub" | "own";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function asOrdersSource(value: unknown): OrdersSource | null {
  return value === "crm" || value === "upload" ? value : null;
}

function asSettlement(value: unknown): Settlement | null {
  return value === "hub" || value === "own" ? value : null;
}

/**
 * Bitta filial obyekti — `sales-centers/` elementi va «Filiallar hisoboti»dagi
 * `filial` (187 §2, bir xil shakl). `id` yo'q yoki noto'g'ri — `null`.
 */
export function mapSalesCenter(raw: unknown): SalesCenter | null {
  const row = asRecord(raw);
  const id = asOptionalInt(row.id);
  if (id === null || id <= 0) return null;
  const since = asString(row.since);
  return {
    id,
    name: asString(row.name) || `#${id}`,
    code: asString(row.code),
    isHub: asBool(row.is_hub),
    ordersSource: asOrdersSource(row.orders_source),
    settlement: asSettlement(row.settlement),
    autoConfirm: row.auto_confirm === true,
    since: ISO_DAY.test(since) ? since : null,
  };
}

export function mapSalesCenters(raw: unknown): SalesCenter[] {
  const rows = Array.isArray(raw) ? raw : asArray(asRecord(raw).results);
  const seen = new Set<number>();
  return rows.flatMap((item) => {
    const center = mapSalesCenter(item);
    if (!center || seen.has(center.id)) return [];
    seen.add(center.id);
    return [center];
  });
}

/**
 * Logistsiz tasdiq (187 §7) — zakaz markazi `auto_confirm` filialmi. Markaz
 * noma'lum (`null`) yoki ro'yxat kelmagan — `false`: atkaz sababini tuzatish
 * tugmasi chiqmaydi (server ham boshqasiga `403 not_auto_confirm` beradi).
 */
export function isAutoConfirmCenter(centerId: number | null | undefined, centers: readonly SalesCenter[] | null): boolean {
  if (centerId === null || centerId === undefined || !centers) return false;
  return centers.some((center) => center.id === centerId && center.autoConfirm);
}

/** Tanlov faqat ikki va undan ko'p markazda ma'noli (136 §2). */
export function hasCenterChoice(centers: readonly SalesCenter[] | null): boolean {
  return (centers?.length ?? 0) > 1;
}

/**
 * URLdagi markaz → `sales_filial`.
 * - `centers === null` — ro'yxat hali kelmagan: tanlov o'zgarishsiz (kalit keyin o'zgarmaydi);
 * - markaz tanlovi yo'q (eski server, bitta markaz) yoki ro'yxatda yo'q id — `null`.
 */
export function salesFilialParam(selected: number | null, centers: readonly SalesCenter[] | null): string | null {
  if (selected === null || !Number.isInteger(selected) || selected <= 0) return null;
  if (centers === null) return String(selected);
  if (!hasCenterChoice(centers)) return null;
  return centers.some((center) => center.id === selected) ? String(selected) : null;
}

/**
 * `not_by_sales_filial` (136 §4) — markaz filtrida bo'linmaydigan qismlar.
 * Faqat filtr berilganda keladi: `true` (butun javob umumiy) yoki kalitlar
 * ro'yxati. Kalit yo'q — `null`.
 */
export type NotSplit = { all: boolean; keys: string[] } | null;

export function mapNotSplit(value: unknown): NotSplit {
  if (value === true) return { all: true, keys: [] };
  if (Array.isArray(value)) {
    const keys = value.flatMap((item) => (typeof item === "string" && item.trim() ? [item.trim()] : []));
    return keys.length ? { all: false, keys } : null;
  }
  // Ehtiyot: `{"keys": [...]}` yoki `{"<kalit>": true}` shakli ham o'qiladi.
  if (isRecord(value)) {
    if (Array.isArray(value.keys)) return mapNotSplit(value.keys);
    const keys = Object.entries(value).flatMap(([key, flag]) => (flag === true ? [key] : []));
    return keys.length ? { all: false, keys } : null;
  }
  return null;
}
