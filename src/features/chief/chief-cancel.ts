import { CANCEL_REASON_NEEDS_NOTE } from "@/features/orders/cancel-reasons";
import type { CancelReason } from "@/features/orders/cancel-reasons";
import type { LogistOrder } from "@/features/orders/types";
import { isAutoConfirmCenter } from "@/features/sales-centers/types";
import type { SalesCenter } from "@/features/sales-centers/types";
import { errorCode } from "@/lib/api-client";

import { cancelFixFailure, isNotAutoConfirmError } from "./cancel-fix";
import type { CancelFixField, CancelFixFailure } from "./cancel-fix";
import { FIX_NOTE_MAX } from "./closed-fix";
import type { FieldErrors } from "./order-action-rules";
import { isOpenOrder } from "./order-view";

/**
 * Ochiq zakazni bosh kuryerning o'zi bekor qilishi (javob 199 K1,
 * `POST chief/orders/{id}/cancel/`). Faqat fayldan kelgan yoki logistsiz
 * (`auto_confirm`) filial zakazi, «Yo'lda» va kuryer «Yetkazdim» bosmagan.
 * Boshqa zakazni logist bekor qiladi. Sof modul.
 */

/**
 * Tugma ko'rinadimi. Markaz ro'yxati hali kelmagan bo'lsa ham fayldan kelgan
 * zakazda tugma bor (server baribir tekshiradi); qolganida taxmin qilinmaydi.
 */
export function canChiefCancel(order: LogistOrder, centers: readonly SalesCenter[] | null): boolean {
  if (!isOpenOrder(order)) return false;
  return order.source === "filial_import" || isAutoConfirmCenter(order.salesFilial?.id, centers);
}

/** Forma: sabab majburiy, «Boshqa sabab» da izoh majburiy, izoh chegarasi — tuzatishlar bilan bir xil. */
export function chiefCancelErrors(input: { reason: CancelReason | ""; note: string }): FieldErrors<CancelFixField> {
  const errors: FieldErrors<CancelFixField> = {};
  const note = input.note.trim();
  if (!input.reason) errors.cancel_reason = "Sababni tanlang";
  if (input.reason === CANCEL_REASON_NEEDS_NOTE && !note) errors.cancel_note = "«Boshqa sabab» uchun izoh yozing";
  else if (note.length > FIX_NOTE_MAX) errors.cancel_note = `Izoh ${FIX_NOTE_MAX} belgidan oshmasin`;
  return errors;
}

/**
 * Server xatosi → matn (199 K1: yangi kod yo'q). `409 order_closed` — zakaz
 * yopilgan yoki kuryer «Yetkazdim» bosgan; `403 not_auto_confirm` — filialda
 * logist bor. Qolgani (`400` + `fields.allowed`, `404`, ruxsat) — atkaz sababi
 * tuzatishi bilan bir xil.
 */
export function chiefCancelFailure(error: unknown): CancelFixFailure {
  if (errorCode(error) === "order_closed") {
    return {
      kind: "locked",
      message: "Zakaz yopilgan yoki kuryer «Yetkazdim» bosgan — endi bekor qilib bo'lmaydi",
      fields: {},
    };
  }
  if (isNotAutoConfirmError(error)) {
    return { kind: "not_auto_confirm", message: "Bu filialda zakazni logist boshqaradi — bekor qilishni logist qiladi", fields: {} };
  }
  return cancelFixFailure(error, "Zakazni bekor qilishda xatolik");
}
