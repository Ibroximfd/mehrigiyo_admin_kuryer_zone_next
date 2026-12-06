import { describe, expect, it } from "vitest";

import { mapLogistOrder } from "@/features/orders/types";
import { mapSalesCenters } from "@/features/sales-centers/types";
import { ApiError } from "@/lib/api-client";

import { canChiefCancel, chiefCancelErrors, chiefCancelFailure } from "./chief-cancel";

const apiError = (status: number, data: unknown, code?: string) => new ApiError("Server matni", status, data, code);

const centers = mapSalesCenters([
  { id: 3, name: "Toshkent 1", auto_confirm: true },
  { id: 1, name: "Qo'qon 1", auto_confirm: false },
]);

function open(extra: Record<string, unknown> = {}) {
  return mapLogistOrder({
    id: "a",
    status: "shipping",
    source: "operator",
    sales_filial: { id: 3, name: "Toshkent 1" },
    ...extra,
  });
}

describe("bosh kuryer zakazni bekor qiladi (199 K1)", () => {
  it("logistsiz filial yoki fayldan kelgan ochiq zakazda", () => {
    expect(canChiefCancel(open(), centers)).toBe(true);
    expect(canChiefCancel(open({ sales_filial: { id: 1, name: "Qo'qon 1" } }), centers)).toBe(false);
    expect(canChiefCancel(open({ sales_filial: { id: 1, name: "Qo'qon 1" }, source: "filial_import" }), centers)).toBe(true);
    // Markazlar hali kelmagan — faqat fayldan kelgani.
    expect(canChiefCancel(open(), null)).toBe(false);
    expect(canChiefCancel(open({ source: "filial_import" }), null)).toBe(true);
  });

  it("yopilgan yoki kuryer «Yetkazdim» bosgan zakazda yo'q", () => {
    expect(canChiefCancel(open({ status: "cancelled" }), centers)).toBe(false);
    expect(canChiefCancel(open({ status: "delivered" }), centers)).toBe(false);
    expect(canChiefCancel(open({ delivery_stage: "delivered" }), centers)).toBe(false);
  });

  it("forma: sabab majburiy, «Boshqa sabab» da izoh, izoh chegarasi", () => {
    expect(chiefCancelErrors({ reason: "", note: "" }).cancel_reason).toBeTruthy();
    expect(chiefCancelErrors({ reason: "not_taken", note: "" })).toEqual({});
    expect(chiefCancelErrors({ reason: "other", note: "  " }).cancel_note).toBeTruthy();
    expect(chiefCancelErrors({ reason: "other", note: "mijoz ketib qoldi" })).toEqual({});
    expect(chiefCancelErrors({ reason: "changed_mind", note: "x".repeat(201) }).cancel_note).toBeTruthy();
  });

  it("server xatolari: yopilgan, logisti bor filial, maydon", () => {
    const closed = chiefCancelFailure(apiError(409, { code: "order_closed" }, "order_closed"));
    expect(closed.kind).toBe("locked");
    expect(closed.message).toContain("Yetkazdim");
    const notAuto = chiefCancelFailure(apiError(403, { code: "forbidden", fields: { reason: ["not_auto_confirm"] } }, "forbidden"));
    expect(notAuto.kind).toBe("not_auto_confirm");
    expect(notAuto.message).toContain("logist");
    expect(
      chiefCancelFailure(apiError(400, { code: "validation_error", fields: { cancel_note: ["Izoh kerak"] } }, "validation_error")).fields,
    ).toEqual({ cancel_note: "Izoh kerak" });
  });
});
