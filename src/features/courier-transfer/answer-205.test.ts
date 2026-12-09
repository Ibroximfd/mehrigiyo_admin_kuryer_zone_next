import { describe, expect, it } from "vitest";

import { collapseTransferHistory, mapTransferHistory } from "@/features/chief/transfer-history";
import { mapChiefOrderDetail } from "@/features/chief/types";
import { mapCourierTransfer, transferMinutesLeft } from "@/features/orders/courier-transfer";
import { mapOrderReview, mapReviewRequester, reviewRequesterText } from "@/features/orders/review";
import { localDeadline, serverClock } from "@/features/orders/server-clock";
import { mapLogistOrder } from "@/features/orders/types";
import { translateText } from "@/lib/i18n/translate";

import { readTransferEvent } from "./live";
import { mapCourierTransferPage } from "./types";

/**
 * Javob 205 (bosh kuryer): tarix qatori shakli (E2), tasdiq/qayta biriktirish
 * juftligi id bo'yicha (E3), server soati (E5), filtrsiz son (E6) va «kim
 * so'radi» (C2). Ismlar — faqat «TEST …».
 */

/** Mijoz kompyuteri: «olingan payt». */
const RECEIVED = Date.parse("2026-12-06T10:00:00Z");

const TRANSFER = {
  id: 20601,
  order_id: "20601aaa-0000-4000-8000-000000000001",
  order_number: "TEST206A",
  status: "pending",
  close_reason: "",
  from_courier: { id: 501, full_name: "TEST kuryer A" },
  to_courier: { id: 502, full_name: "TEST kuryer B" },
  chief: { id: 7, full_name: "TEST bosh kuryer" },
  reason: "TEST sabab",
  requested_at: "2026-12-06T09:00:00Z",
  expires_at: "2026-12-06T10:30:00Z",
  seconds_left: 1800,
  decided_at: null,
  decided_by: null,
  decision_note: "",
};

/** 205 E2: bosh kuryer tarixi qatori — ismlar MATN, yonida logist lentasidagi tekis `payload`. */
function historyRow(action: string, transferId: number | null, extra: Record<string, unknown> = {}, at = "2026-12-06T10:12:00Z") {
  return {
    action,
    at,
    actor: "TEST logist",
    from_courier: "TEST kuryer A",
    to_courier: "TEST kuryer B",
    reason: "",
    note: "",
    close_reason: "",
    courier: null,
    payload: {
      from_courier_id: 501,
      from_courier_name: "TEST kuryer A",
      to_courier_id: 502,
      to_courier_name: "TEST kuryer B",
      reason: "",
      note: "",
      close_reason: "",
      courier_transfer_id: transferId,
      status: action.replace("courier_transfer_", ""),
      order_number: "TEST206A",
    },
    ...extra,
  };
}

/** 205 E3: tasdiqdagi qayta biriktirish — qatorda ham, `payload` da ham `courier_transfer_id`. */
function reassignedRow(transferId: number | null, at = "2026-12-06T10:12:00Z", payload: Record<string, unknown> = {}) {
  return {
    action: "courier_reassigned",
    at,
    actor: "TEST logist",
    text: "TEST kuryer A dan TEST kuryer B ga o'tkazildi",
    courier_transfer_id: transferId,
    payload: {
      reason: "courier_transfer",
      from_courier_id: 501,
      from_courier_name: "TEST kuryer A",
      to_courier_id: 502,
      to_courier_name: "TEST kuryer B",
      by: "TEST logist",
      by_id: 9,
      courier_transfer_id: transferId,
      ...payload,
    },
  };
}

const assignedRow = { action: "courier_assigned", at: "2026-12-06T10:12:00Z", actor: "TEST logist", courier: "TEST kuryer B" };

describe("205 E2: tarix qatori shakli", () => {
  it("so'rov: ismlar va sabab `payload` dan, muallif matn", () => {
    const row = historyRow("courier_transfer_requested", 20601, {
      actor: "TEST kuryer A",
      reason: "TEST sabab",
      payload: { ...historyRow("x", 20601).payload, reason: "TEST sabab" },
    });
    expect(mapTransferHistory(row)).toEqual({
      kind: "requested",
      fromCourier: "TEST kuryer A",
      toCourier: "TEST kuryer B",
      reason: "TEST sabab",
      note: null,
      closeReason: null,
      actor: "TEST kuryer A",
      transferId: 20601,
      direct: false,
    });
  });

  it("`payload` ustun: qatordagi matn boshqacha bo'lsa ham", () => {
    const row = historyRow("courier_transfer_approved", 20601, { from_courier: "TEST eski ism", note: "TEST qator izohi" });
    row.payload.note = "TEST logist izohi";
    expect(mapTransferHistory(row)).toMatchObject({ fromCourier: "TEST kuryer A", note: "TEST logist izohi" });
  });

  it("`payload` da bo'sh — qatordagisi; obyekt shakli ham o'qiladi", () => {
    const row = {
      action: "order.courier_transfer_rejected",
      at: "2026-12-06T10:12:00Z",
      actor: { full_name: "TEST logist" },
      note: "TEST izoh",
      from_courier: { id: 501, full_name: "TEST kuryer A" },
      to_courier: "TEST kuryer B",
      payload: { note: "", from_courier_name: "" },
    };
    expect(mapTransferHistory(row)).toMatchObject({
      kind: "rejected",
      fromCourier: "TEST kuryer A",
      toCourier: "TEST kuryer B",
      note: "TEST izoh",
      actor: "TEST logist",
      transferId: null,
    });
  });

  it("avtomatik yopilish: sabab `payload` dan; `payload` siz eski qator ham", () => {
    const row = historyRow("courier_transfer_auto_closed", 20601);
    row.payload.close_reason = "to_courier_off_shift";
    expect(mapTransferHistory(row)).toMatchObject({ kind: "auto_closed", closeReason: "to_courier_off_shift" });
    const legacy = { action: "courier_transfer_auto_closed", at: "2026-12-06T10:12:00Z", close_reason: "delivered" };
    expect(mapTransferHistory(legacy)).toMatchObject({ closeReason: "delivered", fromCourier: null, transferId: null });
  });

  it("qayta biriktirish: belgi `payload.reason` da (qatordagi `reason` bo'sh bo'lsa ham)", () => {
    const row = { ...reassignedRow(20601), reason: "" };
    expect(mapTransferHistory(row)).toMatchObject({ kind: "reassigned", reason: null, transferId: 20601 });
    expect(mapTransferHistory(reassignedRow(null, undefined, { reason: "bulk" }))).toBeNull();
  });

  it("zakaz tafsilotida muallif va matn", () => {
    const detail = mapChiefOrderDetail({ id: "x", history: [historyRow("courier_transfer_approved", 20601)] });
    expect(detail.history[0]).toMatchObject({ actor: "TEST logist", courier: null, transfer: { kind: "approved", transferId: 20601 } });
  });
});

describe("205 E3: tasdiq va qayta biriktirish — `courier_transfer_id` bo'yicha", () => {
  const actions = (history: unknown[]) =>
    collapseTransferHistory(mapChiefOrderDetail({ id: "x", history }).history).map((entry) => entry.action);

  it("id teng — yashiriladi: yonma-yon bo'lmasa va daqiqadan uzoq bo'lsa ham", () => {
    expect(
      actions([
        historyRow("courier_transfer_approved", 20601),
        historyRow("courier_transfer_requested", 20601),
        reassignedRow(20601, "2026-12-06T12:30:00Z"),
        assignedRow,
      ]),
    ).toEqual(["courier_transfer_approved", "courier_transfer_requested", "courier_assigned"]);
  });

  it("id boshqa — qoladi: bir vaqtda, yonma-yon va o'sha kuryerlar bo'lsa ham", () => {
    expect(actions([historyRow("courier_transfer_approved", 20601), reassignedRow(20602)])).toEqual([
      "courier_transfer_approved",
      "courier_reassigned",
    ]);
  });

  it("ikki tasdiq — har biri o'z qayta biriktirishini yashiradi", () => {
    expect(
      actions([
        reassignedRow(20602, "2026-12-06T11:00:00Z"),
        historyRow("courier_transfer_approved", 20602, {}, "2026-12-06T11:00:00Z"),
        reassignedRow(20601),
        historyRow("courier_transfer_approved", 20601),
      ]),
    ).toEqual(["courier_transfer_approved", "courier_transfer_approved"]);
  });

  it("biror tomonda id yo'q (eski qator) — zaxira: yonma-yon, o'sha kuryerlar, bir daqiqa ichida", () => {
    expect(actions([historyRow("courier_transfer_approved", null), reassignedRow(20601)])).toEqual(["courier_transfer_approved"]);
    expect(actions([historyRow("courier_transfer_approved", 20601), reassignedRow(null)])).toEqual(["courier_transfer_approved"]);
    expect(actions([historyRow("courier_transfer_approved", null), reassignedRow(null, "2026-12-06T10:14:00Z")])).toHaveLength(2);
  });

  it("boshqa sababli qayta biriktirish va `courier_assigned` tegilmaydi", () => {
    const manual = reassignedRow(null, undefined, { reason: "manual" });
    expect(actions([historyRow("courier_transfer_approved", 20601), manual, assignedRow])).toHaveLength(3);
  });
});

describe("205 E5: server soati bilan ortga sanoq", () => {
  it("ro'yxat ildizidagi `server_time`: kompyuter soati 5 daqiqa orqada", () => {
    const page = mapCourierTransferPage(
      { results: [TRANSFER], pending_count: 2, server_time: "2026-12-06T10:05:00Z" },
      RECEIVED,
    );
    const transfer = page.rows[0]!.transfer;
    // Server bo'yicha 25 daqiqa qoldi; kompyuterda hozir 10:00.
    expect(transfer.deadline?.toISOString()).toBe("2026-12-06T10:25:00.000Z");
    expect(transferMinutesLeft(transfer, new Date(RECEIVED))).toBe(25);
  });

  it("test serverdagi aniq shakl: mikrosoniyali `server_time` (…34.339749Z) — millisekundgacha o'qiladi", () => {
    const serverTime = "2026-12-07T04:41:34.339749Z";
    const received = Date.parse("2026-12-07T04:41:34.000Z");
    expect(serverClock(serverTime, received).offsetMs).toBe(339);
    const page = mapCourierTransferPage(
      { results: [{ ...TRANSFER, expires_at: "2026-12-07T05:41:34.339749Z" }], pending_count: 0, server_time: serverTime },
      received,
    );
    expect(page.pendingCount).toBe(0);
    expect(page.rows[0]?.transfer.deadline?.toISOString()).toBe("2026-12-07T05:41:34.000Z");
  });

  it("WS hodisasidagi `server_time`", () => {
    const event = readTransferEvent(
      { type: "courier_transfer_requested", courier_transfer: TRANSFER, pending_count: 1, server_time: "2026-12-06T09:58:00Z" },
      RECEIVED,
    );
    expect(event?.transfer.deadline?.toISOString()).toBe("2026-12-06T10:32:00.000Z");
  });

  it("`server_time` yo'q yoki buzuq — «olingan payt + seconds_left»; u ham yo'q — `expires_at`", () => {
    expect(mapCourierTransfer(TRANSFER, RECEIVED, "kecha")?.deadline?.toISOString()).toBe("2026-12-06T10:30:00.000Z");
    expect(mapCourierTransfer({ ...TRANSFER, seconds_left: 600 }, RECEIVED)?.deadline?.toISOString()).toBe(
      "2026-12-06T10:10:00.000Z",
    );
    const expires = new Date("2026-12-06T10:30:00Z");
    expect(localDeadline(expires, null, serverClock(null, RECEIVED))).toBe(expires);
    expect(localDeadline(null, null, serverClock("2026-12-06T10:05:00Z", RECEIVED))).toBeNull();
  });

  it("zakaz kartasidagi so'rov (`server_time` siz) — avvalgidek", () => {
    const order = mapLogistOrder({ id: TRANSFER.order_id, status: "shipping", courier_transfer: TRANSFER });
    expect(order.courierTransfer?.deadline).not.toBeNull();
  });
});

describe("205 E6: `pending_count` — filtrsiz son", () => {
  it("ro'yxat javobidan o'qiladi (filtrdagi `count` dan farq qiladi)", () => {
    const page = mapCourierTransferPage({ count: 0, results: [], pending_count: 4, server_time: "2026-12-06T10:00:00Z" });
    expect(page.pendingCount).toBe(4);
    expect(page.count).toBe(0);
    expect(mapCourierTransferPage({ results: [] }).pendingCount).toBeNull();
  });
});

describe("205 C2: `review_requested.requested_by`", () => {
  const block = (requestedBy: unknown) => ({
    status: "confirmed",
    courier_outcome: "refused",
    outcome_source: "operator",
    review_requested: { outcome: "refused", source: "operator", requested_at: "2026-12-06T10:00:00Z", requested_by: requestedBy },
  });

  it("sotuvchi va kuryer — belgi izohi", () => {
    const review = mapOrderReview(block({ id: 42, full_name: "TEST sotuvchi", type: "operator" }));
    expect(review.requestedBy).toEqual({ id: 42, fullName: "TEST sotuvchi", type: "operator" });
    expect(reviewRequesterText(review)).toBe("So'radi: Sotuvchi · TEST sotuvchi");
    const courier = mapReviewRequester({ id: null, full_name: "TEST kuryer", type: "courier" });
    expect(reviewRequesterText({ requestedBy: courier })).toBe("So'radi: Kuryer · TEST kuryer");
  });

  it("`null`, ismsiz, notanish tur yoki eski server — izoh yo'q", () => {
    expect(mapOrderReview(block(null)).requestedBy).toBeNull();
    expect(mapOrderReview(block({ id: 1, full_name: " ", type: "operator" })).requestedBy).toBeNull();
    expect(mapOrderReview(block({ id: 1, full_name: "TEST", type: "logist" })).requestedBy).toBeNull();
    expect(reviewRequesterText(mapOrderReview({ courier_outcome: "refused", outcome_source: "operator" }))).toBeNull();
  });

  it("rus tilida: rol tarjima qilinadi, ism — yo'q", () => {
    expect(translateText("So'radi: Sotuvchi · TEST sotuvchi", "ru")).toBe("Запросил: Продавец · TEST sotuvchi");
  });
});
