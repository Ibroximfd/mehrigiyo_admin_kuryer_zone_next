import type { SalesCenter } from "@/features/sales-centers/types";
import { formatSom, groupThousands } from "@/lib/format";
import { PIECE_UNIT } from "@/lib/item-ref";
import type { ChainStart } from "@/lib/logistics";

import type { FilialReport, HubSettlement, QtyCell } from "./types";

/**
 * Ko'rsatish yordamchilari — hisob emas: server bergan sonni matnga. Kalit
 * kelmagan (`null`) — «—» (178 A.2), hech qachon «0». Sof modul.
 */
export const NO_VALUE = "—";

export function moneyText(value: number | null): string {
  return value === null ? NO_VALUE : formatSom(value);
}

export function countText(value: number | null): string {
  return value === null ? NO_VALUE : groupThousands(value);
}

/** Mahsulot katagi (`qty` — katalog birligida, `pieces` — karobkadan tashqari dona). */
export function qtyText(cell: QtyCell): string {
  if (cell.qty === null && cell.pieces === null) return NO_VALUE;
  const qty = cell.qty ?? 0;
  const pieces = cell.pieces ?? 0;
  if (pieces === 0) return groupThousands(qty);
  if (qty === 0) return `${groupThousands(pieces)} ${PIECE_UNIT}`;
  return `${groupThousands(qty)} kar. ${groupThousands(pieces)} ${PIECE_UNIT}`;
}

export type FilialBadge = { key: string; label: string; tone: "brand" | "warn" | "muted" };

/**
 * Filial xususiyatlari (187 §2) — kartada qisqa belgilar; noma'lum qiymat chizilmaydi. 216: karta bir
 * nechta markazni jamlasa (Qo'qon 1 + 2 + 3) — «3 ta markaz birga»: sonlar nega katta ekani ko'rinsin.
 */
export function filialBadges(filial: SalesCenter, centerCount = 0): FilialBadge[] {
  const badges: FilialBadge[] = [];
  if (filial.isHub) badges.push({ key: "hub", label: "Asosiy filial", tone: "brand" });
  if (centerCount > 1) badges.push({ key: "centers", label: `${centerCount} ta markaz birga`, tone: "muted" });
  if (filial.settlement === "own") badges.push({ key: "own", label: "Alohida pul hisobi", tone: "warn" });
  if (filial.settlement === "hub" && !filial.isHub) badges.push({ key: "hub-chain", label: "Pul — logist Kassasi orqali", tone: "muted" });
  if (filial.autoConfirm) badges.push({ key: "auto", label: "Logistsiz tasdiq", tone: "muted" });
  if (filial.ordersSource === "upload") badges.push({ key: "upload", label: "Zakazlar fayldan", tone: "muted" });
  return badges;
}

/**
 * `own` zanjiri holati: boshlanmagan (`since` yo'q) — «Topshirdim» serverda
 * `400 before_since`; tugma o'rniga sababi aytiladi.
 */
export function ownChainNotStarted(filial: Pick<SalesCenter, "settlement" | "since">): boolean {
  return filial.settlement === "own" && filial.since === null;
}

/** `2026-12-05` → «05.12.2026» (kun — serverdan, `YYYY-MM-DD`). */
function shortDay(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}.${month}.${year}`;
}

/** Hub zanjiridagi karta qatorlari — logist Kassasi bilan bir xil matn (190 §2). */
export type HubCardView = {
  /** «Karta (bosh kuryer yozgan)» — `online_manual`; kalit kelmasa — `null`. */
  card: { value: number; note: string } | null;
  /** «− Ayirilgan karta» — kesim kunidan oldingi kunlar; ayirilmagan bo'lsa — `null`. */
  deducted: { value: number | null; note: string | null } | null;
  /** Davrda kesimdan oldingi kunlar ham bor — izoh; kun kelmasa — `null`. */
  footnote: string | null;
};

/**
 * 192 §3.5: `online_manual_deducted > 0` yoki `card_in_due: false` bo'lsa
 * «− Ayirilgan karta» chiziladi. Kesim kuni faqat `card_included_from` dan —
 * sayt o'zi kun yozmaydi; kelmasa izohsiz. Sonlar — serverniki.
 */
export function hubCardView(
  hub: Pick<HubSettlement, "onlineManual" | "onlineManualDeducted" | "cardInDue" | "cardIncludedFrom">,
): HubCardView {
  const withDeducted = (hub.onlineManualDeducted ?? 0) > 0 || hub.cardInDue === false;
  const from = hub.cardIncludedFrom ? shortDay(hub.cardIncludedFrom) : null;
  return {
    card:
      hub.onlineManual === null
        ? null
        : { value: hub.onlineManual, note: withDeducted && from ? `${from} dan sotuv ichida` : "sotuv ichida" },
    deducted: withDeducted ? { value: hub.onlineManualDeducted, note: from ? `${from} gacha bo'lgan kunlar` : null } : null,
    footnote:
      withDeducted && from
        ? `Davrda ${from} dan oldingi kunlar ham bor: o'sha kunlarda karta hali ayirilgan edi — «Ayirilgan karta».`
        : null,
  };
}

/**
 * Pul zanjirlari bloki (206 §2): yangi server — har logistika alohida karta
 * (`hub_settlements[]`); eski server — yagona hub bloki; hech biri kelmasa —
 * `null` (blok chizilmaydi). Logistikali karta chiqmasa (ro'yxat bo'sh yoki
 * hammasi logistikasiz — masalan kesimdan oldingi davr) va eski blok kelgan
 * bo'lsa — o'sha ko'rsatiladi: server bergan qarz «zanjir yo'q» deb yashirilmasin.
 * Jami qatori yo'q: server zanjirlar jamisini bermaydi, sayt qo'shmaydi.
 */
export type SettlementsView = { perLogistics: boolean; items: HubSettlement[] };

export function settlementsView(report: Pick<FilialReport, "hubSettlement" | "hubSettlements">): SettlementsView | null {
  const perLogistics = report.hubSettlements;
  if (perLogistics !== null && (perLogistics.length > 0 || !report.hubSettlement)) return { perLogistics: true, items: perLogistics };
  return report.hubSettlement ? { perLogistics: false, items: [report.hubSettlement] } : null;
}

/** Egasi qo'ygan zanjir boshi belgisi (206 §1 ekran taklifi). */
export function chainStartLabel(start: ChainStart): string {
  return `Zanjir ${shortDay(start.since)} dan (eski qarz hisobga olinmaydi)`;
}

/** Kesim kuni eski umumiy zanjirdan o'tgan qarz; `null` yoki `0` — izoh yo'q. */
export function carryInNote(value: number | null): string | null {
  if (value === null || value === 0) return null;
  return `Kesim: oldingi umumiy qarz ${moneyText(value)} o'tdi`;
}
