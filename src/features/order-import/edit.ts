import type { FieldErrors } from "@/features/chief/order-action-rules";

import type { ImportRow, ItemUnit, PaymentMethod } from "./types";

/**
 * Qatorni tuzatish (javob 189 §1.5): forma qoralamasi va `PATCH` tanasi —
 * FAQAT o'zgargan maydonlar (server boshqa kalitni `400` qiladi). `items` —
 * butun ro'yxat almashadi. Yakuniy tekshiruv serverniki (telefon, tuman,
 * viloyat); bu yerda faqat yuborib bo'lmaydigan qiymat to'xtatiladi. Sof modul.
 */

export const ROW_FIELDS = [
  "client_name",
  "phone",
  "contact_phone",
  "region",
  "district",
  "address_text",
  "items",
  "payable_amount",
  "payment_method",
  "note",
  "delivery_date",
] as const;
export type RowField = (typeof ROW_FIELDS)[number];

export const QTY_MAX = 999;
export const ROW_NOTE_MAX = 500;

export type DraftItem = {
  productId: number | null;
  /** Ko'rsatish uchun: katalog nomi yoki xom nom. */
  productName: string;
  rawName: string;
  quantity: number;
  unit: ItemUnit;
  isGift: boolean;
};

export type RowDraft = {
  clientName: string;
  phone: string;
  contactPhone: string;
  region: string | null;
  district: string | null;
  addressText: string;
  items: DraftItem[];
  /** `null` — fayl summasiga qaytish (189 §1.5). */
  payableAmount: number | null;
  paymentMethod: PaymentMethod | null;
  note: string;
  deliveryDate: string | null;
};

export function draftOf(row: ImportRow): RowDraft {
  return {
    clientName: row.clientName,
    phone: row.phone ?? "",
    contactPhone: row.contactPhone ?? "",
    region: row.region,
    district: row.district,
    addressText: row.addressText,
    items: row.items.map((item) => ({
      productId: item.productId,
      productName: item.productName || item.rawName,
      rawName: item.rawName,
      quantity: item.quantity ?? 1,
      unit: item.unit ?? "box",
      isGift: item.isGift,
    })),
    payableAmount: row.payableAmount,
    paymentMethod: row.paymentMethod,
    note: row.note,
    deliveryDate: row.deliveryDate,
  };
}

function digits(value: string): string {
  return value.replace(/\D/g, "");
}

function itemsChanged(row: ImportRow, draft: RowDraft): boolean {
  if (row.items.length !== draft.items.length) return true;
  return draft.items.some((item, index) => {
    const before = row.items[index];
    if (!before) return true;
    return (
      item.productId !== before.productId ||
      item.quantity !== (before.quantity ?? 1) ||
      item.unit !== (before.unit ?? "box") ||
      item.isGift !== before.isGift
    );
  });
}

/** `PATCH` tanasi — o'zgarmagan maydon yuborilmaydi; hech narsa o'zgarmasa bo'sh obyekt. */
export function rowPatch(row: ImportRow, draft: RowDraft): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (draft.clientName.trim() !== row.clientName) body.client_name = draft.clientName.trim();
  if (digits(draft.phone) !== digits(row.phone ?? "")) body.phone = digits(draft.phone);
  if (digits(draft.contactPhone) !== digits(row.contactPhone ?? "")) {
    body.contact_phone = digits(draft.contactPhone) || null;
  }
  if (draft.region !== row.region) body.region = draft.region;
  if (draft.district !== row.district) body.district = draft.district;
  if (draft.addressText.trim() !== row.addressText) body.address_text = draft.addressText.trim();
  if (itemsChanged(row, draft)) {
    body.items = draft.items.map((item) => ({
      product_id: item.productId,
      quantity: item.quantity,
      unit: item.unit,
      is_gift: item.isGift,
      ...(item.rawName ? { raw_name: item.rawName } : {}),
    }));
  }
  if (draft.payableAmount !== row.payableAmount) body.payable_amount = draft.payableAmount;
  if (draft.paymentMethod !== row.paymentMethod) body.payment_method = draft.paymentMethod;
  if (draft.note.trim() !== row.note) body.note = draft.note.trim();
  if (draft.deliveryDate !== row.deliveryDate) body.delivery_date = draft.deliveryDate;
  return body;
}

/** Yuborib bo'lmaydigan qiymatlar — forma ostida; qolgan hukm serverniki. */
export function draftErrors(draft: RowDraft, context: { minDate: string; maxDate: string }): FieldErrors<RowField> {
  const errors: FieldErrors<RowField> = {};
  const phone = digits(draft.phone);
  if (!phone) errors.phone = "Telefonni kiriting";
  else if (phone.length < 9) errors.phone = "Telefon raqami to'liq emas";
  if (draft.items.length === 0) errors.items = "Kamida bitta mahsulot bo'lsin";
  else if (draft.items.some((item) => item.productId === null)) errors.items = "Har qatorda mahsulotni katalogdan tanlang";
  else if (draft.items.some((item) => !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > QTY_MAX)) {
    errors.items = `Soni 1 dan ${QTY_MAX} gacha butun son bo'lsin`;
  }
  if (draft.payableAmount !== null && (!Number.isInteger(draft.payableAmount) || draft.payableAmount < 0)) {
    errors.payable_amount = "Summa 0 yoki undan katta butun son bo'lsin";
  }
  if (draft.note.trim().length > ROW_NOTE_MAX) errors.note = `Izoh ${ROW_NOTE_MAX} belgidan oshmasin`;
  if (draft.deliveryDate !== null && (draft.deliveryDate < context.minDate || draft.deliveryDate > context.maxDate)) {
    errors.delivery_date = "Sana bugundan 7 kun oldin va 60 kundan keyin bo'lmasin";
  }
  return errors;
}
