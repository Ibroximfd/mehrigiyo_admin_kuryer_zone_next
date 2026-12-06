import { mapCourier, mapFilial } from "@/features/couriers/types";
import type { Courier } from "@/features/couriers/types";
import { mapZone } from "@/features/zones/types";
import type { Zone } from "@/features/zones/types";
import { mapLogistOrder } from "@/features/orders/types";
import type { LogistOrder } from "@/features/orders/types";
import { parseDate } from "@/lib/format";
import { asArray, asBool, asInt, asOptionalInt, asOptionalString, asRecord, asString, isRecord } from "@/lib/parse";

import { mapTransferHistory, TRANSFER_HISTORY_LABELS } from "./transfer-history";
import type { TransferHistory } from "./transfer-history";

/**
 * Bosh kuryer (backend K1, 2026-10-30 §C; `21_TUZILMA_V2` §4.5). Bosh
 * kuryer — o'rin (operator akkaunti) + `chief_courier` roli, qamrovi
 * viloyat(lar). U o'zi tashimaydi: logist bergan zakazni o'z kuryerlariga
 * taqsimlaydi, kuryerlardan pul oladi va filiallarga topshiradi. Yakunlash
 * (yetkazildi / atkaz) — faqat logist.
 */
export type ChiefMe = {
  seat: { id: number; fullName: string; username: string };
  filial: { id: number; name: string } | null;
  regions: string[];
  summary: {
    incoming: number;
    active: number;
    couriers: number;
    couriersOnShift: number;
    finalizedToday: number;
  };
};

/**
 * `GET chief/me/` — ikki shakl o'qiladi: K1 (`seat {id, full_name, username}`)
 * va v2 javobi (`seat_id`, `full_name` yuqori darajada). `regions: null` —
 * hamma viloyat (`scope=all`); sayt viloyat ro'yxatini bo'sh deb oladi.
 * Dopusklar (`permissions`) o'qilmaydi: bosh kuryer saytida hamma bo'lim va amal
 * har bir bosh kuryerga ochiq (egasi, 2026-12-06).
 */
export function mapChiefMe(raw: unknown): ChiefMe {
  const json = asRecord(raw);
  const seat = asRecord(json.seat);
  const summary = asRecord(json.summary);
  return {
    seat: {
      id: asInt(seat.id ?? json.seat_id),
      fullName: asString(seat.full_name ?? json.full_name),
      username: asString(seat.username ?? json.username),
    },
    filial: mapFilial(json.filial),
    regions: asArray(json.regions).map((code) => asString(code)).filter(Boolean),
    summary: {
      incoming: asInt(summary.incoming),
      active: asInt(summary.active),
      couriers: asInt(summary.couriers),
      couriersOnShift: asInt(summary.couriers_on_shift),
      finalizedToday: asInt(summary.finalized_today),
    },
  };
}

export type ChiefOrderScope = "incoming" | "active" | "delivered" | "all";

/**
 * Zakaz tarixi: `action` — kod, yorlig'i frontendda (`HISTORY_LABELS`). `text` —
 * serverning tayyor jumlasi (`courier_reassigned`, 147-javob B4: «A dan B ga
 * o'tkazildi (bosh kuryer)»; `reopened_by_chief` — `payload.text`, 166 §6.4);
 * bo'lsa yorliq o'rniga shu ko'rsatiladi.
 */
export type OrderHistoryEntry = {
  at: Date | null;
  action: string;
  actor: string | null;
  courier: string | null;
  text: string | null;
  /** `cancelled` (201 B2): `payload.cancel_reason`; boshqasida — `null`. */
  reason: string | null;
  /** `cancelled` — `payload.cancel_note`; `returned_to_chief` — kuryer izohi `payload.note`. */
  note: string | null;
  /** Kuryerdan kuryerga uzatish qatori (hujjat 203 §7.2); boshqasida — `null`. */
  transfer: TransferHistory | null;
};

/**
 * Zakazni shu bosh kuryerga bergan oxirgi logist (javob 192 §2.1) — faqat
 * tafsilotda. `null`: kuryer orqali bog'langan, fayldan, juda eski yoki
 * logist o'rni o'chirilgan — unda logist ro'yxatdan tanlanadi.
 */
export type DispatchedBy = { seatId: number | null; userId: number | null; fullName: string; at: Date | null };

export type ChiefOrderDetail = { order: LogistOrder; history: OrderHistoryEntry[]; dispatchedBy: DispatchedBy | null };

export function mapDispatchedBy(raw: unknown): DispatchedBy | null {
  if (!isRecord(raw)) return null;
  const userId = asOptionalInt(raw.user_id);
  const seatId = asOptionalInt(raw.seat_id);
  if (userId === null && seatId === null) return null;
  return { seatId, userId, fullName: asString(raw.full_name).trim(), at: parseDate(raw.at) };
}

/**
 * «Logistga yozish» uchun oldindan tanlangan suhbatdosh: lichka
 * `POST channels/direct/ {peer_kind: "staff", peer_id: user_id}`. `user_id`
 * yo'q — `null` (eski oqim: ro'yxatdan tanlash).
 */
export function dispatcherChatPeer(dispatchedBy: DispatchedBy | null): { id: number; fullName: string } | null {
  if (dispatchedBy?.userId == null) return null;
  return { id: dispatchedBy.userId, fullName: dispatchedBy.fullName };
}

/** Tarixdagi shaxs — satr yoki `{full_name}`; seed qatorlarida `actor: null` (N-5). */
function personName(value: unknown): string | null {
  return isRecord(value) ? asOptionalString(value.full_name ?? value.name) : asOptionalString(value);
}

export function mapChiefOrderDetail(raw: unknown): ChiefOrderDetail {
  const json = asRecord(raw);
  const order = isRecord(json.order) ? json.order : asRecord(raw);
  return {
    order: mapLogistOrder(order),
    // Zakaz obyekti ichida yoki javob ildizida (192 §2.1) — ikkalasi ham o'qiladi.
    dispatchedBy: mapDispatchedBy(order.dispatched_by ?? json.dispatched_by),
    history: asArray(json.history).map((item) => {
      const row = asRecord(item);
      const transfer = mapTransferHistory(row);
      return {
        at: parseDate(row.at),
        action: asString(row.action),
        // Uzatish qatorida aktor `payload` ichida ham kelishi mumkin (203 §7.2).
        actor: personName(row.actor) ?? transfer?.actor ?? null,
        courier: personName(row.courier),
        // Bosh kuryer qaytarganda matn `payload.text` da keladi (166 §6.4).
        text: asOptionalString(row.text) ?? asOptionalString(asRecord(row.payload).text),
        reason: asOptionalString(asRecord(row.payload).cancel_reason),
        note: asOptionalString(asRecord(row.payload).cancel_note ?? asRecord(row.payload).note),
        transfer,
      };
    }),
  };
}

// ── Avto-taqsimlash rejasi (V5) ──────────────────────────────────────────────

export type AutoAssignReason = "ok" | "no_zone" | "no_courier" | "no_courier_on_shift";

export type AutoAssignPreviewRow = {
  orderId: string;
  zone: { id: number; name: string } | null;
  courier: { id: number; fullName: string } | null;
  reason: AutoAssignReason;
  /**
   * Zakaz kartasi (`include_order: true`, 51-javob §5.2) — `chief/orders/` qatori bilan bir xil.
   * Server bermasa `null`: karta `chief/orders/` dan alohida olinadi.
   */
  order: LogistOrder | null;
  /** Zakaz turgan birlashtirilgan manzil (188 §3); yo'q — `null`. */
  stopId: number | null;
  /**
   * Bitta kuryerga birga taklif qilingan guruh (to'xtash yoki bir mijozning bir
   * manzildagi zakazlari, 188 §3) — zakazning o'zi ham ichida. Guruhsiz — `[]`.
   */
  groupOrderIds: string[];
  /** Satrlar (`same_client_open` …) — bloklamaydi, faqat aytiladi. */
  warnings: string[];
};

function asReason(value: unknown): AutoAssignReason {
  return value === "no_zone" || value === "no_courier" || value === "no_courier_on_shift" ? value : "ok";
}

export function mapAutoAssignPreview(raw: unknown): AutoAssignPreviewRow[] {
  return asArray(asRecord(raw).rows).map((item) => {
    const row = asRecord(item);
    const zone = asRecord(row.zone);
    const courier = asRecord(row.courier);
    return {
      orderId: asString(row.order_id),
      zone: isRecord(row.zone) ? { id: asInt(zone.id), name: asString(zone.name) } : null,
      courier: isRecord(row.courier) ? { id: asInt(courier.id), fullName: asString(courier.full_name) } : null,
      reason: asReason(row.reason),
      order: isRecord(row.order) ? mapLogistOrder(row.order) : null,
      stopId: asOptionalInt(row.stop_id),
      groupOrderIds: asArray(row.group_order_ids)
        .map((id) => asString(id))
        .filter(Boolean),
      warnings: asArray(row.warnings)
        .map((code) => asString(code))
        .filter(Boolean),
    };
  });
}

export const AUTO_ASSIGN_REASONS: Record<AutoAssignReason, string> = {
  ok: "",
  no_zone: "zona aniqlanmagan",
  no_courier: "zonada kuryer yo'q",
  no_courier_on_shift: "zonada smenadagi kuryer yo'q",
};

export type AutoAssignResult = { assigned: string[]; failed: Array<{ id: string; code: string }> };

export function mapAutoAssignResult(raw: unknown): AutoAssignResult {
  const json = asRecord(raw);
  return {
    assigned: asArray(json.assigned).map((item) => asString(isRecord(item) ? item.id : item)).filter(Boolean),
    failed: asArray(json.failed).map((item) => {
      const row = asRecord(item);
      return { id: asString(row.id), code: asString(row.code) };
    }),
  };
}

// ── Filiallar (V14) ──────────────────────────────────────────────────────────

export type ChiefFilial = { id: number; name: string; isMain: boolean };

export function mapChiefFilials(raw: unknown): ChiefFilial[] {
  const list = Array.isArray(raw) ? raw : asArray(asRecord(raw).results);
  return list.filter(isRecord).map((row) => ({ id: asInt(row.id), name: asString(row.name), isMain: asBool(row.is_main) }));
}

// ── Manzil tuzatish va qaytarish sabablari (`25_MANZIL_OZGARISHI` §4) ───────

export const ADDRESS_FIX_REASONS = ["client_error", "clarified", "moved", "other"] as const;
export type AddressFixReason = (typeof ADDRESS_FIX_REASONS)[number];

export const ADDRESS_FIX_REASON_LABELS: Record<AddressFixReason, string> = {
  client_error: "Mijoz xato aytgan",
  clarified: "Aniqlashtirildi",
  moved: "Mijoz ko'chib o'tgan",
  other: "Boshqa sabab",
};

export const RETURN_REASONS = ["wrong_region", "address_unknown", "client_unreachable", "other"] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];

export const RETURN_REASON_LABELS: Record<ReturnReason, string> = {
  wrong_region: "Manzil boshqa viloyatda",
  address_unknown: "Manzil topilmadi",
  client_unreachable: "Mijoz javob bermayapti",
  other: "Boshqa sabab",
};

export const HISTORY_LABELS: Record<string, string> = {
  created: "Zakaz yaratildi",
  chief_assigned: "Sizga berildi",
  courier_assigned: "Kuryerga berildi",
  courier_unassigned: "Kuryerdan olindi",
  delivered: "Yetkazildi",
  // Javob 100: logist kuryer natijasini rad etdi — zakaz yana yo'lda.
  outcome_rejected: "Kuryer natijasi rad etildi — yana yo'lda",
  cash_accepted: "Pul qabul qilindi",
  cash_handed: "Pul filialga topshirildi",
  address_changed: "Manzil o'zgardi",
  returned_to_logist: "Logistga qaytarildi",
  // Shoshilinch zakaz (hujjat 123 §8).
  urgent_set: "Shoshilinch qilindi",
  urgent_acked: "Shoshilinch — qabul qilindi",
  urgent_reminder: "Shoshilinch — takror ogohlantirish",
  urgent_cleared: "Shoshilinch belgisi olib tashlandi",
  // Kuryeri bor zakaz boshqa kuryerga o'tdi yoki olindi (147-javob B4); odatda server `text` i ko'rinadi.
  courier_reassigned: "Kuryer almashtirildi",
  // Yetkazilgan zakazga kuryer keyin biriktirildi — sklad va pul uning qatoriga o'tgan (hujjat 125 C §3).
  courier_reassigned_after_delivery: "Kuryer yetkazilgandan keyin biriktirildi",
  // Bosh kuryer yopilgan zakazni qaytardi yoki kunini o'zgartirdi (javob 166) — qaytarishda
  // uchta yozuv tushadi: holat, natija tozalandi va server matnli `reopened_by_chief`.
  status_changed: "Holat o'zgardi",
  reopened_by_chief: "Bosh kuryer yo'lga qaytardi",
  report_date_changed: "Hisobot kuni o'zgartirildi",
  // Fayldan yuklangan zakaz (javob 189 §2): odatda server matni (`payload.text`) ko'rinadi.
  imported: "Fayldan yuklandi",
  // 201 B2: bekor qilish (sababi `payload` da) va kuryer atkazidan keyin bosh kuryerga qaytish.
  cancelled: "Bekor qilindi",
  returned_to_chief: "Kuryer atkaz qildi — sizga qaytdi",
  // Hujjat 203 §7.2: kuryerdan kuryerga uzatish so'rovi va uning yakuni.
  ...TRANSFER_HISTORY_LABELS,
};

/** Tarix nuqtasi rangi: bekor — xavf, qaytgan va ochiq uzatish so'rovi — ogohlantirish, qolgani — brend. */
export function historyTone(action: string): "danger" | "warn" | "brand" {
  const code = action.replace(/^order\./, "");
  if (code === "cancelled") return "danger";
  if (code === "returned_to_chief" || code === "courier_transfer_requested") return "warn";
  return "brand";
}

/** Tarix yorlig'i. Kod `order.` prefiksi bilan kelsa ham (lenta turi) — bir xil; notanish kod o'z holicha. */
export function historyLabel(action: string): string {
  return HISTORY_LABELS[action] ?? HISTORY_LABELS[action.replace(/^order\./, "")] ?? action;
}

export function mapChiefCouriers(raw: unknown): Courier[] {
  const list = Array.isArray(raw) ? raw : asArray(asRecord(raw).results);
  return list.map(mapCourier);
}

export type ChiefZones = { zones: Zone[]; unzonedDistricts: string[] };

export function mapChiefZones(raw: unknown): ChiefZones {
  const json = asRecord(raw);
  const list = Array.isArray(raw) ? raw : asArray(json.zones ?? json.results);
  return {
    zones: list.map(mapZone).filter((zone): zone is Zone => zone !== null),
    unzonedDistricts: asArray(json.unzoned_districts).map((code) => asString(isRecord(code) ? code.code : code)).filter(Boolean),
  };
}

