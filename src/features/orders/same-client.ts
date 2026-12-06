import { parseDate } from "@/lib/format";
import { asArray, asInt, asOptionalInt, asOptionalNumber, asString, isRecord } from "@/lib/parse";

/**
 * Bir mijozning boshqa ochiq zakazlari (hujjat 188 §1, `same_client_open`):
 * mijozga ikki filialdan (Qo'qon 1 va Toshkent 1) zakaz kelsa, bosh kuryer
 * buni darhol ko'radi va ikkalasini bitta manzil qilib bitta kuryerga beradi —
 * kuryer bir marta boradi.
 *
 * Qamrov — shu bosh kuryerning ochiq zakazlari (server hisoblaydi). Kalit
 * kelmasa yoki mos zakaz yo'q — `null`, belgi chizilmaydi. Sof modul.
 */

/**
 * Moslik turi (188 §1):
 *   `phone_address` — telefon ham, manzil ham bir xil (birlashtiriladi);
 *   `address`       — telefon boshqa, manzil ishonchli bir xil (birlashtiriladi);
 *   `phone`         — telefon bir xil, manzil boshqa yoki aniqlanmagan: birlashtirib
 *                     bo'lmaydi (`400 different_address`), avval manzil tuzatiladi;
 *   `unknown`       — server yangi qiymat yuborgan: faqat ogohlantirish, birlashtirish yo'q.
 */
export type SameClientMatch = "phone_address" | "address" | "phone" | "unknown";

export type SameClientOrder = {
  id: string;
  orderNumber: string;
  status: string;
  createdAt: Date | null;
  stopId: number | null;
  match: SameClientMatch;
  /** Zakaz markazi (136 qoidasi) — «Filiallar hisoboti» bilan bir xil. */
  salesFilial: { id: number; name: string } | null;
  /** Haqiqiy kuryer; kuryersiz yoki bosh kuryerning o'zida — `null`. */
  courier: { id: number; fullName: string } | null;
  payableAmount: number | null;
};

export type SameClientOpen = { count: number; orders: SameClientOrder[] };

function asMatch(value: unknown): SameClientMatch {
  return value === "phone_address" || value === "address" || value === "phone" ? value : "unknown";
}

function mapRef(raw: unknown, nameKey: "name" | "full_name"): { id: number; name: string } | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id);
  return id === null ? null : { id, name: asString(raw[nameKey] ?? raw.name) };
}

export function mapSameClientOpen(raw: unknown): SameClientOpen | null {
  if (!isRecord(raw)) return null;
  const orders = asArray(raw.orders)
    .filter(isRecord)
    .map((item): SameClientOrder => {
      const courier = mapRef(item.courier, "full_name");
      return {
        id: asString(item.id),
        orderNumber: asString(item.order_number),
        status: asString(item.status),
        createdAt: parseDate(item.created_at),
        stopId: asOptionalInt(item.stop_id),
        match: asMatch(item.match),
        salesFilial: mapRef(item.sales_filial, "name"),
        courier: courier ? { id: courier.id, fullName: courier.name } : null,
        payableAmount: asOptionalNumber(item.payable_amount),
      };
    })
    .filter((item) => item.id !== "");
  // Son — serverniki; kalit kelmasa ro'yxat uzunligi (bu yerda pul emas, qatorlar soni).
  const count = asInt(raw.count, orders.length);
  return count > 0 ? { count, orders } : null;
}

/** Birlashtirsa bo'ladigan moslik (telefon yoki ishonchli bir manzil). */
export function isMergeableMatch(match: SameClientMatch): boolean {
  return match === "phone_address" || match === "address";
}

/**
 * Berish oynasida shu zakaz bilan birga bitta manzilga qo'shsa bo'ladigan
 * hamkorlar: ishonchli moslik va hali hech qaysi manzilda emas. Zakazning o'zi
 * manzilda bo'lsa — hech biri (berish butun manzilni ko'chiradi, 188 §3).
 */
export function mergePartners(order: { stopId: number | null; sameClientOpen: SameClientOpen | null }): SameClientOrder[] {
  if (order.stopId !== null || !order.sameClientOpen) return [];
  return order.sameClientOpen.orders.filter((item) => item.stopId === null && isMergeableMatch(item.match));
}

/** Faqat telefon mos hamkorlar (manzil boshqa) — birlashtirish o'rniga manzilni tuzatish taklif qilinadi. */
export function phoneOnlyPartners(info: SameClientOpen | null): SameClientOrder[] {
  return info ? info.orders.filter((item) => item.match === "phone") : [];
}

/** Belgidagi markaz nomlari — takrorsiz, kelgan tartibda; markazi noma'lum zakaz qo'shilmaydi. */
export function sameClientFilials(info: SameClientOpen | null): string[] {
  if (!info) return [];
  const names: string[] = [];
  for (const item of info.orders) {
    const name = item.salesFilial?.name.trim();
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

const MATCH_LABELS: Record<SameClientMatch, string> = {
  phone_address: "Telefon va manzil bir xil",
  address: "Manzil bir xil, telefon boshqa",
  phone: "Telefon bir xil, manzil boshqa",
  unknown: "Shu mijoz",
};

export function sameClientMatchLabel(match: SameClientMatch): string {
  return MATCH_LABELS[match];
}
