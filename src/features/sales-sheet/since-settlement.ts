import { formatDateTime, groupThousands } from "@/lib/format";

import type { SinceSettlement } from "./types";

/**
 * «Oldim»dan beri ko'rinishi (hujjat 215) — sof yordamchilar. Hisob yo'q:
 * hamma son `since_settlement` blokidan, bu yerda faqat matn.
 */

/** Jadval ko'rinishi URLda (`?v=`): sukut — «Oldim»dan beri, `day` — faqat tanlangan kun. */
export const SHEET_VIEWS = ["since", "day"] as const;
export type SheetView = (typeof SHEET_VIEWS)[number];
export const DEFAULT_SHEET_VIEW: SheetView = "since";

/**
 * «Oldim»dan beri rejimi qachon so'raladi (215 §5): faqat bugungi kun ochiq — tarix kunlari
 * avvalgidek. Filial tanlangani ham (234-A §3.3): blok shu filialning oxirgi «Oldim»idan beri;
 * pul filialniki bo'lmasa (`cash_logistics: null`) — jadval uni «umumiy» deb ko'rsatadi.
 */
export function wantsSinceSettlement(input: { view: SheetView; isToday: boolean }): boolean {
  return input.view === "since" && input.isToday;
}

/** Kuryer qatori boshidagi izoh: kesim payti yoki «Oldim» hali yo'q (215 §5). */
export function sinceFromText(block: Pick<SinceSettlement, "from">): string {
  return block.from ? `${formatDateTime(block.from)} dagi «Oldim»dan beri` : "Hali «Oldim» yo'q";
}

/**
 * «Topshirishi kerak» ostidagi izoh (215 §5): kesimgacha qolgan qarz yoki kuryer
 * ortiqcha bergani; qarz yo'q — «Oldim»dan beri.
 */
export function sinceDebtText(debt: number | null): string {
  if (debt !== null && debt > 0) return `Oldingi qarz: ${groupThousands(debt)}`;
  if (debt !== null && debt < 0) return `Ortiqcha berilgan: ${groupThousands(-debt)}`;
  return "«Oldim»dan beri";
}
