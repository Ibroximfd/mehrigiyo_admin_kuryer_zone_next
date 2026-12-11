"use client";

import { Building2, ChevronDown, Hourglass, Info, PackageOpen, Table, TriangleAlert } from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useMemo, useState } from "react";

import { KeyFigures } from "@/components/kit/key-figures";
import { EmptyView } from "@/components/kit/state-views";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { TrackedProduct } from "@/features/catalog/types";
import { useTrackedProducts } from "@/features/catalog/use-tracked-products";
import type { ChiefMe } from "@/features/chief/types";
import { CourierDocumentDialog } from "@/features/sklad/components/courier-document-dialog";
import { LoadRequestsPanel } from "@/features/sklad/components/load-requests-panel";
import type { ChiefSklad, CourierStock } from "@/features/sklad/types";
import { useChiefSklad } from "@/features/sklad/use-chief-sklad";
import { useLoadRequests } from "@/features/sklad/use-load-requests";
import { BranchTabs } from "@/features/sales-branches/components/branch-tabs";
import { useBranchFilter } from "@/features/sales-branches/use-sales-branches";
import { NotSplitNote } from "@/features/sales-centers/components/not-split-note";
import { groupThousands, todayIso } from "@/lib/format";
import type { LogisticsRef } from "@/lib/logistics";
import { cn } from "@/lib/utils";

import { addressLayoutOf } from "../addresses";
import { cashWritable, feeDeduction, feeHint, hasCardColumn, sheetMoney } from "../cash-view";
import type { FeeDeduction } from "../cash-view";
import { cellText, filledCells, fullDate, moneyText, shortDate } from "../display";
import { isEmptyFilialSheet, ownFilialCash, toFilialSheet } from "../filial-view";
import { idleCouriers, sheetColumns } from "../issue";
import { isSingleDay } from "../period";
import type { SheetRange } from "../period";
import type { RegionGroup } from "../regions";
import { DEFAULT_SHEET_VIEW, SHEET_VIEWS, sinceDebtText, wantsSinceSettlement } from "../since-settlement";
import { cellOf } from "../types";
import type { CourierRef, IssuePlan, SalesSheet, SheetPending, SheetProduct } from "../types";
import { useIssuePlan, useSalesSheet } from "../use-sales-sheet";
import { useSheetPeriod } from "../use-sheet-period";
import { useSheetRegions } from "../use-sheet-regions";
import { CashReceiptDialog } from "./cash-receipt-dialog";
import { ReassignedAwaySection } from "./reassigned-away-section";
import { FilialContext, SalesSheetGrid, SharedMoneyContext } from "./sales-sheet-grid";
import type { FilialScope, ReturnMode, SheetActions } from "./sales-sheet-grid";
import { SheetExcelButton } from "./sheet-excel-button";
import { SheetPeriodBar } from "./sheet-period-bar";
import { SheetQueryState } from "./sheet-query-state";
import { SheetTelegramButton } from "./sheet-telegram-button";
import { SheetViewToggle } from "./sheet-view-toggle";

type ReadySklad = Extract<ChiefSklad, { kind: "ready" }>;

/** Bugun ochiq jadvalning qo'shimchalari: berish rejasi va sklad (kuryerga berish / qabul / tuzatish). */
export type TodayData = {
  plan: IssuePlan | null;
  /** `null` — sklad biriktirilmagan yoki hali yuklanmagan: hujjat tugmalari chiqmaydi. */
  sklad: ReadySklad | null;
};

/**
 * «Sotuv jadvali» — bosh kuryerning yagona ish joyi (hujjat 83 §1–§4, 85 §2;
 * egasi, 2026-11-20): «Pul olish» va «Berish rejasi» tablari shu jadvalga
 * qo'shildi. Davr URLda, sukut — bugun. Bugun ochiq bo'lsa — har kuryerda
 * «Berish kerak» va berish / qabul / tuzatish, kirim so'rovlari, ombor
 * yetishmovchiligi; jadval o'zi yangilanib turadi. Kuryerlar viloyat bo'yicha
 * guruhlanadi (`useSheetRegions`); Telegram matni sarlavhasi — filial nomi.
 *
 * Filial (136-javob; egasi, 2026-12-11) — jadval ustidagi tugmalar (`BranchTabs`): filial
 * tanlansa davr, jadval, Telegram matni va Excel shu filial bo'yicha, sonlarni server bo'ladi
 * (`sales_filial`). Ustunlar — faqat shu filial mahsulotlari, kuryerlar — faqat shu filialga
 * aloqasi borlari (`filial-view.ts`). Pul (234-A): javobda `cash_logistics` bo'lsa hamma pul
 * shu filialniki — xizmat, skidka, Click va «Oldim» shu filialga yoziladi; bo'lmasa (bitta
 * markaz, kesimdan oldin, kesim o'chiq) pul filialga bo'linmaydi va jadval faqat ko'rish uchun
 * (aks holda umumiy pul bir filial sonlari yonida yozilardi). Mol berish — doim «Hammasi»da.
 *
 * «Hammasi»da ustunlar (egasi, 2026-12-04) — nazoratdagi hamma mahsulot, har davrda bir xil
 * (`sheetColumns`): sotuvsiz kunda ham jadval nol ustunlar bilan chiziladi; bo'sh holat
 * faqat kuryer ham, mahsulot ham yo'q bo'lsa.
 */
export function SalesSheetView({ me }: { me: ChiefMe }) {
  const controls = useSheetPeriod();
  const filter = useBranchFilter();
  const { salesFilial } = filter;
  const filtered = salesFilial !== null || filter.waiting;
  // 215: bugun ochiq bo'lsa sukut — kuryerning oxirgi «Oldim»idan beri; «Faqat bugun» — avvalgi kunlik jadval.
  // Filial tanlanganda ham (234-A §3.3) — blok shu filialning oxirgi «Oldim»idan beri.
  const [view, setView] = useQueryState("v", parseAsStringLiteral(SHEET_VIEWS).withDefault(DEFAULT_SHEET_VIEW));
  const todayDay = controls.period === "day" && controls.isToday;
  const sinceSettlement = wantsSinceSettlement({ view, isToday: todayDay });
  const sheet = useSalesSheet(controls.range, salesFilial, sinceSettlement, !filter.waiting);
  const shown = useMemo(() => (sheet.data && filtered ? toFilialSheet(sheet.data) : null), [sheet.data, filtered]);
  const shownSheet = shown?.sheet ?? sheet.data;
  const regions = useSheetRegions(shownSheet);
  const today = todayIso();
  const isToday = isSingleDay(controls.range) && controls.range.dateFrom === today && !filtered;
  const plan = useIssuePlan(today, isToday);
  const sklad = useChiefSklad(isToday);
  const todayData: TodayData | null = isToday ? { plan: plan.data ?? null, sklad: sklad.data?.kind === "ready" ? sklad.data : null } : null;
  const catalog = useTrackedProducts().products;

  return (
    <div className="flex flex-col gap-4">
      <SheetPeriodBar
        controls={controls}
        dayExtra={todayDay ? <SheetViewToggle value={view} onChange={(next) => void setView(next === DEFAULT_SHEET_VIEW ? null : next)} /> : null}
      >
        <SheetTelegramButton
          sheet={shownSheet}
          regions={regions}
          range={controls.range}
          title={me.filial?.name || me.seat.fullName}
          filial={filter.name}
        />
        {/* Excel ochiq turgan davr VA filial bilan — fayl serverda yasaladi. */}
        <SheetExcelButton range={controls.range} salesFilial={salesFilial} disabled={filter.waiting} />
      </SheetPeriodBar>
      <BranchTabs filter={filter} />
      {/* Filial tanlangan-u, tarkibi yuklanmadi — sonlarsiz: tepadagi «Qayta urinish» hal qiladi. */}
      {filter.failed && filter.waiting ? null : (
        <SheetQueryState
          query={sheet}
          deniedTitle="Sotuv jadvali sizga ochilmagan"
          missingTitle="Sotuv jadvali — server hali chiqarmagan"
          skeleton={<SheetSkeleton />}
        >
          {(data) =>
            shown ? (
              isEmptyFilialSheet(shown.sheet) ? (
                <EmptyView
                  Icon={Building2}
                  title="Bu davrda shu filialda sotuv yo'q"
                  description="Tanlangan filialning yetkazilgan zakazi yo'q. Boshqa kunni yoki boshqa filialni tanlang."
                  action={
                    <Button variant="outline" onClick={() => filter.setBranch(null)}>
                      Hamma filialni ko&apos;rish
                    </Button>
                  }
                  className="border-line bg-surface rounded-2xl border"
                />
              ) : (
                <SalesSheetBody
                  sheet={shown.sheet}
                  range={controls.range}
                  regions={regions}
                  onOpenDay={controls.setDay}
                  canAccept
                  catalog={catalog}
                  filial={{ salesFilial, hiddenCouriers: shown.hiddenCouriers }}
                />
              )
            ) : data.couriers.length === 0 &&
            (todayData === null || idleCouriers(todayData.plan, data, ownCouriers(todayData.sklad)).length === 0) &&
            columnsOf(data, catalog, todayData).length === 0 ? (
              <EmptyView
                Icon={Table}
                title="Bu davrda sotuv yo'q"
                description="Kuryerlarga mol berilmagan va yetkazilgan zakaz yo'q. Boshqa kunni yoki kengroq oraliqni tanlang."
                action={
                  controls.period === "day" ? (
                    <Button variant="outline" onClick={() => controls.shiftDay(-1)}>
                      Oldingi kunni ko&apos;rish
                    </Button>
                  ) : undefined
                }
                className="border-line bg-surface rounded-2xl border"
              />
            ) : (
              <SalesSheetBody
                sheet={data}
                range={controls.range}
                regions={regions}
                onOpenDay={controls.setDay}
                canAccept
                today={todayData}
                catalog={catalog}
              />
            )
          }
        </SheetQueryState>
      )}
    </div>
  );
}

/** Ochiq oyna: kuryerdan qabul / tuzatish yoki «Oldim». Berish — jadval qatorida, oynasiz. */
type OpenDialog = { kind: "document"; mode: ReturnMode; courier: CourierRef } | { kind: "receipt"; courier: CourierRef };

/**
 * Tayyor holat: asosiy raqamlar, ogohlantirishlar, kirim so'rovlari, jadval va
 * qatorlar izohi; oynalar shu yerda (kuryer qatoridan ochiladi). `today: null`
 * — o'tgan kun yoki oraliq: berish va sklad amallari yo'q, pul amallari faqat
 * bitta kun ochiq bo'lsa (`canAccept` — «Oldim»; filial tanlanganda — pul shu filialniki
 * bo'lsagina, 234-A). `catalog` — nazoratdagi mahsulotlar
 * (`null` — katalog yopiq: ustunlar faqat javobdan, bugun — reja va sklad bilan).
 */
export function SalesSheetBody({
  sheet,
  range,
  regions = null,
  onOpenDay,
  canAccept = false,
  today = null,
  filial = null,
  catalog = null,
}: {
  sheet: SalesSheet;
  range: SheetRange;
  regions?: readonly RegionGroup[] | null;
  onOpenDay: (day: string) => void;
  canAccept?: boolean;
  today?: TodayData | null;
  /**
   * Filial tanlangan — `sheet` shu filialniki (`toFilialSheet`): mol berish yo'q; pul amallari
   * faqat pul shu filialniki bo'lsa (`ownFilialCash`, 234-A), aks holda faqat ko'rish.
   */
  filial?: FilialScope | null;
  catalog?: readonly TrackedProduct[] | null;
}) {
  const [open, setOpen] = useState<OpenDialog | null>(null);
  const close = () => setOpen(null);
  // 234-A §3.1: filialda pul shu filialniki bo'lsa — yozuvlar shu filialga; bo'lmasa pul umumiy, faqat ko'rish.
  const ownCash = filial ? ownFilialCash(sheet) : null;
  const shared = filial !== null && ownCash === null;
  const sklad = today?.sklad ?? null;
  // Mol shu ombordan beriladi: rejadagi ombor, bo'lmasa skladning asosiy ombori.
  const locationId = today?.plan?.store.locationId ?? sklad?.store?.id ?? null;
  const actions: SheetActions = {
    canAccept,
    onReceipt: (courier) => setOpen({ kind: "receipt", courier }),
    cashLogistics: ownCash,
    today: today
      ? {
          plan: today.plan,
          source: sklad?.canWrite && locationId !== null ? { locationId, stock: sklad.stock, catalog: catalog ?? [] } : null,
          couriers: ownCouriers(sklad),
          onDocument: (mode, courier) => setOpen({ kind: "document", mode, courier }),
        }
      : null,
  };
  // Hamma mahsulot ustuni (nol ham); bugun — «Berish kerak» har doim ochiq, reja va sklad mahsulotlari ham.
  const gridSheet = { ...sheet, products: filial ? filialColumns(sheet, catalog) : columnsOf(sheet, catalog, today) };
  const money = sheetMoney(sheet.totals);
  const fee = feeDeduction(money);
  const withCard = hasCardColumn(sheet.totals);
  // 215: «Oldim»dan beri — plitalar `totals.since_settlement` dan; blok kelmasa «—». «Topshirdi» — bugungi.
  const since = sheet.sinceMode ? { block: sheet.totals.sinceSettlement ?? null } : null;
  const sinceHint = "«Oldim»dan beri";
  // Filialda pul bo'linmagan (234-A, `cash_logistics: null`): blokdagi pul ham umumiy — filialniki deb yozilmaydi.
  const sinceMoneyHint = shared ? "umumiy" : sinceHint;
  return (
    <>
      <KeyFigures
        className={withCard ? "sm:grid-cols-4 xl:grid-cols-7" : "sm:grid-cols-3 xl:grid-cols-6"}
        items={[
          since
            ? { label: "Umumiy sotuv", value: moneyText(since.block?.salesAmount ?? null), hint: sinceHint }
            : { label: "Umumiy sotuv", value: moneyText(money.sales), hint: "sovg'a qo'shilmaydi" },
          // Javob 193: tizimdagi onlaynga eshikdagi QR (Payme/Click) ham kiradi.
          since
            ? { label: "Click / onlayn", value: moneyText(since.block?.onlineAmount ?? null), hint: sinceMoneyHint }
            : { label: "Click / onlayn", value: moneyText(money.online), hint: shared ? "tizimda (QR, ilova)" : "qo'lda + tizimda (QR, ilova)" },
          // Javob 176: kuryer eshikda belgilagan karta — pul bosh kuryer kartasida, kuryer topshiradigan pulga kirmaydi.
          ...(withCard
            ? [
                since
                  ? { label: "Karta", value: moneyText(since.block?.cardAmount ?? null), hint: sinceHint }
                  : { label: "Karta", value: moneyText(money.card), hint: "bosh kuryer kartasiga" },
              ]
            : []),
          since
            ? { label: "Skidka", value: moneyText(since.block?.discountAmount ?? null), hint: sinceMoneyHint }
            : { label: "Skidka", value: moneyText(money.discount), hint: shared ? "umumiy" : "qo'lda + ball" },
          // Filial filtrida `cash_logistics` yo'q bo'lsa skidka, xizmat haqi, topshiriq va qarz umumiy (232-F §2); bor bo'lsa — filialniki (234-A).
          // Hujjat 155: xizmat topshiradigan puldan ayiriladi — qanchasi ayirilganini server aytadi.
          since
            ? { label: "Kuryer xizmati", value: moneyText(since.block?.feeAmount ?? null), hint: sinceMoneyHint }
            : { label: "Kuryer xizmati", value: moneyText(money.fee), hint: shared ? "umumiy" : feeHint(fee) },
          since
            ? { label: "Topshirishi kerak", value: moneyText(since.block?.handoverDue ?? null), hint: shared ? "umumiy" : sinceDebtText(since.block?.debt ?? null) }
            : { label: "Topshirishi kerak", value: moneyText(money.due), hint: shared ? "umumiy" : "kuryerlar topshiradigan pul" },
          {
            label: "Topshirdi",
            value: moneyText(money.received),
            hint: shared ? "umumiy" : money.debt !== null && money.debt > 0 ? `qoldi ${groupThousands(money.debt)}` : "kuryerlardan olingan",
            tone: !shared && money.debt !== null && money.debt > 0 ? "warn" : "default",
          },
        ]}
      />
      <CashSinceNote sheet={sheet} range={range} />
      {sheet.sinceMode ? <SinceSettlementNote scope={filial === null ? "all" : shared ? "shared" : "own"} /> : null}
      <PendingNote sheet={sheet} />
      {today?.plan ? <ShortageNote plan={today.plan} /> : null}
      {sklad ? <LoadRequestsSection /> : null}
      {filial ? (
        ownCash ? (
          <NotSplitNote
            split="sotuv, sovg'a, onlayn pul, karta, skidka, kuryer xizmati, pul topshirig'i, qarz va «Oldim», manzillar. Xizmat, skidka, Click va «Oldim» shu filialga yoziladi."
            common="sklad qoldig'i (berilgan, qolgan). Mol berish — «Hammasi» ko'rinishida."
          >
            <FilialNoteExtra hiddenCouriers={filial.hiddenCouriers} />
          </NotSplitNote>
        ) : (
          <NotSplitNote
            split="sotuv, sovg'a, zakazlardagi onlayn pul va karta, manzillar."
            common="skidka, kuryer xizmati, pul topshirig'i va qarz — ular hozircha hamma filial uchun birga. Mol berish, pul yozish va «Oldim» — «Hammasi» ko'rinishida."
          >
            <FilialNoteExtra hiddenCouriers={filial.hiddenCouriers} />
          </NotSplitNote>
        )
      ) : null}
      {/* Daftar (sklad) filialga bo'linmaydi — filial filtrida solishtirish yolg'on farq ko'rsatardi. */}
      {filial ? null : <ChecksNote sheet={sheet} />}
      <FilialContext value={filial}>
        <SharedMoneyContext value={shared}>
          <SalesSheetGrid sheet={gridSheet} range={range} regions={regions} onOpenDay={onOpenDay} actions={shared ? null : actions} />
        </SharedMoneyContext>
      </FilialContext>
      {sheet.reassignedAway ? <ReassignedAwaySection away={sheet.reassignedAway} multiDay={!isSingleDay(range)} /> : null}
      <SheetLegend
        today={today !== null}
        addressesOnPress={sheet.addressesOnPress}
        addressSplit={addressLayoutOf(sheet.totals).split}
        fee={fee.kind}
        card={withCard}
        common={shared}
      />
      {open?.kind === "receipt" ? (
        <ReceiptDialog sheet={sheet} courier={open.courier} date={range.dateFrom} canAccept={canAccept} fixed={ownCash} onClose={close} />
      ) : null}
      {open?.kind === "document" && sklad ? (
        <CourierDocumentDialog
          key={`${open.mode}-${open.courier.id}`}
          mode={open.mode}
          courier={courierStock(sklad, open.courier)}
          stock={sklad.stock}
          catalog={catalog}
          store={sklad.store}
          onClose={close}
        />
      ) : null}
    </>
  );
}

/** Jadval ustunlari: katalog ∪ javob; bugun — rejadagi va skladdagi mahsulotlar ham (`sheetColumns`). */
function columnsOf(sheet: SalesSheet, catalog: readonly TrackedProduct[] | null, today: TodayData | null): SheetProduct[] {
  const sources = today ? { plan: today.plan, items: today.sklad?.stock.map((row) => row.item) ?? [] } : null;
  return sheetColumns(sheet.products, catalog, sources);
}

/** Filial ustunlari: faqat `sheet.products` (shu filialniki), tartib — hamma ekrandagi yagona tartib. */
function filialColumns(sheet: SalesSheet, catalog: readonly TrackedProduct[] | null): SheetProduct[] {
  const own = new Set(sheet.products.map((product) => product.id));
  return columnsOf(sheet, catalog, null).filter((product) => own.has(product.id));
}

/** Bosh kuryerning o'z kuryerlari (`sklad/couriers`) — sklad yuklanmagan bo'lsa bo'sh. */
function ownCouriers(sklad: ReadySklad | null): CourierRef[] {
  return sklad ? sklad.couriers.map((row) => ({ id: row.courier.id, fullName: row.courier.fullName })) : [];
}

/** Kuryer skladi — sklad ro'yxatida bo'lmasa (qo'lida hech narsa yo'q) bo'sh holda. */
function courierStock(sklad: ReadySklad, courier: CourierRef): CourierStock {
  return sklad.couriers.find((row) => row.courier.id === courier.id) ?? { courier: { ...courier, onShift: false }, onHand: 0, items: [] };
}

/**
 * «Oldim» oynasi — kuryerning joriy raqamlari jadvaldan: yozuv bekor qilinsa yangi raqamlar bilan qayta chiziladi.
 * `fixed` — filial tanlangan jadval (234-A): pul shu filialdan olinadi.
 */
function ReceiptDialog({
  sheet,
  courier,
  date,
  canAccept,
  fixed,
  onClose,
}: {
  sheet: SalesSheet;
  courier: CourierRef;
  date: string;
  canAccept: boolean;
  fixed: LogisticsRef | null;
  onClose: () => void;
}) {
  const cash = sheet.couriers.find((row) => row.courier.id === courier.id)?.cash ?? null;
  if (!cash) return null;
  return <CashReceiptDialog courier={courier} date={date} cash={cash} canAccept={canAccept} fixed={fixed} onClose={onClose} />;
}

/** Filial izohining qo'shimcha qatori: aloqasi yo'q, chizilmagan kuryerlar soni (eski server). */
function FilialNoteExtra({ hiddenCouriers }: { hiddenCouriers: number }) {
  if (hiddenCouriers === 0) return null;
  return <span className="block">{`Bu filial bo'yicha harakati yo'q kuryerlar ko'rsatilmadi: ${hiddenCouriers} ta`}</span>;
}

/**
 * Kuryer «yetkazdim» bosgan, logist hali tasdiqlamagan sotuv (97 §3). Egasi
 * (2026-11-20, hujjat 101 §6): bosh kuryerda hech narsa tasdiqni kutmaydi —
 * sotuv va pul darhol hisoblanadi. Manzil soni ham (21.11, hujjat 108) sukut 1
 * bilan darhol kiradi, logist tasdig'ida aniqlashadi; borganda atkaz manzili
 * esa logist qaroriga bog'liq — tasdiqdan keyin. Server biror qismni hali
 * kiritmagan bo'lsa (`moneyIncluded` / `addressesIncluded: false`) — shuni ochiq
 * aytadi, raqamlar mos kelmayotgandek ko'rinmasin.
 */
function PendingNote({ sheet }: { sheet: SalesSheet }) {
  const pending = sheet.pending;
  if (!pending) return null;
  const waitingAddresses = pending.addresses > 0 || pending.refusedAddresses > 0;
  return (
    <div role="status" className="bg-info-soft text-ink flex items-start gap-2 rounded-2xl px-4 py-3 text-dense">
      <Hourglass aria-hidden className="text-info mt-0.5 size-4 shrink-0" />
      <p>
        {pending.salesAmount > 0 ? (
          <span className="font-semibold">{`Logist hali tasdiqlamagan sotuv: ${moneyText(pending.salesAmount)}`}</span>
        ) : (
          <span className="font-semibold">Logist tasdig&apos;ini kutayotgan manzillar bor</span>
        )}
        {pending.cashAmount > 0 ? (
          <>
            {" · "}
            <span>{`shundan naqd ${moneyText(pending.cashAmount)}`}</span>
          </>
        ) : null}
        {pending.cardAmount > 0 ? (
          <>
            {" · "}
            <span>{`karta ${moneyText(pending.cardAmount)}`}</span>
          </>
        ) : null}
        {waitingAddresses ? (
          <span className="block text-meta">
            {pending.addressesIncluded
              ? `Tasdiqlanmagan: ${pending.addresses} ta yetkazilgan manzil (soniga kirgan), ${pending.refusedAddresses} ta borganda atkaz`
              : `Kutilmoqda: ${pending.addresses} ta yetkazilgan manzil, ${pending.refusedAddresses} ta borganda atkaz`}
          </span>
        ) : null}
        <span className="text-ink-muted block text-meta">{pendingExplanation(pending)}</span>
      </p>
    </div>
  );
}

function pendingExplanation(pending: SheetPending): string {
  if (!pending.moneyIncluded) {
    return "Sotilgan sonlarga kuryer «yetkazdim» bosgan kuni kirdi. Pul — server yangilanmaguncha logist tasdiqlagandan keyin «Topshirishi kerak»ga qo'shiladi.";
  }
  return pending.addressesIncluded
    ? "Sotuv, pul va manzil soni kuryer «yetkazdim» bosgan zahoti hisoblangan — manzil soni logist tasdig'ida aniqlashadi. Borganda atkaz — logist tasdiqlagandan keyin qo'shiladi."
    : "Sotuv va pul kuryer «yetkazdim» bosgan zahoti hisoblangan. Manzil soni va borganda atkaz — logist tasdiqlagandan keyin qo'shiladi.";
}

/** Pul zanjiri boshidan oldingi kun (javob 104: toza boshlash 21.11) — pul yozilmaydi, buni ochiq aytamiz. */
/**
 * «Oldim»dan beri ko'rinishi izohi (215 §1, §5): qaysi ustun yig'iladi, qaysi biri
 * bugungi. Qo'lda yoziladigan maydonlar baribir bugungi yozuvni tahrirlaydi.
 */
/**
 * «Oldim»dan beri izohi (215). Filial tanlanganda (234-A §3.3): pul filialniki — blok shu
 * filialning oxirgi «Oldim»idan; pul bo'linmagan — blokdagi pul «umumiy», filialniki emas.
 */
const SINCE_NOTES = {
  all: "Sotilgan, Sovg'a va pul — har kuryerning oxirgi «Oldim»idan hozirgacha, kunlar kesib o'tiladi. Berilgan, Qolgan va Berish kerak — bugungi. Click, skidka va xizmat maydonlari bugungi yozuvni o'zgartiradi. Bitta kunning o'zi — «Faqat bugun».",
  own: "Sotilgan, Sovg'a va pul — har kuryerning shu filialdagi oxirgi «Oldim»idan hozirgacha, kunlar kesib o'tiladi. Click, skidka va xizmat maydonlari bugungi yozuvni o'zgartiradi. Bitta kunning o'zi — «Faqat bugun».",
  shared:
    "Sotilgan va Sovg'a — har kuryerning oxirgi «Oldim»idan hozirgacha, kunlar kesib o'tiladi. Pul bu filialga bo'linmagan: «umumiy» deb yozilgani hamma filial uchun birga. Bitta kunning o'zi — «Faqat bugun».",
} as const;

function SinceSettlementNote({ scope }: { scope: keyof typeof SINCE_NOTES }) {
  return (
    <p role="status" className="bg-brand-soft text-brand flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-meta">
      <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <span>{SINCE_NOTES[scope]}</span>
    </p>
  );
}

function CashSinceNote({ sheet, range }: { sheet: SalesSheet; range: SheetRange }) {
  const since = sheet.totals.cash?.since ?? null;
  if (!isSingleDay(range) || cashWritable(range.dateFrom, since) || since === null) return null;
  return (
    <p role="status" className="bg-subtle text-ink-muted flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-meta">
      <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <span>{`Pul hisobi ${fullDate(since)} dan yangidan boshlangan — bu kunga Click, skidka va «Oldim» yozilmaydi.`}</span>
    </p>
  );
}

/** Omboringizda yetmaydi (`store.shortage`, §4): uch son ham serverdan — logistdan mol so'rash vaqti. */
function ShortageNote({ plan }: { plan: IssuePlan }) {
  const short = filledCells(plan.store.shortage, plan.products);
  if (short.length === 0) return null;
  return (
    <div role="status" className="border-warn bg-warn-soft text-warn flex items-start gap-2 rounded-2xl border px-4 py-3 text-dense">
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">
        <p className="font-bold">Omboringizda yetmaydi — logistdan mol so&apos;rang</p>
        <ul className="mt-1 flex flex-col gap-0.5">
          {short.map(({ product, cell }) => (
            <li key={product.id}>
              <span className="font-semibold" data-no-translit>
                {product.name}
              </span>
              {` — ${cellText(cellOf(plan.store.toIssue, product.id), product)} berish kerak, omboringizda ${cellText(cellOf(plan.store.onHand, product.id), product)}, ${cellText(cell, product)} yetmaydi`}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/**
 * Kuryerlar ilovadan so'ragan mol (sklad hujjati 2026-11-03 §4) — «Kuryerlar
 * ombori» tabi olib tashlangach shu yerda. Kutilayotgani bo'lsa ochiq turadi.
 */
function LoadRequestsSection() {
  const pending = useLoadRequests("pending").data?.length ?? 0;
  const [expanded, setExpanded] = useState<boolean | null>(null);
  const shown = expanded ?? pending > 0;
  return (
    <section aria-label="Kuryerlarning mol so'rovlari" className="border-line bg-surface rounded-2xl border">
      <button
        type="button"
        aria-expanded={shown}
        onClick={() => setExpanded(!shown)}
        className="hover:bg-subtle flex w-full items-center gap-2 rounded-2xl px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45"
      >
        <PackageOpen aria-hidden className="text-ink-muted size-4 shrink-0" />
        <span className="text-ink text-body font-semibold">Kuryerlarning mol so&apos;rovlari</span>
        {pending > 0 ? (
          <span className="bg-brand text-brand-ink rounded-full px-2 text-fine font-semibold">{`${pending} ta kutilmoqda`}</span>
        ) : (
          <span className="text-ink-faint text-meta">kutilayotgani yo&apos;q</span>
        )}
        <ChevronDown aria-hidden className={cn("text-ink-muted ml-auto size-4 transition-transform", shown && "rotate-180")} />
      </button>
      {shown ? (
        <div className="border-line border-t px-4 py-3">
          <LoadRequestsPanel />
        </div>
      ) : null}
    </section>
  );
}

/**
 * Daftar ≠ zakazlar (`checks[]`, §2.10). Odatda chiqmaydi: daftar va zakaz
 * sotuvi bitta hodisadan yoziladi. Chiqsa — farq ochiq ko'rsatiladi, jadval
 * raqami o'zgartirilmaydi.
 */
function ChecksNote({ sheet }: { sheet: SalesSheet }) {
  if (sheet.checks.length === 0) return null;
  const courierName = (id: number | null) => sheet.couriers.find((row) => row.courier.id === id)?.courier.fullName ?? "—";
  const productOf = (id: number | null) => sheet.products.find((product) => product.id === id);
  return (
    <section role="status" aria-label="Daftar va zakazlar farqi" className="border-warn bg-warn-soft flex items-start gap-2 rounded-2xl border px-4 py-3">
      <TriangleAlert aria-hidden className="text-warn mt-0.5 size-4 shrink-0" />
      <div className="text-ink min-w-0 text-dense">
        <p className="font-semibold">{`Sklad daftari zakazlardagi sotuvdan farq qiladi — ${sheet.checks.length} ta qator`}</p>
        <p className="text-ink-muted mt-0.5 text-meta">Jadval raqamlari daftar bo&apos;yicha. Sabab odatda — qo&apos;lda tuzatish; farqni bosh logist bilan tekshiring.</p>
        <ul className="mt-2 flex flex-col gap-1">
          {sheet.checks.map((check) => {
            const product = productOf(check.productId);
            return (
              <li key={`${check.date}-${check.courierId}-${check.flow}-${check.productId}`}>
                <span className="tabular">{shortDate(check.date)}</span>
                {" · "}
                <span data-no-translit>{courierName(check.courierId)}</span>
                {check.flow === "gift" ? " · Sovg'a · " : " · Sotilgan · "}
                <span className="font-semibold" data-no-translit>
                  {product?.name ?? "—"}
                </span>
                {`: daftarda ${cellText(check.ledger, product)}, zakazlarda ${cellText(check.orders, product)}`}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** «Topshirishi kerak» formulasi — xizmat haqi qanchasi ayirilganiga qarab (hujjat 155, `feeDeduction`). */
const DUE_FORMULA: Record<FeeDeduction["kind"], string> = {
  full: " = umumiy summa − Click − skidka − kuryer xizmati + o'tgan qarz",
  partial: " = umumiy summa − Click − skidka − kuryer xizmati + o'tgan qarz; davrdagi ayrim kunlar xizmati ayirilmagan",
  none: " = umumiy summa − Click − skidka + o'tgan qarz",
};

/** Karta ustuni bilan (javob 176): karta ham ayiriladi — u bosh kuryer kartasiga tushgan. Matn butun ibora — DOM tarjimasi uchun. */
const DUE_FORMULA_CARD: Record<FeeDeduction["kind"], string> = {
  full: " = umumiy summa − Click − karta − skidka − kuryer xizmati + o'tgan qarz",
  partial: " = umumiy summa − Click − karta − skidka − kuryer xizmati + o'tgan qarz; davrdagi ayrim kunlar xizmati ayirilmagan",
  none: " = umumiy summa − Click − karta − skidka + o'tgan qarz",
};

/** Qatorlar va ustunlar ma'nosi — rang yagona signal bo'lmasin. */
function SheetLegend({
  today,
  addressesOnPress,
  addressSplit,
  fee,
  card,
  common,
}: {
  today: boolean;
  addressesOnPress: boolean;
  /** Manzillar logistdagidek to'rtga bo'lingan (149-javob Q2). */
  addressSplit: boolean;
  fee: FeeDeduction["kind"];
  /** «Karta» ustuni bor (hujjat 175). */
  card: boolean;
  /** Filial tanlangan: topshiriladigan pul filialga bo'linmaydi. */
  common: boolean;
}) {
  return (
    <ul className="text-ink-muted flex flex-col gap-x-6 gap-y-1 text-meta lg:flex-row lg:flex-wrap">
      <li>
        <strong className="text-ink font-semibold">Berilgan</strong>
        <span> = davr boshidagi qoldiq + davrda berilgan − kuryerdan qaytarilgan ± tuzatish (katak ustida — tafsiloti)</span>
      </li>
      <li>
        <strong className="text-ok font-semibold">Sotilgan</strong>
        <span> — kuryer ilovada «yetkazdim» qilgan zakazlardan, o&apos;zi yoziladi</span>
      </li>
      <li>
        <strong className="text-gold font-semibold">Sovg&apos;a</strong>
        <span> — sovg&apos;a qilib berilgan; pulga qo&apos;shilmaydi</span>
      </li>
      <li>
        <strong className="text-danger font-semibold">Qolgan</strong>
        <span> = berilgan − sotilgan − sovg&apos;a; ertangi kunga o&apos;zi o&apos;tadi</span>
      </li>
      {today ? (
        <li>
          <strong className="text-brand font-semibold">Berish kerak</strong>
          <span> = zakazlarga kerak − qo&apos;lida; sonni o&apos;zgartirsa bo&apos;ladi, «Berish» bosilsa darhol beriladi</span>
        </li>
      ) : null}
      {addressSplit ? (
        <li>
          <strong className="text-ink font-semibold">Yetkazildi / qo&apos;shimcha manzil / borganda atkaz</strong>
          <span>
            {" — logistdagidek: yetkazildi — zakaz soni (har zakaz 1), qo'shimcha — zakazdagi ortiqcha va logist yozgan manzillar, borganda atkaz — atkaz zakazlar; jami manzil — uchalasi"}
          </span>
          {addressesOnPress ? <span>{"; «tasdiqlanmagan» — kuryer bosgan, logist hali tasdiqlamagan"}</span> : null}
        </li>
      ) : (
        <li>
          <strong className="text-ink font-semibold">Manzil soni / borganda atkaz</strong>
          <span>
            {addressesOnPress
              ? " — manzil kuryer «yetkazdim» bosgan zahoti 1 bo'lib qo'shiladi, logist tasdiqlaganda o'z soniga almashadi; borganda atkaz — logist tasdiqlagandan keyin"
              : " — logist tasdiqlagandan keyin qo'shiladi; sotuv va pul — kuryer «yetkazdim» bosgan zahoti"}
          </span>
        </li>
      )}
      <li>
        <strong className="text-brand font-semibold">Topshirishi kerak</strong>
        <span>{common ? " — hamma filial uchun birga, filialga bo'linmaydi" : (card ? DUE_FORMULA_CARD : DUE_FORMULA)[fee]}</span>
      </li>
      {card ? (
        <li>
          <strong className="text-ink font-semibold">Karta</strong>
          <span> — kuryer eshikda belgilagan kartaga o&apos;tkazma; pul bosh kuryer kartasiga tushadi, kuryer qarziga kirmaydi</span>
        </li>
      ) : null}
      <li>
        <strong className="text-ink font-semibold">Topshirdi</strong>
        <span> — «Oldim» bilan kuryerdan olingan; qolgani ertangi kunga qarz bo&apos;lib o&apos;tadi</span>
      </li>
    </ul>
  );
}

function SheetSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-label="Yuklanmoqda">
      <Skeleton className="h-24 rounded-2xl" />
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
}
