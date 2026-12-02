import { describe, expect, it } from "vitest";

import { mapLogistOrder } from "@/features/orders/types";
import { ApiError } from "@/lib/api-client";

import { BULK_REOPEN_LIMIT, leftOutReasons, mapBulkReopenResult, reopenInChunks, skipLabel } from "./bulk-reopen";
import type { BulkReopenResult } from "./bulk-reopen";
import {
  REOPEN_FIELDS,
  REPORT_DATE_FIELDS,
  closedFixFailure,
  lockedReasonText,
  reopenErrors,
  reportDateErrors,
  reportDayOptions,
  shownLockedReason,
} from "./closed-fix";
import { isSelectable, selectionActions } from "./selection-actions";
import { HISTORY_LABELS, historyLabel, mapChiefOrderDetail } from "./types";

const apiError = (status: number, data: unknown, code?: string) => new ApiError("Server matni", status, data, code);

describe("zakaz JSON: qaytarish va hisobot kuni kalitlari (javob 166 §3)", () => {
  it("server ruxsat bergan — tugma ochiq, kun oralig'i bor", () => {
    const order = mapLogistOrder({
      id: "a",
      status: "delivered",
      can_reopen: true,
      reopen_locked_reason: null,
      report_date: "2026-12-01",
      report_date_editable: true,
      report_date_min: "2026-11-26",
      report_date_max: "2026-12-02",
      report_date_locked_reason: null,
    });
    expect(order.canReopen).toBe(true);
    expect(order.reopenLockedReason).toBeNull();
    expect(order.reportDate).toBe("2026-12-01");
    expect(order.reportDateRange).toEqual({ min: "2026-11-26", max: "2026-12-02" });
  });

  it("qulf — sababi bilan; kun tahriri yopiq", () => {
    const order = mapLogistOrder({
      id: "a",
      status: "delivered",
      can_reopen: false,
      reopen_locked_reason: "cash_confirmed",
      report_date: "2026-12-01",
      report_date_editable: false,
      report_date_min: "2026-11-26",
      report_date_max: "2026-12-02",
      report_date_locked_reason: "cash_confirmed",
    });
    expect(order.canReopen).toBe(false);
    expect(order.reopenLockedReason).toBe("cash_confirmed");
    expect(order.reportDateRange).toBeNull();
    expect(order.reportDateLockedReason).toBe("cash_confirmed");
  });

  it("eski server — kalit yo'q: ruxsat yo'q, sabab yo'q (tugma chizilmaydi)", () => {
    const order = mapLogistOrder({ id: "a", status: "delivered" });
    expect(order.canReopen).toBe(false);
    expect(order.reopenLockedReason).toBeNull();
    expect(order.reportDate).toBeNull();
    expect(order.reportDateRange).toBeNull();
    expect(order.reportDateLockedReason).toBeNull();
    expect(shownLockedReason(order.reopenLockedReason)).toBeNull();
  });

  it("taxmin qilinmaydi: `\"true\"` satri, chegarasiz yoki teskari oraliq — tahrir yo'q", () => {
    expect(mapLogistOrder({ can_reopen: "true" }).canReopen).toBe(false);
    expect(mapLogistOrder({ report_date_editable: true, report_date_min: "2026-11-26" }).reportDateRange).toBeNull();
    expect(
      mapLogistOrder({ report_date_editable: true, report_date_min: "2026-12-02", report_date_max: "2026-11-26" }).reportDateRange,
    ).toBeNull();
  });
});

describe("qulf sabablari", () => {
  it("tanilgan kodlar o'qiladigan matn; notanish — umumiy; `order_not_closed` panelda chizilmaydi", () => {
    expect(lockedReasonText("too_old")).toBe("Hisobot kuni 7 kundan eski");
    expect(lockedReasonText("not_your_order")).toBe("Zakaz boshqa bosh kuryerniki");
    expect(lockedReasonText("weird")).toBe("Hozir o'zgartirib bo'lmaydi");
    expect(lockedReasonText(null)).toBeNull();
    expect(shownLockedReason("order_not_closed")).toBeNull();
    expect(shownLockedReason("cash_confirmed")).toBe("Bu kun uchun pul topshirilgani tasdiqlangan («Oldim»)");
  });
});

describe("forma tekshiruvi", () => {
  it("qaytarish: sabab majburiy, «Boshqa sabab» da izoh majburiy, izoh ≤ 200", () => {
    expect(reopenErrors({ reason: "", note: "" })).toEqual({ reason: "Sababni tanlang" });
    expect(reopenErrors({ reason: "other", note: "  " })).toEqual({ note: "«Boshqa sabab» uchun izoh yozing" });
    expect(reopenErrors({ reason: "mistake", note: "x".repeat(201) })).toEqual({ note: "Izoh 200 belgidan oshmasin" });
    expect(reopenErrors({ reason: "mistake", note: "" })).toEqual({});
    expect(reopenErrors({ reason: "other", note: "Mijoz qayta qo'ng'iroq qildi" })).toEqual({});
  });

  it("hisobot kuni: server oralig'ida va joriy kundan farqli", () => {
    const range = { min: "2026-11-26", max: "2026-12-02" };
    expect(reportDateErrors({ day: "2026-11-25", note: "" }, range, "2026-12-01").report_date).toBe(
      "Ruxsat etilgan kunlardan birini tanlang",
    );
    expect(reportDateErrors({ day: "2026-12-01", note: "" }, range, "2026-12-01").report_date).toBe("Boshqa kunni tanlang");
    expect(reportDateErrors({ day: "2026-11-30", note: "" }, range, "2026-12-01")).toEqual({});
  });

  it("kun tanlovi — oraliqdagi har kun, yangisi birinchi", () => {
    expect(reportDayOptions({ min: "2026-11-26", max: "2026-12-02" })).toEqual([
      "2026-12-02",
      "2026-12-01",
      "2026-11-30",
      "2026-11-29",
      "2026-11-28",
      "2026-11-27",
      "2026-11-26",
    ]);
    expect(reportDayOptions({ min: "2026-12-02", max: "2026-12-02" })).toEqual(["2026-12-02"]);
  });
});

describe("server xatolari — kod bo'yicha, HTTP raqami bo'yicha emas (166 §1.3, §6.1)", () => {
  it("`order_locked_by_transfer` 400 bilan keladi — baribir qulf, validatsiya emas", () => {
    const failure = closedFixFailure(apiError(400, { code: "order_locked_by_transfer" }, "order_locked_by_transfer"), REOPEN_FIELDS, "f");
    expect(failure).toEqual({ kind: "locked", message: "Zakaz transfer javobini kutmoqda", fields: {} });
  });

  it("409 va 403 qulf kodlari", () => {
    expect(closedFixFailure(apiError(409, {}, "cash_confirmed"), REOPEN_FIELDS, "f").message).toBe(
      "Bu kun uchun pul topshirilgani tasdiqlangan («Oldim»)",
    );
    expect(closedFixFailure(apiError(409, {}, "too_old"), REOPEN_FIELDS, "f").kind).toBe("locked");
    expect(closedFixFailure(apiError(409, {}, "order_not_closed"), REPORT_DATE_FIELDS, "f").kind).toBe("locked");
    expect(closedFixFailure(apiError(403, {}, "not_your_order"), REOPEN_FIELDS, "f").message).toBe("Zakaz boshqa bosh kuryerniki");
  });

  it("validation_error: maydonlar (DRF massivi ham), maydonsiz — server `detail`", () => {
    const withField = closedFixFailure(
      apiError(400, { code: "validation_error", fields: { report_date: ["26.11 dan oldin bo'lmaydi"] }, report_date_min: "2026-11-26" }, "validation_error"),
      REPORT_DATE_FIELDS,
      "f",
    );
    expect(withField.kind).toBe("validation");
    expect(withField.fields).toEqual({ report_date: "26.11 dan oldin bo'lmaydi" });
    const noField = closedFixFailure(apiError(400, { code: "validation_error", detail: "Sabab noto'g'ri" }, "validation_error"), REOPEN_FIELDS, "f");
    expect(noField).toEqual({ kind: "validation", message: "Server matni", fields: {} });
  });

  it("endpoint yo'q (kodsiz 404, eski serverda PATCH — 405) va tarmoq", () => {
    expect(closedFixFailure(apiError(404, {}), REOPEN_FIELDS, "f").kind).toBe("missing");
    expect(closedFixFailure(apiError(405, {}), REPORT_DATE_FIELDS, "f").kind).toBe("missing");
    expect(closedFixFailure(new ApiError("Tarmoq xatosi"), REOPEN_FIELDS, "f")).toEqual({
      kind: "other",
      message: "Tarmoq xatosi",
      fields: {},
    });
  });
});

describe("ko'p zakazni qaytarish (166 §1.2)", () => {
  it("javob: `reopened` va sababli `skipped`", () => {
    expect(
      mapBulkReopenResult({
        reopened: ["a", "b"],
        skipped: [{ order_id: "c", code: "cash_confirmed", message: "Bu kun uchun pul topshirilgani tasdiqlangan" }],
      }),
    ).toEqual({
      reopened: ["a", "b"],
      skipped: [{ orderId: "c", code: "cash_confirmed", message: "Bu kun uchun pul topshirilgani tasdiqlangan" }],
    });
    expect(mapBulkReopenResult(null)).toEqual({ reopened: [], skipped: [] });
  });

  it("200 dan ko'pi bo'laklarga bo'linadi, natija qo'shiladi", async () => {
    const ids = Array.from({ length: 450 }, (_, index) => `o${index}`);
    const chunks: number[] = [];
    const progress: number[] = [];
    const result = await reopenInChunks(
      ids,
      async (chunk): Promise<BulkReopenResult> => {
        chunks.push(chunk.length);
        const [first, ...rest] = chunk;
        return { reopened: rest, skipped: first ? [{ orderId: first, code: "too_old", message: "" }] : [] };
      },
      (done) => progress.push(done),
    );
    expect(BULK_REOPEN_LIMIT).toBe(200);
    expect(chunks).toEqual([200, 200, 50]);
    expect(progress).toEqual([200, 400, 450]);
    expect(result.reopened).toHaveLength(447);
    expect(result.skipped.map((skip) => skip.orderId)).toEqual(["o0", "o200", "o400"]);
  });

  it("birinchi bo'lak xatosi tashqariga (oynada ko'rinadi), keyingisi — o'sha bo'lak `skipped` ga", async () => {
    const invalid = apiError(400, { code: "validation_error" }, "validation_error");
    await expect(
      reopenInChunks(["a"], async () => {
        throw invalid;
      }),
    ).rejects.toBe(invalid);

    const ids = Array.from({ length: 201 }, (_, index) => `o${index}`);
    let call = 0;
    const result = await reopenInChunks(ids, async (chunk) => {
      call += 1;
      if (call === 2) throw new ApiError("Tarmoq xatosi");
      return { reopened: chunk, skipped: [] };
    });
    expect(result.reopened).toHaveLength(200);
    expect(result.skipped).toEqual([{ orderId: "o200", code: "", message: "Tarmoq xatosi" }]);
  });

  it("sabab matni: tanilgan kod — bizniki, notanish — server matni", () => {
    expect(skipLabel({ code: "order_not_found", message: "x" })).toBe("Zakaz topilmadi yoki endi sizda emas");
    expect(skipLabel({ code: "strange", message: "Server aytdi" })).toBe("Server aytdi");
    expect(skipLabel({ code: "", message: "" })).toBe("Yo'lga qaytarib bo'lmadi");
  });

  it("yuborilmaydiganlar sabab bo'yicha sanaladi, ko'pi oldin", () => {
    expect(
      leftOutReasons([
        { reopenLockedReason: "cash_confirmed" },
        { reopenLockedReason: null },
        { reopenLockedReason: "cash_confirmed" },
      ]),
    ).toEqual([
      { label: "Bu kun uchun pul topshirilgani tasdiqlangan («Oldim»)", count: 2 },
      { label: "Yo'lga qaytarib bo'lmaydi", count: 1 },
    ]);
  });
});

describe("tanlash paneli: «Yo'lga qaytarish»", () => {
  const order = (id: string, extra: Record<string, unknown> = {}) =>
    mapLogistOrder({ id, order_number: id, status: "shipping", courier_outcome: "none", ...extra });

  it("faqat `can_reopen` lilar yuboriladi; qolganlari sanaladi", () => {
    const actions = selectionActions([
      order("open", { courier: { id: 1, full_name: "K1" } }),
      order("done", { status: "delivered", can_reopen: true }),
      order("review", { courier_outcome: "delivered", can_reopen: true }),
      order("locked", { status: "delivered", can_reopen: false, reopen_locked_reason: "cash_confirmed" }),
    ]);
    expect(actions.reopenable.map((o) => o.id)).toEqual(["done", "review"]);
    expect(actions.notReopenable.map((o) => o.id)).toEqual(["open", "locked"]);
    expect(actions.assignable.map((o) => o.id)).toEqual(["open"]);
    expect(actions.skipped).toBe(1);
  });

  it("ruxsat yo'q — tugma yo'q (bo'sh ro'yxat); «hammasini tanlash» qaytariladiganni ham oladi", () => {
    expect(selectionActions([order("x", { status: "delivered" })]).reopenable).toEqual([]);
    expect(isSelectable(order("x", { status: "delivered", can_reopen: true }))).toBe(true);
    expect(isSelectable(order("y", { status: "delivered" }))).toBe(false);
    expect(isSelectable(order("z"))).toBe(true);
  });
});

describe("tarix: bosh kuryer qaytargani (166 §6.4)", () => {
  it("`order.reopened_by_chief` — matn `payload.text` dan", () => {
    const detail = mapChiefOrderDetail({
      order: { id: "a" },
      history: [
        { at: "2026-12-02T10:00:00Z", action: "order.reopened_by_chief", actor: "Zoirjon", payload: { text: "Bosh kuryer yo'lga qaytardi: Yetkazildi → Yo'lda · Xato bosilgan" } },
        { at: "2026-12-02T10:00:00Z", action: "order.status_changed", actor: "Zoirjon", payload: {} },
      ],
    });
    expect(detail.history[0]?.text).toBe("Bosh kuryer yo'lga qaytardi: Yetkazildi → Yo'lda · Xato bosilgan");
    expect(detail.history[1]?.text).toBeNull();
    expect(historyLabel("order.reopened_by_chief")).toBe(HISTORY_LABELS.reopened_by_chief);
    expect(historyLabel("order.status_changed")).toBe("Holat o'zgardi");
  });
});
