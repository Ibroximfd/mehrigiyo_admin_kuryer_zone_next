import { describe, expect, it } from "vitest";

import {
  collapseTransferHistory,
  transferHistoryClose,
  transferHistoryQuote,
  transferHistoryTitle,
} from "@/features/chief/transfer-history";
import { historyLabel, historyTone, mapChiefOrderDetail } from "@/features/chief/types";
import {
  closeTextOf,
  isTransferPending,
  mapCourierTransfer,
  transferCloseText,
  transferMinutesLeft,
  TRANSFER_STATUS_LABELS,
  transferStatusLabel,
  UNKNOWN_CLOSE_TEXT,
} from "@/features/orders/courier-transfer";
import { mapLogistOrder } from "@/features/orders/types";
import { translateText } from "@/lib/i18n/translate";

import {
  acceptTransferEvent,
  directTransferNotice,
  readTransferEvent,
  SEEN_TRANSFER_EVENTS_LIMIT,
  transferEventKey,
} from "./live";
import type { SeenTransferEvents } from "./live";
import {
  DEFAULT_TRANSFER_FILTERS,
  hasActiveTransferFilters,
  mapCourierTransferPage,
  transferSearchParams,
  visibleTransferRows,
} from "./types";

/** Hujjat 203 §4 namunasi. */
const TRANSFER_JSON = {
  id: 15,
  order_id: "8c3643ba-5f1e-4a8e-9d2c-0b7f1c2e3a41",
  order_number: "8C3643BA",
  status: "pending",
  close_reason: "",
  from_courier: { id: 12, full_name: "Aziz Karimov" },
  to_courier: { id: 14, full_name: "Bobur Aliyev" },
  chief: { id: 7, full_name: "Zoirjon" },
  reason: "Mashinam buzildi, Bobur shu tumanda",
  requested_at: "2026-12-06T10:00:00Z",
  expires_at: "2026-12-06T11:00:00Z",
  seconds_left: 3540,
  decided_at: null,
  decided_by: null,
  decision_note: "",
};

const closed = (status: string, extra: Record<string, unknown> = {}) => ({ ...TRANSFER_JSON, status, seconds_left: 0, ...extra });

describe("203 §4 — courier_transfer obyekti", () => {
  it("to'liq shakl o'qiladi, bo'sh `close_reason`/`decision_note` — `null`", () => {
    const transfer = mapCourierTransfer(TRANSFER_JSON);
    expect(transfer).toMatchObject({
      id: 15,
      orderId: TRANSFER_JSON.order_id,
      orderNumber: "8C3643BA",
      status: "pending",
      closeReason: null,
      fromCourier: { id: 12, fullName: "Aziz Karimov" },
      toCourier: { id: 14, fullName: "Bobur Aliyev" },
      chief: { id: 7, fullName: "Zoirjon" },
      reason: "Mashinam buzildi, Bobur shu tumanda",
      decidedBy: null,
      decisionNote: null,
    });
    expect(transfer?.expiresAt?.toISOString()).toBe("2026-12-06T11:00:00.000Z");
    expect(isTransferPending(transfer)).toBe(true);
  });

  it("obyekt yo'q yoki id siz — `null`; o'chirilgan kuryer — `null`; notanish holat — yopiq", () => {
    expect(mapCourierTransfer(null)).toBeNull();
    expect(mapCourierTransfer({ status: "pending" })).toBeNull();
    const gone = mapCourierTransfer({ ...TRANSFER_JSON, from_courier: null, to_courier: null, status: "archived" });
    expect(gone?.fromCourier).toBeNull();
    expect(gone?.status).toBe("auto_closed");
    expect(isTransferPending(gone)).toBe(false);
  });

  it("zakaz kartasida `courier_transfer` (§7.2) — ochiq so'rov yoki `null`", () => {
    expect(mapLogistOrder({ id: "a", status: "shipping", courier_transfer: TRANSFER_JSON }).courierTransfer?.id).toBe(15);
    expect(mapLogistOrder({ id: "b", status: "shipping", courier_transfer: null }).courierTransfer).toBeNull();
    expect(mapLogistOrder({ id: "c", status: "shipping" }).courierTransfer).toBeNull();
  });

  it("qaror: logist va izoh", () => {
    const rejected = mapCourierTransfer(
      closed("rejected", { decided_at: "2026-12-06T10:20:00Z", decided_by: { id: 31, full_name: "Nilufar" }, decision_note: "Bugun o'zingiz" }),
    );
    expect(rejected?.decidedBy).toEqual({ id: 31, fullName: "Nilufar" });
    expect(rejected?.decisionNote).toBe("Bugun o'zingiz");
    expect(TRANSFER_STATUS_LABELS[rejected?.status ?? "pending"]).toBe("Rad etildi");
  });
});

describe("203 §3 — yopilish sababi matni", () => {
  const names = { from: "Aziz Karimov", to: "Bobur Aliyev" };

  it("zakaz bo'yicha sabablar — ismsiz jumla", () => {
    expect(transferCloseText("delivered", names)).toEqual({ who: null, text: "Kuryer zakazni o'zi yetkazdi" });
    expect(transferCloseText("refused", names).text).toBe("Zakaz atkaz bo'ldi");
    expect(transferCloseText("order_closed", names).text).toBe("Zakaz yopildi");
    expect(transferCloseText("status_changed", names).text).toBe("Zakaz holati o'zgardi");
    expect(transferCloseText("courier_changed", names).text).toBe("Zakaz boshqa kuryerga berildi");
    expect(transferCloseText("in_stop", names).text).toBe("Zakaz birlashgan manzilga qo'shildi");
    expect(transferCloseText("online_payment", names).text).toBe("Onlayn to'lov boshlandi");
    expect(transferCloseText("order_deleted", names).text).toBe("Zakaz o'chirildi");
  });

  it("kuryer bo'yicha sabablar — ism alohida, ism yo'q bo'lsa to'liq jumla", () => {
    expect(transferCloseText("to_courier_off_shift", names)).toEqual({ who: "Bobur Aliyev", text: "smenadan chiqdi" });
    expect(transferCloseText("to_courier_inactive", names)).toEqual({ who: "Bobur Aliyev", text: "faol emas" });
    expect(transferCloseText("to_courier_other_chief", names)).toEqual({ who: "Bobur Aliyev", text: "boshqa jamoada" });
    expect(transferCloseText("from_courier_inactive", names)).toEqual({ who: "Aziz Karimov", text: "faol emas" });
    expect(transferCloseText("from_courier_other_chief", names)).toEqual({ who: "Aziz Karimov", text: "boshqa jamoaga o'tdi" });
    expect(transferCloseText("to_courier_off_shift")).toEqual({ who: null, text: "Qabul qiluvchi kuryer smenadan chiqdi" });
    expect(transferCloseText("from_courier_inactive")).toEqual({ who: null, text: "So'ragan kuryer faol emas" });
  });

  it("notanish yoki bo'sh sabab — «So'rov yopildi»", () => {
    expect(transferCloseText("brand_new_reason", names)).toEqual({ who: null, text: UNKNOWN_CLOSE_TEXT });
    expect(transferCloseText(null).text).toBe("So'rov yopildi");
  });

  it("so'rov obyektidan — ismlar so'rovning o'zidan", () => {
    const transfer = mapCourierTransfer(closed("auto_closed", { close_reason: "to_courier_off_shift" }));
    expect(transfer && closeTextOf(transfer)).toEqual({ who: "Bobur Aliyev", text: "smenadan chiqdi" });
  });
});

describe("203 §4/§11 — ortga sanoq server hisobi (`seconds_left`) bo'yicha", () => {
  // Javob 10:01 da olindi (kompyuter soati to'g'ri): 3540 soniya → 11:00.
  const receivedAt = Date.parse("2026-12-06T10:01:00Z");
  const transfer = mapCourierTransfer(TRANSFER_JSON, receivedAt)!;

  it("qolgan daqiqa yuqoriga yaxlitlanadi; muddat o'tgan — `0`", () => {
    expect(transfer.deadline?.toISOString()).toBe("2026-12-06T11:00:00.000Z");
    expect(transferMinutesLeft(transfer, new Date("2026-12-06T10:06:00Z"))).toBe(54);
    expect(transferMinutesLeft(transfer, new Date("2026-12-06T10:59:30Z"))).toBe(1);
    expect(transferMinutesLeft(transfer, new Date("2026-12-06T11:00:00Z"))).toBe(0);
    expect(transferMinutesLeft(transfer, new Date("2026-12-06T11:00:40Z"))).toBe(0);
  });

  it("kompyuter soati adashgan — sanoq baribir server hisobidan (§4: qurilma soatiga ishonilmaydi)", () => {
    // Soat 30 daqiqa orqada: javob olingan lahza mahalliy 09:31, `expires_at` (11:00) bilan
    // hisoblansa 89 daqiqa chiqardi.
    const lagging = mapCourierTransfer(TRANSFER_JSON, Date.parse("2026-12-06T09:31:00Z"))!;
    expect(transferMinutesLeft(lagging, new Date("2026-12-06T09:36:00Z"))).toBe(54);
    expect(lagging.expiresAt?.toISOString()).toBe("2026-12-06T11:00:00.000Z");
  });

  it("`seconds_left` kelmasa — `expires_at`; muddat o'tgan, server hali yopmagan (`0`) — darhol «tugadi»", () => {
    const noSeconds = mapCourierTransfer({ ...TRANSFER_JSON, seconds_left: null }, receivedAt)!;
    expect(noSeconds.deadline?.toISOString()).toBe("2026-12-06T11:00:00.000Z");
    const overdue = mapCourierTransfer({ ...TRANSFER_JSON, seconds_left: 0 }, receivedAt)!;
    expect(transferMinutesLeft(overdue, new Date(receivedAt))).toBe(0);
  });

  it("yopiq so'rov yoki muddat noma'lum — `null`", () => {
    const expired = mapCourierTransfer(closed("expired"), receivedAt)!;
    expect(expired.deadline).toBeNull();
    expect(transferMinutesLeft(expired, new Date("2026-12-06T10:06:00Z"))).toBeNull();
    const unknown = mapCourierTransfer({ ...TRANSFER_JSON, expires_at: null, seconds_left: null })!;
    expect(transferMinutesLeft(unknown, new Date())).toBeNull();
  });
});

describe("203 §7.1 — ro'yxat", () => {
  it("sahifa: qatorlar, zakaz qisqachasi, `pending_count`", () => {
    const page = mapCourierTransferPage({
      count: 2,
      next: "?page=2",
      previous: null,
      pending_count: 3,
      results: [
        {
          ...TRANSFER_JSON,
          order: {
            id: TRANSFER_JSON.order_id,
            order_number: "8C3643BA",
            status: "shipping",
            region: "fargona",
            district: "Qo'qon sh.",
            address: "Qo'qon, Navoiy 12",
            payable_amount: 350000,
            client_name: "Dilnoza",
            is_urgent: true,
          },
        },
        { status: "pending" },
      ],
    });
    expect(page.count).toBe(2);
    expect(page.hasMore).toBe(true);
    expect(page.pendingCount).toBe(3);
    expect(page.rows).toHaveLength(1);
    expect(page.rows[0]?.order).toMatchObject({ clientName: "Dilnoza", district: "Qo'qon sh.", payableAmount: 350000, isUrgent: true });
  });

  it("eski/sahifasiz shakl va kalitsiz son", () => {
    const page = mapCourierTransferPage([TRANSFER_JSON]);
    expect(page).toMatchObject({ count: 1, hasMore: false, pendingCount: null });
    expect(page.rows[0]?.order).toBeNull();
  });

  it("o'chirilgan zakaz qatori ko'rsatilmaydi (§3 `order_deleted`)", () => {
    const page = mapCourierTransferPage({
      results: [closed("auto_closed", { id: 1, close_reason: "order_deleted" }), closed("auto_closed", { id: 2, close_reason: "delivered" })],
    });
    expect(visibleTransferRows(page.rows).map((row) => row.transfer.id)).toEqual([2]);
  });

  it("qayta so'ralgan sahifalarda surilib ikki marta kelgan so'rov — bir marta, server tartibida", () => {
    const first = mapCourierTransferPage({ results: [closed("expired", { id: 9 }), closed("approved", { id: 8 })] });
    // Orada yangi so'rov qo'shildi: 8 ikkinchi sahifaga surildi.
    const second = mapCourierTransferPage({ results: [closed("approved", { id: 8 }), closed("rejected", { id: 7 })] });
    expect(visibleTransferRows([...first.rows, ...second.rows]).map((row) => row.transfer.id)).toEqual([9, 8, 7]);
  });

  it("filtr: sukut — `all` (hujjat 226); boshqa holat yoki kuryer — «topilmadi» holati", () => {
    expect(hasActiveTransferFilters(DEFAULT_TRANSFER_FILTERS)).toBe(false);
    expect(hasActiveTransferFilters({ status: "pending", courierId: null })).toBe(true);
    expect(hasActiveTransferFilters({ status: "all", courierId: 12 })).toBe(true);
    expect(transferSearchParams({ status: "expired", courierId: 12 })).toEqual({ status: "expired", courier_id: 12 });
    expect(transferSearchParams(DEFAULT_TRANSFER_FILTERS)).toEqual({ status: "all", courier_id: null });
  });
});

describe("203 §7.3/§11 — soket hodisalari va takrorni tashlash", () => {
  const requested = { type: "courier_transfer_requested", order_id: TRANSFER_JSON.order_id, order_number: "8C3643BA", courier_transfer: TRANSFER_JSON, pending_count: 9 };
  const updated = { ...requested, type: "courier_transfer_updated", courier_transfer: closed("approved") };

  it("faqat uzatish hodisalari o'qiladi", () => {
    expect(readTransferEvent(requested)).toMatchObject({ type: "courier_transfer_requested", orderId: TRANSFER_JSON.order_id });
    expect(readTransferEvent(updated)?.transfer.status).toBe("approved");
    expect(readTransferEvent({ type: "staff_message", courier_transfer: TRANSFER_JSON })).toBeNull();
    expect(readTransferEvent({ type: "courier_transfer_updated" })).toBeNull();
    expect(readTransferEvent(null)).toBeNull();
    // `order_id` tashqarida bo'lmasa — so'rovning o'zidan.
    expect(readTransferEvent({ type: "courier_transfer_updated", courier_transfer: TRANSFER_JSON })?.orderId).toBe(TRANSFER_JSON.order_id);
  });

  it("ikki marta kelgan hodisa (filial + `chief_{seat}`) bir marta qabul qilinadi", () => {
    const first = readTransferEvent(requested)!;
    const twin = readTransferEvent({ ...requested, pending_count: 40 })!;
    let seen: SeenTransferEvents = [];
    const a = acceptTransferEvent(seen, first);
    seen = a.seen;
    const b = acceptTransferEvent(seen, twin);
    expect(a.fresh).toBe(true);
    expect(b.fresh).toBe(false);
    expect(b.seen).toBe(seen);
    // Shu so'rovning keyingi holati — yangi o'tish.
    const c = acceptTransferEvent(b.seen, readTransferEvent(updated)!);
    expect(c.fresh).toBe(true);
    expect(c.seen).toEqual(["15:pending", "15:approved"]);
    expect(transferEventKey(first)).toBe("15:pending");
  });

  it("xotira chegaralangan — eng eski kalit tushib qoladi", () => {
    let seen: SeenTransferEvents = [];
    for (let id = 1; id <= SEEN_TRANSFER_EVENTS_LIMIT + 5; id += 1) {
      seen = acceptTransferEvent(seen, readTransferEvent({ ...requested, courier_transfer: { ...TRANSFER_JSON, id } })!).seen;
    }
    expect(seen).toHaveLength(SEEN_TRANSFER_EVENTS_LIMIT);
    expect(seen[0]).toBe("6:pending");
  });
});

describe("203 §7.2 — zakaz tarixi qatorlari", () => {
  const detail = mapChiefOrderDetail({
    id: "x",
    status: "shipping",
    history: [
      {
        at: "2026-12-06T10:00:00Z",
        action: "courier_transfer_requested",
        actor: "Aziz Karimov",
        payload: { from_courier: { id: 12, full_name: "Aziz Karimov" }, to_courier: { id: 14, full_name: "Bobur Aliyev" }, reason: "Mashinam buzildi" },
      },
      { action: "courier_transfer_approved", actor: { full_name: "Nilufar" }, from_courier: "Aziz Karimov", to_courier: "Bobur Aliyev", note: "Mayli" },
      { action: "order.courier_transfer_rejected", payload: { actor: "Nilufar", note: "Bugun o'zingiz" } },
      { action: "courier_transfer_cancelled", actor: "Aziz Karimov" },
      { action: "courier_transfer_expired", actor: null },
      { action: "courier_transfer_auto_closed", payload: { close_reason: "delivered" } },
      { action: "courier_transfer_auto_closed", payload: { close_reason: "something_new" } },
      {
        action: "courier_reassigned",
        text: "Aziz Karimov dan Bobur Aliyev ga o'tkazildi (logist)",
        payload: { from_courier: { full_name: "Aziz Karimov" }, to_courier: { full_name: "Bobur Aliyev" }, reason: "courier_transfer" },
      },
      { action: "courier_reassigned", text: "A dan B ga o'tkazildi (bosh kuryer)", payload: { reason: "manual" } },
    ],
  });
  const [requested, approved, rejected, cancelled, expired, autoClosed, unknownClose, reassigned, manual] = detail.history;

  it("so'rov: A → B, kuryer sababi, aktor", () => {
    expect(requested?.transfer).toMatchObject({ kind: "requested", fromCourier: "Aziz Karimov", toCourier: "Bobur Aliyev", reason: "Mashinam buzildi" });
    expect(requested?.actor).toBe("Aziz Karimov");
    expect(transferHistoryTitle(requested!.transfer!)).toBe("Kuryer almashish so'raldi");
    expect(transferHistoryQuote(requested!.transfer!)).toBe("Mashinam buzildi");
    expect(historyTone("courier_transfer_requested")).toBe("warn");
  });

  it("tasdiq va rad: logist aktor (qatorda yoki `payload` da) va izoh", () => {
    expect(approved?.transfer).toMatchObject({ kind: "approved", fromCourier: "Aziz Karimov", toCourier: "Bobur Aliyev", note: "Mayli", reason: null });
    expect(approved?.actor).toBe("Nilufar");
    expect(transferHistoryTitle(approved!.transfer!)).toBe("Logist kuryer almashishni tasdiqladi");
    expect(rejected?.transfer).toMatchObject({ kind: "rejected", note: "Bugun o'zingiz" });
    expect(rejected?.actor).toBe("Nilufar");
    expect(transferHistoryTitle(rejected!.transfer!)).toBe("Logist kuryer almashishni rad etdi");
    expect(transferHistoryQuote(rejected!.transfer!)).toBe("Bugun o'zingiz");
  });

  it("bekor, muddat, avtomatik yopish", () => {
    expect(transferHistoryTitle(cancelled!.transfer!)).toBe("Kuryer so'rovni qaytarib oldi");
    expect(cancelled?.actor).toBe("Aziz Karimov");
    expect(transferHistoryTitle(expired!.transfer!)).toBe("Kuryer almashish so'rovi muddati tugadi");
    expect(expired?.actor).toBeNull();
    expect(transferHistoryTitle(autoClosed!.transfer!)).toBe("Kuryer almashish so'rovi yopildi");
    expect(transferHistoryClose(autoClosed!.transfer!)).toEqual({ who: null, text: "Kuryer zakazni o'zi yetkazdi" });
    expect(transferHistoryClose(unknownClose!.transfer!)?.text).toBe("So'rov yopildi");
    expect(transferHistoryClose(requested!.transfer!)).toBeNull();
  });

  it("tasdiqdagi `courier_reassigned` (`reason: courier_transfer`) — o'z jumlasi; oddiy almashtirish o'zgarmaydi", () => {
    expect(reassigned?.transfer).toMatchObject({ kind: "reassigned", fromCourier: "Aziz Karimov", toCourier: "Bobur Aliyev", reason: null });
    expect(transferHistoryTitle(reassigned!.transfer!)).toBe("Kuryer almashdi — logist so'rovni tasdiqladi");
    expect(manual?.transfer).toBeNull();
    expect(manual?.text).toBe("A dan B ga o'tkazildi (bosh kuryer)");
  });

  it("yorliqlar `historyLabel` da ham bor (prefiksli kod bilan)", () => {
    expect(historyLabel("courier_transfer_expired")).toBe("Kuryer almashish so'rovi muddati tugadi");
    expect(historyLabel("order.courier_transfer_auto_closed")).toBe("Kuryer almashish so'rovi yopildi");
  });
});

describe("203 §7.2 — tasdiq va qayta biriktirish egizagi (faqat ko'rinish)", () => {
  const pair = (from: string, to: string) => ({ from_courier: { full_name: from }, to_courier: { full_name: to } });
  const approvedRow = (at: string, from = "V2 kuryer 1", to = "V2 kuryer 2") => ({
    at,
    action: "courier_transfer_approved",
    actor: "Nilufar",
    payload: pair(from, to),
  });
  const reassignedRow = (at: string, from = "V2 kuryer 1", to = "V2 kuryer 2") => ({
    at,
    action: "courier_reassigned",
    text: `${from} dan ${to} ga o'tkazildi`,
    payload: { ...pair(from, to), reason: "courier_transfer" },
  });
  const requestedRow = { at: "2026-12-06T10:00:00Z", action: "courier_transfer_requested", payload: pair("V2 kuryer 1", "V2 kuryer 2") };
  const actions = (history: unknown[]) =>
    collapseTransferHistory(mapChiefOrderDetail({ id: "x", history }).history).map((entry) => entry.action);

  it("yonma-yon, o'sha kuryerlar, bir daqiqa ichida — qayta biriktirish qatori yashiriladi (ikki tartibda ham)", () => {
    expect(actions([requestedRow, approvedRow("2026-12-06T10:12:00Z"), reassignedRow("2026-12-06T10:12:00Z")])).toEqual([
      "courier_transfer_requested",
      "courier_transfer_approved",
    ]);
    // Eng yangisi tepada va daqiqa chegarasidan o'tgan juftlik.
    expect(actions([reassignedRow("2026-12-06T10:13:00.300Z"), approvedRow("2026-12-06T10:12:59.900Z"), requestedRow])).toEqual([
      "courier_transfer_approved",
      "courier_transfer_requested",
    ]);
  });

  it("mos tasdiq qatori yo'q — qayta biriktirish qatori qoladi", () => {
    // Tasdiq yo'q.
    expect(actions([requestedRow, reassignedRow("2026-12-06T10:12:00Z")])).toEqual(["courier_transfer_requested", "courier_reassigned"]);
    // Boshqa kuryerlar.
    expect(actions([approvedRow("2026-12-06T10:12:00Z"), reassignedRow("2026-12-06T10:12:00Z", "V2 kuryer 2", "V2 kuryer 3")])).toHaveLength(2);
    // Bir daqiqadan uzoq.
    expect(actions([approvedRow("2026-12-06T10:12:00Z"), reassignedRow("2026-12-06T10:14:00Z")])).toHaveLength(2);
    // Yonma-yon emas.
    expect(actions([approvedRow("2026-12-06T10:12:00Z"), requestedRow, reassignedRow("2026-12-06T10:12:00Z")])).toHaveLength(3);
    // Kuryerlar `payload` da yo'q — solishtirib bo'lmaydi.
    expect(
      actions([approvedRow("2026-12-06T10:12:00Z"), { at: "2026-12-06T10:12:00Z", action: "courier_reassigned", text: "…", payload: { reason: "courier_transfer" } }]),
    ).toHaveLength(2);
  });

  it("oddiy (uzatishsiz) almashtirish tegilmaydi", () => {
    const manual = { at: "2026-12-06T10:12:00Z", action: "courier_reassigned", text: "A dan B ga", payload: { ...pair("V2 kuryer 1", "V2 kuryer 2"), reason: "manual" } };
    expect(actions([approvedRow("2026-12-06T10:12:00Z"), manual])).toHaveLength(2);
  });
});

describe("hujjat 226 — kuryer o'zi beradi, logist tasdig'isiz", () => {
  const direct = closed("approved", { id: 77, mode: "direct", expires_at: null, decided_at: "2026-12-09T10:00:00Z" });

  it("`mode` o'qiladi; kalit yo'q yoki notanish — eski tartib", () => {
    expect(mapCourierTransfer(direct)?.mode).toBe("direct");
    expect(mapCourierTransfer(TRANSFER_JSON)?.mode).toBe("approval");
    expect(mapCourierTransfer({ ...TRANSFER_JSON, mode: "auto" })?.mode).toBe("approval");
  });

  it("belgi: o'zi bergani — «Uzatildi», logist tasdiqlagani — avvalgidek", () => {
    expect(transferStatusLabel(mapCourierTransfer(direct)!)).toBe("Uzatildi");
    expect(transferStatusLabel(mapCourierTransfer(closed("approved"))!)).toBe(TRANSFER_STATUS_LABELS.approved);
  });

  it("soket: o'zi bergani — bitta xabar; boshqa o'tish — jim", () => {
    const event = readTransferEvent({ type: "courier_transfer_updated", order_id: "o", courier_transfer: direct })!;
    expect(directTransferNotice(event)).toEqual({
      title: "Kuryer zakazni boshqa kuryerga berdi",
      description: "#8C3643BA · Aziz Karimov → Bobur Aliyev",
    });
    const approved = readTransferEvent({ type: "courier_transfer_updated", courier_transfer: closed("approved") })!;
    expect(directTransferNotice(approved)).toBeNull();
    expect(directTransferNotice(readTransferEvent({ type: "courier_transfer_requested", courier_transfer: TRANSFER_JSON })!)).toBeNull();
  });

  it("tarix: «logist tasdiqladi» emas — kuryer o'zi berdi, kuryer sababi bilan", () => {
    const detail = mapChiefOrderDetail({
      id: "x",
      status: "shipping",
      history: [
        {
          action: "courier_transfer_approved",
          actor: "Aziz Karimov",
          payload: { from_courier_name: "Aziz Karimov", to_courier_name: "Bobur Aliyev", reason: "Mashinam buzildi", mode: "direct" },
        },
      ],
    });
    const history = detail.history[0]?.transfer;
    expect(history?.direct).toBe(true);
    expect(transferHistoryTitle(history!)).toBe("Kuryer zakazni boshqa kuryerga berdi");
    expect(transferHistoryQuote(history!)).toBe("Mashinam buzildi");
  });

  it("rus tarjimasi", () => {
    expect(translateText("Uzatildi", "ru")).toBe("Передан");
    expect(translateText("Kuryer zakazni boshqa kuryerga berdi", "ru")).toBe("Курьер передал заказ другому курьеру");
  });
});

describe("203 — rus tarjimasi", () => {
  it("ortga sanoq va son ko'plik bilan", () => {
    expect(translateText("54 daq qoldi", "ru")).toBe("осталось 54 мин");
    expect(translateText("3 ta so'rov", "ru")).toBe("3 запроса");
    expect(translateText("So'rov yopildi", "ru")).toBe("Запрос закрыт");
    expect(translateText("smenadan chiqdi", "ru")).toBe("закрыл(а) смену");
  });
});
