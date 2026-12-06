import { resolveMediaUrl } from "@/lib/api-constants";
import { parseDate } from "@/lib/format";
import {
  asArray,
  asOptionalInt,
  asOptionalNumber,
  asOptionalString,
  asRecord,
  asString,
  isRecord,
} from "@/lib/parse";

/**
 * Kuryer ilovasidan keladigan yetkazish ma'lumoti (`KURYER_API_QOLLANMA.md`
 * §4, §7). Kuryer `<Order>` obyekti bilan bir xil maydonlar — logist
 * javobida ham shu nomlar bilan keladi deb o'qiladi; maydon bo'lmasa
 * `null` (eski backend) va bo'lim ko'rinmaydi.
 */

/** Status ichidagi kuryer bosqichi — `status` ga tegmaydi. */
export const DELIVERY_STAGES = [
  { value: "unassigned", label: "Biriktirilmagan" },
  { value: "assigned", label: "Kuryerga biriktirildi" },
  { value: "picked_up", label: "Kuryer oldi" },
  { value: "on_the_way", label: "Yo'lda" },
  { value: "arrived", label: "Yetib keldi" },
  { value: "delivered", label: "Yetkazildi" },
  { value: "failed_attempt", label: "Yetkazib bo'lmadi" },
] as const;

export type DeliveryStage = (typeof DELIVERY_STAGES)[number]["value"];

export function mapDeliveryStage(raw: unknown): DeliveryStage | null {
  const value = asOptionalString(raw);
  return DELIVERY_STAGES.some((stage) => stage.value === value)
    ? (value as DeliveryStage)
    : null;
}

export type ProofPhoto = { full: string; thumb: string };

/**
 * To'lov qismi (javob 176 §3): `cash` — naqd, `card_transfer` — kartaga
 * o'tkazma (pul bosh kuryer kartasiga), `online` — QR (Payme/Click).
 * Javob 193 §2.4: eshikdagi har QR to'lovi alohida `online` qism —
 * `provider` (`payme_merchant` / `click_merchant`) va `online_payment_id`
 * bilan. Notanish usul xom kalit bilan qoladi — jimgina yo'qolmasin.
 */
export type ProofPayment = {
  method: string;
  amount: number;
  /** Faqat `online` qismda: to'liq provayder nomi (`payme_merchant`); yo'q — `null`. */
  provider: string | null;
  /** QR niyati id si (193 §2.4); eski server yoki naqd/karta — `null`. */
  onlinePaymentId: number | null;
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: "Naqd",
  card_transfer: "Karta",
  online: "Click/Payme",
};

/** Isbotdagi to'liq provayder nomi (193 §2.2: ataylab qisqa nomdan farqli). */
const PROVIDER_LABELS: Record<string, string> = {
  payme_merchant: "Payme",
  payme: "Payme",
  click_merchant: "Click",
  click: "Click",
};

/** «QR · Payme» — provayder ma'lum `online` qism; qolganlari usul nomi. */
function paymentPartLabel(part: ProofPayment): string {
  const provider = part.provider ? PROVIDER_LABELS[part.provider] : undefined;
  if (part.method === "online" && provider) return `QR · ${provider}`;
  return PAYMENT_METHOD_LABELS[part.method] ?? part.method;
}

/**
 * Isbotdagi `payment_kind` (176 §2): `mixed` — ikki usul, `partial` — summa
 * kam (izoh bilan). `already_paid` (193 §2.4) — ilovada oldindan YOKI
 * eshikda QR qismlari butun summani yopgan, shuning uchun «oldindan» emas.
 */
const PAYMENT_KIND_LABELS: Record<string, string> = {
  cash: "Naqd",
  card_transfer: "Karta",
  already_paid: "Onlayn to'langan",
  mixed: "Aralash to'lov",
  partial: "Qisman to'lov",
};

export function paymentKindLabel(kind: string | null): string | null {
  return kind ? (PAYMENT_KIND_LABELS[kind] ?? kind) : null;
}

export type DeliveryProof = {
  photos: ProofPhoto[];
  deliveredAt: Date | null;
  receivedAmount: number | null;
  /** Server formatlagan summa — bo'lmasa ilova o'zi formatlaydi. */
  receivedAmountDisplay: string | null;
  paymentKind: string | null;
  /** Qaysi usulda qancha olingani (176 §3); eski server yoki bo'sh — `[]`. */
  payments: ProofPayment[];
  /** Kuryer GPS nuqtasi manzildan necha metr uzoqda; GPS yo'q bo'lsa `null`. */
  distanceToAddressM: number | null;
  /** Qurilma soati server soatidan necha soniya farq qilgan. */
  timeDriftS: number | null;
  location: { lat: number; lng: number } | null;
  note: string | null;
  anomalyFlags: string[];
};

export function mapDeliveryProof(raw: unknown): DeliveryProof | null {
  if (!isRecord(raw)) return null;
  const location = asRecord(raw.location);
  const lat = asOptionalNumber(location.lat ?? raw.lat);
  const lng = asOptionalNumber(location.lng ?? raw.lng);

  return {
    photos: asArray(raw.photos)
      .map((item) => {
        const photo = asRecord(item);
        const full = asString(photo.full ?? photo.url);
        const thumb = asString(photo.thumb, full);
        return full
          ? { full: resolveMediaUrl(full), thumb: resolveMediaUrl(thumb) }
          : null;
      })
      .filter((photo): photo is ProofPhoto => photo !== null),
    deliveredAt: parseDate(raw.delivered_at),
    receivedAmount: asOptionalNumber(raw.received_amount),
    receivedAmountDisplay: asOptionalString(raw.received_amount_display),
    paymentKind: asOptionalString(raw.payment_kind),
    payments: asArray(raw.payments)
      .map((item) => {
        const part = asRecord(item);
        const method = asString(part.method).trim();
        const amount = asOptionalNumber(part.amount);
        return method && amount !== null && amount > 0
          ? {
              method,
              amount,
              provider: asOptionalString(part.provider),
              onlinePaymentId: asOptionalInt(part.online_payment_id),
            }
          : null;
      })
      .filter((part): part is ProofPayment => part !== null),
    distanceToAddressM: asOptionalInt(raw.distance_to_address_m),
    timeDriftS: asOptionalInt(raw.time_drift_s ?? raw.time_drift_seconds),
    location: lat !== null && lng !== null ? { lat, lng } : null,
    note: asOptionalString(raw.note),
    anomalyFlags: asArray(raw.anomaly_flags)
      .map((flag) => asString(flag))
      .filter(Boolean),
  };
}

/**
 * «Naqd 200 000 · QR · Payme 500 000» uchun qismlar — `payments[]` tartibida,
 * summa server sonidan (sayt qo'shmaydi). Nom alohida matn — DOM tarjimasi uchun.
 */
export function proofPaymentParts(proof: DeliveryProof | null): { label: string; amount: number }[] {
  if (!proof) return [];
  return proof.payments.map((part) => ({ label: paymentPartLabel(part), amount: part.amount }));
}
