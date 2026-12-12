import { describe, expect, it } from "vitest";

import { formatPhone } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { mapOrderUrgent } from "@/features/orders/urgent";

import {
  SEEN_LOGIST_ASSIGN_LIMIT,
  acceptLogistAssign,
  chiefOrderRefreshKeys,
  logistAssignToast,
  readChiefOrderUpdate,
  readLogistAssignNotice,
} from "./logist-assign";

/** Javob 235-F §7: logist kuryersiz zakazga kuryer biriktirdi. */
const notification = (payload: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  type: "notification",
  notification: { id: 77, kind: "courier_assigned_by_logist", title: "x", body: "y", payload, ...extra },
});

describe("chief_order_updated", () => {
  it("zakaz id va sabab o'qiladi; boshqa hodisa — null", () => {
    expect(readChiefOrderUpdate({ type: "chief_order_updated", order_id: "c1f0", reason: "logist_assign" })).toEqual({
      orderId: "c1f0",
      reason: "logist_assign",
    });
    expect(readChiefOrderUpdate({ type: "chief_order_updated", order: { id: "c2" } })).toEqual({ orderId: "c2", reason: null });
    expect(readChiefOrderUpdate({ type: "courier_transfer_updated", order_id: "c1" })).toBeNull();
    expect(readChiefOrderUpdate(null)).toBeNull();
  });

  it("logist_assign — zakaz keshlaridan tashqari to'xtash, sklad, sotuv jadvali ham", () => {
    expect(chiefOrderRefreshKeys({ orderId: "c1", reason: "logist_assign" })).toEqual([
      queryKeys.chiefMe,
      queryKeys.chiefOrderLists,
      queryKeys.chiefOrderDetail("c1"),
      queryKeys.chiefUrgent,
      queryKeys.chiefStops,
      queryKeys.chiefSklad,
      queryKeys.chiefSalesSheets,
    ]);
  });

  it("boshqa sabab — faqat zakaz keshlari; id yo'q — hamma detal", () => {
    expect(chiefOrderRefreshKeys({ orderId: null, reason: null })).toEqual([
      queryKeys.chiefMe,
      queryKeys.chiefOrderLists,
      queryKeys.chiefOrderDetails,
      queryKeys.chiefUrgent,
    ]);
  });
});

describe("courier_assigned_by_logist bildirishnomasi", () => {
  const payload = {
    order_id: "c1f0",
    order_number: "100234",
    to_courier: { id: 9, full_name: "Aziz Karimov" },
    by: { id: 3, full_name: "Nilufar" },
    reason: "Mijoz shoshilyapti",
    chief: { id: 5, full_name: "Zoirjon" },
    action_required: false,
  };

  it("o'qiladi va xabar matni: zakaz → kuryer · logist · sabab", () => {
    const notice = readLogistAssignNotice(notification(payload));
    expect(notice).toEqual({
      key: "n:77",
      orderId: "c1f0",
      orderNumber: "100234",
      toCourier: "Aziz Karimov",
      by: "Nilufar",
      reason: "Mijoz shoshilyapti",
    });
    expect(logistAssignToast(notice!)).toEqual({
      title: "Logist zakazga kuryer biriktirdi",
      description: "#100234 → Aziz Karimov · Logist: Nilufar · Sabab: Mijoz shoshilyapti",
    });
  });

  it("ismlar matn bo'lib kelsa ham, sabab va logist bo'lmasa ham", () => {
    const notice = readLogistAssignNotice(notification({ order_id: "c1", order_number: "5", to_courier: "Aziz" }))!;
    expect(logistAssignToast(notice).description).toBe("#5 → Aziz");
  });

  it("yuk hodisaning o'zida (`notification` kalitisiz) ham o'qiladi", () => {
    expect(readLogistAssignNotice({ type: "notification", id: 8, kind: "courier_assigned_by_logist", payload })?.key).toBe("n:8");
  });

  it("boshqa bildirishnoma turi — null", () => {
    expect(readLogistAssignNotice(notification(payload, { kind: "courier_transfer_requested" }))).toBeNull();
    expect(readLogistAssignNotice({ type: "chief_order_updated", order_id: "c1" })).toBeNull();
  });

  it("ikki guruhdan kelgan takror tashlanadi, xotira cheklangan", () => {
    const notice = readLogistAssignNotice(notification(payload))!;
    const first = acceptLogistAssign([], notice);
    expect(first.fresh).toBe(true);
    expect(acceptLogistAssign(first.seen, notice).fresh).toBe(false);
    const many = Array.from({ length: SEEN_LOGIST_ASSIGN_LIMIT }, (_, index) => `n:${index}`);
    expect(acceptLogistAssign(many, notice).seen).toHaveLength(SEEN_LOGIST_ASSIGN_LIMIT);
  });
});

describe("235-F §11: plyussiz chet el raqami +998 ga aylanmaydi", () => {
  it("O'zbek guruhlanadi, chet el — `+` + raqamlar", () => {
    expect(formatPhone("998901234567")).toBe("+998 90 123 45 67");
    expect(formatPhone("77011234567")).toBe("+77011234567");
    expect(formatPhone("+77011234567")).toBe("+77011234567");
  });
});

describe("235-F §5: `urgent` blokidagi yangi kalitlar", () => {
  it("needs_response, response, accepted_at o'qishni buzmaydi", () => {
    const urgent = mapOrderUrgent({
      is_active: true,
      set_at: "2026-12-12T09:00:00Z",
      set_by: { id: 3, full_name: "Nilufar" },
      reason: "Tez",
      acked_at: null,
      direct: false,
      needs_response: true,
      response: { decision: "accept", note: "", at: "2026-12-12T09:05:00Z" },
      accepted_at: "2026-12-12T09:05:00Z",
    });
    expect(urgent?.isActive).toBe(true);
    expect(urgent?.reason).toBe("Tez");
    expect(urgent?.setBy?.fullName).toBe("Nilufar");
  });
});
