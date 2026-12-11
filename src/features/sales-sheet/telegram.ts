import { groupThousands } from "@/lib/format";

import { addressLayoutOf, addressSplitOf, countText, refusedWithExtra } from "./addresses";
import type { AddressLayout } from "./addresses";
import { cellUnitText, filledCells, fullDate, moneyText } from "./display";
import { isSingleDay, rangeTitle } from "./period";
import type { SheetRange } from "./period";
import type { RegionGroup } from "./regions";
import { hasCourierlessActivity } from "./types";
import type { CellMap, CourierSheet, CourierlessSheet, SheetFigures, SheetProduct } from "./types";

/**
 * «Sotuv jadvali» — Telegram guruhiga yoziladigan matn (logist saytidagi
 * «Kunlik hisobot» uslubida). Raqamlar o'sha jadvaldan, nol mahsulot qatorlari
 * kirmaydi. Tarjima: matn DOM'ga tushmaydi — yorliqlar `t` orqali (tanlangan
 * til), kuryer va mahsulot nomlari xom holida (jadvaldagidek, `data-no-translit`).
 * Viloyat nomi — yorliq kabi tarjima qilinadi: jadvalda ham lug'atdan o'giriladi.
 */

export const TELEGRAM_LINE = "━━━━━━━━━━━━━━━";

type Translate = (text: string) => string;

export type SheetTelegramInput = {
  /** Sarlavhadagi nom — filial (yoki bosh kuryer); bo'sh bo'lsa yozilmaydi. */
  title: string;
  range: SheetRange;
  products: readonly SheetProduct[];
  couriers: readonly CourierSheet[];
  totals: SheetFigures;
  /** Viloyatlar; `null` — hali aniqlanmagan: matn viloyat bo'limlarisiz (kuryerlar + jami). */
  regions: readonly RegionGroup[] | null;
  /**
   * «Kuryersiz (bosh kuryer)» (hujjat 125 C §4) — «Jami» ichida bor, kuryer va
   * viloyat bo'limlarida yo'q: yozilmasa bo'limlar yig'indisi jamiga teng chiqmaydi.
   */
  courierless?: CourierlessSheet | null;
  /**
   * Filial filtri (136-javob, egasi 2026-12-11) — tanlangan filial nomi: sarlavhada
   * `title` o'rniga; pul topshirig'i va qarz filialga bo'linmaydi — «Topshirishi
   * kerak · Topshirdi» qatori yozilmaydi (`ownCash` bo'lmasa).
   */
  filial?: string | null;
  /** Filialda pul shu filialniki (234-A, `cash_logistics`) — «Topshirishi kerak · Topshirdi» qatori qaytadi. */
  ownCash?: boolean;
  t?: Translate;
};

const same: Translate = (text) => text;

/** Noldan farqli kataklar, ustun tartibida; bo'lmasa — «• yo'q». */
function itemLines(cells: CellMap, products: readonly SheetProduct[], t: Translate): string[] {
  const lines = filledCells(cells, products).map(({ product, cell }) => `• ${product.name} — ${t(cellUnitText(cell, product))}`);
  return lines.length > 0 ? lines : [`• ${t("yo'q")}`];
}

/**
 * Pul: naqd, karta (javob 176 — server `card_amount` bersagina), onlayn,
 * skidka; «Topshirishi kerak» — «Pul olish»dagi «Olinishi kerak» (`cash.due_total`,
 * o'tgan qarz bilan), «Topshirdi» — olingani (`cash.received`). «Pul olish»
 * bloki serverdan kelmagan bo'lsa ikkinchi qator yozilmaydi.
 */
function moneyLines(figures: SheetFigures, t: Translate, withHandover: boolean): string[] {
  const card = figures.cash?.cardAmount ?? figures.cardAmount;
  const lines = [
    [
      `💵 ${t("Naqd")}: ${moneyText(figures.cashAmount)}`,
      ...(card === null ? [] : [`${t("Karta")}: ${moneyText(card)}`]),
      `${t("Onlayn")}: ${moneyText(figures.onlineAmount)}`,
      `${t("Skidka")}: ${moneyText(figures.discountAmount)}`,
    ].join(" · "),
  ];
  if (figures.cash && withHandover) {
    lines.push(`💰 ${t("Topshirishi kerak")}: ${moneyText(figures.cash.dueTotal)} · ${t("Topshirdi")}: ${moneyText(figures.cash.received)}`);
  }
  return lines;
}

/**
 * Blok: sotilgan, sovg'a, pul; yig'indi blokida (viloyat, jami) — manzillar ham
 * (`addresses` — jadval tartibi; `null` — manzil qatori yo'q).
 */
function figureLines(
  figures: SheetFigures,
  products: readonly SheetProduct[],
  t: Translate,
  addresses: AddressLayout | null,
  withHandover = true,
): string[] {
  return [
    `📦 ${t("Sotildi")}`,
    ...itemLines(figures.sold, products, t),
    `🎁 ${t("Sovg'a")}`,
    ...itemLines(figures.gift, products, t),
    ...moneyLines(figures, t, withHandover),
    ...(addresses ? [addressLine(figures, addresses, t)] : []),
  ];
}

/**
 * Manzillar: 149-javob Q2 bo'linishi bilan — yetkazildi, qo'shimcha, atkaz, jami
 * (hammasi serverdan, kelmagani «—»); eski server — «Manzil soni · Borganda atkaz».
 */
function addressLine(figures: SheetFigures, layout: AddressLayout, t: Translate): string {
  if (!layout.split) {
    return `🚚 ${t("Manzil soni")}: ${groupThousands(figures.addresses)}${pendingAddressText(figures, t)} · ${t("Borganda atkaz")}: ${groupThousands(refusedWithExtra(figures))}${extraAddressText(figures, t)}`;
  }
  const split = addressSplitOf(figures);
  const pending = split.delivered === null ? "" : pendingAddressText(figures, t);
  const parts = [
    `${t("Yetkazildi")}: ${countText(split.delivered)}${pending}`,
    `${t("Qo'shimcha manzil")}: ${countText(split.extra)}`,
    `${t("Borganda atkaz")}: ${countText(split.refused)}`,
    ...(layout.withTotal ? [`${t("Jami manzil")}: ${countText(split.total)}`] : []),
  ];
  return `🚚 ${parts.join(" · ")}`;
}

/** Eski ko'rinish: qo'shimcha manzil «Borganda atkaz» ichida (2026-11-26, egasi) — faqat bor bo'lsa: « (shundan qo'shimcha: N)». */
function extraAddressText(figures: SheetFigures, t: Translate): string {
  return figures.extraAddresses ? ` (${t("shundan qo'shimcha")}: ${groupThousands(figures.extraAddresses)})` : "";
}

/** Hujjat 108: manzil soniga kirgan, logist hali tasdiqlamagani — « (shundan N tasdiqlanmagan)». */
function pendingAddressText(figures: SheetFigures, t: Translate): string {
  return figures.pendingAddresses > 0 ? ` (${t(`shundan ${groupThousands(figures.pendingAddresses)} tasdiqlanmagan`)})` : "";
}

/** «Topshirishi kerak · Topshirdi» qatori: filtrsiz yoki filial puli alohida bo'lsa (234-A). */
const withHandover = (input: SheetTelegramInput) => !input.filial || input.ownCash === true;

/** Kuryerlar qisqacha — orasida bo'sh qator. */
function courierLines(couriers: readonly CourierSheet[], products: readonly SheetProduct[], t: Translate, withHandover: boolean): string[] {
  return couriers.flatMap((courier, index) => [
    ...(index > 0 ? [""] : []),
    `👤 ${courier.courier.fullName}`,
    ...figureLines(courier, products, t, null, withHandover),
  ]);
}

function headerLines(input: SheetTelegramInput, t: Translate): string[] {
  const { range } = input;
  const title = input.filial ?? input.title;
  return [
    title ? `📍 ${t("Sotuv hisoboti")} — ${title}` : `📍 ${t("Sotuv hisoboti")}`,
    isSingleDay(range) ? `📅 ${t("Sana")}: ${fullDate(range.dateFrom)}` : `📅 ${t("Davr")}: ${rangeTitle(range)}`,
  ];
}

/**
 * Viloyat bo'limi. Bitta kun — kuryerlar, keyin «{viloyat} jami»; hafta / oy /
 * oraliq — faqat viloyat jami (jadvaldagidek, kuryer bloklarisiz).
 */
function regionLines(region: RegionGroup, input: SheetTelegramInput, t: Translate): string[] {
  const head = `🗺 ${t(region.name)} · ${t(`${region.couriers.length} ta kuryer`)}`;
  const handover = withHandover(input);
  const addresses = addressLayoutOf(input.totals);
  if (!isSingleDay(input.range)) return [head, ...figureLines(region.totals, input.products, t, addresses, handover)];
  return [
    head,
    "",
    ...courierLines(region.couriers, input.products, t, handover),
    "",
    `📊 ${t(`${region.name} jami`)}`,
    ...figureLines(region.totals, input.products, t, addresses, handover),
  ];
}

/** «Kuryersiz» bo'limi: bosh kuryerning o'zida yopilgan zakazlar — sotuv va pul (topshirish yo'q). */
function courierlessLines(block: CourierlessSheet, products: readonly SheetProduct[], t: Translate, withHandover: boolean): string[] {
  return [
    `🏬 ${t("Kuryersiz (bosh kuryer)")} · ${t(`${groupThousands(block.ordersCount)} ta zakaz`)}`,
    ...figureLines(block, products, t, null, withHandover),
  ];
}

/**
 * Butun matn: sarlavha, har viloyat (yoki viloyat noma'lum bo'lsa — kuryerlar),
 * «Kuryersiz» (bo'lsa), oxirida «Jami».
 */
export function salesSheetTelegram(input: SheetTelegramInput): string {
  const t = input.t ?? same;
  const handover = withHandover(input);
  const groups = input.regions
    ? input.regions.map((region) => regionLines(region, input, t))
    : input.couriers.length > 0
      ? [courierLines(input.couriers, input.products, t, handover)]
      : [];
  const own =
    input.courierless && hasCourierlessActivity(input.courierless) ? [courierlessLines(input.courierless, input.products, t, handover)] : [];
  const sections = [...groups, ...own];
  return [
    ...headerLines(input, t),
    TELEGRAM_LINE,
    ...sections.flatMap((section) => [...section, TELEGRAM_LINE]),
    `🧾 ${t("Jami")} · ${t(`${input.couriers.length} ta kuryer`)}`,
    ...figureLines(input.totals, input.products, t, addressLayoutOf(input.totals), handover),
  ].join("\n");
}

/** Bitta viloyat — o'sha viloyat guruhiga yuborish uchun: sarlavha va shu viloyat bo'limi. */
export function regionTelegram(input: SheetTelegramInput, region: RegionGroup): string {
  const t = input.t ?? same;
  return [...headerLines(input, t), TELEGRAM_LINE, ...regionLines(region, input, t)].join("\n");
}
