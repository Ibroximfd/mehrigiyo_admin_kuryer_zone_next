import { describe, expect, it } from "vitest";

import { mapLogistOrder } from "@/features/orders/types";
import { mapSalesCenters } from "@/features/sales-centers/types";
import { ApiError } from "@/lib/api-client";

import { canEditCancelReason, cancelFixErrors, cancelFixFailure, initialCancelReason } from "./cancel-fix";

const apiError = (status: number, data: unknown, code?: string) => new ApiError("Server matni", status, data, code);

const centers = mapSalesCenters([
  { id: 3, name: "Toshkent 1", auto_confirm: true },
  { id: 1, name: "Qo'qon 1", auto_confirm: false },
]);

function cancelled(extra: Record<string, unknown> = {}) {
  return mapLogistOrder({
    id: "a",
    status: "cancelled",
    sales_filial: { id: 3, name: "Toshkent 1" },
    report_date: "2026-12-04",
    report_date_editable: true,
    report_date_min: "2026-11-29",
    report_date_max: "2026-12-05",
    cancel: { reason: "not_taken", note: null },
    ...extra,
  });
}

describe("atkaz sababini tuzatish (187 §7)", () => {
  it("faqat atkaz, `auto_confirm` markaz va qulfsiz zakazda", () => {
    expect(canEditCancelReason(cancelled(), centers)).toBe(true);
    expect(canEditCancelReason(cancelled({ sales_filial: { id: 1, name: "Qo'qon 1" } }), centers)).toBe(false);
    expect(canEditCancelReason(cancelled({ sales_filial: null }), centers)).toBe(false);
    expect(canEditCancelReason(cancelled({ report_date_editable: false, report_date_locked_reason: "cash_confirmed" }), centers)).toBe(false);
    expect(canEditCancelReason(cancelled({ status: "delivered" }), centers)).toBe(false);
    expect(canEditCancelReason(cancelled(), null)).toBe(false);
  });

  it("boshlang'ich tanlov: server ro'yxatidagi kod (`not_taken` ham, 192 §3.2) — o'zi, eski kod — bo'sh", () => {
    expect(initialCancelReason("not_taken")).toBe("not_taken");
    expect(initialCancelReason("changed_mind")).toBe("changed_mind");
    expect(initialCancelReason("no_answer")).toBe("");
  });

  it("forma: sabab majburiy, o'zgarish bo'lsin, `other` da izoh", () => {
    const current = { reason: "not_taken", note: null };
    expect(cancelFixErrors({ reason: "", note: "" }, current).cancel_reason).toBeTruthy();
    expect(cancelFixErrors({ reason: "not_taken", note: "" }, current).cancel_reason).toBeTruthy();
    expect(cancelFixErrors({ reason: "not_taken", note: "qayta qo'ng'iroq" }, current)).toEqual({});
    expect(cancelFixErrors({ reason: "other", note: " " }, current).cancel_note).toBeTruthy();
    expect(cancelFixErrors({ reason: "other", note: "x".repeat(201) }, current).cancel_note).toBeTruthy();
    expect(cancelFixErrors({ reason: "changed_mind", note: "" }, current)).toEqual({});
  });

  it("192 §3.2: `409 order_not_closed` va `fields.allowed` — tushunarli matn", () => {
    const notClosed = cancelFixFailure(apiError(409, { code: "order_not_closed" }, "order_not_closed"), "x");
    expect(notClosed.kind).toBe("locked");
    expect(notClosed.message).toContain("atkaz emas");
    const invalid = cancelFixFailure(
      apiError(400, { code: "validation_error", fields: { cancel_reason: ["Noto'g'ri"], allowed: ["not_taken", "other"] } }, "validation_error"),
      "x",
    );
    expect(invalid.kind).toBe("validation");
    expect(invalid.fields.cancel_reason).toBe("Bu sabab qabul qilinmaydi. Mumkin: Mijoz olmadi, Boshqa sabab");
  });

  it("server xatolari: logisti bor filial, ruxsat, qulf, maydon", () => {
    expect(cancelFixFailure(apiError(403, { code: "forbidden", fields: { reason: ["not_auto_confirm"] } }, "forbidden"), "x").kind).toBe(
      "not_auto_confirm",
    );
    expect(cancelFixFailure(apiError(403, { code: "permission_denied" }, "permission_denied"), "x").kind).toBe("denied");
    expect(cancelFixFailure(apiError(409, { code: "cash_confirmed" }, "cash_confirmed"), "x").kind).toBe("locked");
    expect(
      cancelFixFailure(apiError(400, { code: "validation_error", fields: { cancel_note: ["Izoh kerak"] } }, "validation_error"), "x").fields,
    ).toEqual({ cancel_note: "Izoh kerak" });
  });
});
