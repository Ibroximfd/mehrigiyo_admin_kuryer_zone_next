"use client";

import { ChevronRight, CircleCheck, CircleX, Inbox, MapPin } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { countText, moneyText } from "../display";
import { DRILL_LABELS } from "../links";
import type { DrillKind } from "../links";
import type { FilialAddresses, FilialMoney, FilialOrders } from "../types";

/*
 * Filial sonlari ikki xil vaqtga tegishli (187 §3): «Kelgan / Yetkazildi /
 * Atkaz» — tanlangan davr ichida, «Kuryerga berilmagan / Yo'lda / Jarayonda» —
 * hozir. Ekranda ikkisi alohida guruh: aralashsa son nimani anglatishi
 * tushunarsiz bo'ladi. Hamma son — serverniki, sayt qo'shmaydi.
 */

/** `kpi-tile` rang chizig'i va burchak tusi — `--t` token rangi. */
type Tone = "brand" | "ok" | "danger" | "warn" | "info";

const TONE_VAR: Record<Tone, React.CSSProperties> = {
  brand: { "--t": "var(--brand)" } as React.CSSProperties,
  ok: { "--t": "var(--ok)" } as React.CSSProperties,
  danger: { "--t": "var(--danger)" } as React.CSSProperties,
  warn: { "--t": "var(--warn)" } as React.CSSProperties,
  info: { "--t": "var(--info)" } as React.CSSProperties,
};

const TONE_TEXT: Record<Tone, string> = {
  brand: "text-brand",
  ok: "text-ok",
  danger: "text-danger",
  warn: "text-warn",
  info: "text-info",
};

const TONE_DOT: Record<Tone, string> = {
  brand: "bg-brand",
  ok: "bg-ok",
  danger: "bg-danger",
  warn: "bg-warn",
  info: "bg-info",
};

type PeriodTile = { kind: DrillKind; key: keyof FilialOrders; Icon: LucideIcon; tone: Tone };

const PERIOD_TILES: PeriodTile[] = [
  { kind: "received", key: "received", Icon: Inbox, tone: "brand" },
  { kind: "delivered", key: "delivered", Icon: CircleCheck, tone: "ok" },
  { kind: "refused", key: "refused", Icon: CircleX, tone: "danger" },
];

type NowChip = { kind: DrillKind; key: keyof FilialOrders; tone: Tone };

const NOW_CHIPS: NowChip[] = [
  { kind: "incoming", key: "incoming", tone: "warn" },
  { kind: "on_road", key: "onRoad", tone: "info" },
  { kind: "in_review", key: "inReview", tone: "brand" },
];

function GroupLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-ink-faint text-micro uppercase">{children}</p>;
}

/**
 * Zakazlar: davr natijasi (katta plitkalar) va hozirgi holat (ixcham
 * chiplar). Har son bosiladi — shu sonning zakazlari ochiladi; `onDrill`
 * berilmasa («Jami») — oddiy son.
 */
export function OrderOverview({
  orders,
  onDrill,
  className,
}: {
  orders: FilialOrders;
  onDrill?: (kind: DrillKind) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-col gap-2">
        <GroupLabel>Davr bo&apos;yicha</GroupLabel>
        <div className="grid grid-cols-3 gap-2">
          {PERIOD_TILES.map((tile) => (
            <PeriodTileView key={tile.kind} tile={tile} value={orders[tile.key]} onDrill={onDrill} />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <GroupLabel>Hozir</GroupLabel>
        <div className="flex flex-wrap items-center gap-2">
          {NOW_CHIPS.map((chip) => (
            <NowChipView key={chip.kind} chip={chip} value={orders[chip.key]} onDrill={onDrill} />
          ))}
          {orders.urgent !== null || orders.undelivered !== null ? (
            <div className="ml-auto flex flex-wrap items-baseline gap-x-4 gap-y-1">
              {/* Shoshilinch (197 H8) — hozir faol shoshilinchlar, server soni. Kalit kelmasa — chizilmaydi. */}
              {orders.urgent !== null ? (
                <p className="text-ink-muted flex items-baseline gap-1.5 text-meta">
                  <span>Shoshilinch (hozir)</span>
                  <span className={cn("tabular text-dense font-semibold", orders.urgent > 0 ? "text-danger" : "text-ink")}>
                    {countText(orders.urgent)}
                  </span>
                </p>
              ) : null}
              {/* Yo'lda qolganlar (190 §3) — server soni; ro'yxati «Zakazlar Excel» da. Kalit kelmasa — chizilmaydi. */}
              {orders.undelivered !== null ? (
                <p className="text-ink-muted flex items-baseline gap-1.5 text-meta">
                  <span>Yo&apos;lda qolganlar</span>
                  <span className="text-ink tabular text-dense font-semibold">{countText(orders.undelivered)}</span>
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function PeriodTileView({
  tile,
  value,
  onDrill,
}: {
  tile: PeriodTile;
  value: number | null;
  onDrill?: (kind: DrillKind) => void;
}) {
  const clickable = Boolean(onDrill) && value !== null;
  const body = (
    <>
      {/* Telefonda uchta plitka tor — belgi yashirinadi, nom kesilmaydi. */}
      <span className={cn("flex items-center gap-1.5 text-fine font-medium sm:text-meta", TONE_TEXT[tile.tone])}>
        <tile.Icon aria-hidden className="size-3.5 shrink-0 max-sm:hidden" />
        <span className="min-w-0 break-words">{DRILL_LABELS[tile.kind]}</span>
      </span>
      <span className="mt-1 flex items-end justify-between gap-1">
        <span className="text-ink tabular text-h1 leading-none">{countText(value)}</span>
        {clickable ? (
          <ChevronRight
            aria-hidden
            className="text-ink-faint group-hover:text-ink size-4 shrink-0 transition-transform group-hover:translate-x-0.5"
          />
        ) : null}
      </span>
    </>
  );
  const shell = "kpi-tile border-line bg-surface flex min-w-0 flex-col rounded-xl border px-2.5 py-2.5 sm:px-3";
  if (!clickable || !onDrill) {
    return (
      <div className={shell} style={TONE_VAR[tile.tone]}>
        {body}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onDrill(tile.kind)}
      aria-label={`${DRILL_LABELS[tile.kind]}: ${countText(value)} — zakazlarni ochish`}
      style={TONE_VAR[tile.tone]}
      className={cn(
        shell,
        "group hover:border-line-strong hover:shadow-e2 focus-visible:outline-brand text-left transition-[border-color,box-shadow] focus-visible:outline-2 focus-visible:outline-offset-2",
      )}
    >
      {body}
    </button>
  );
}

function NowChipView({ chip, value, onDrill }: { chip: NowChip; value: number | null; onDrill?: (kind: DrillKind) => void }) {
  const clickable = Boolean(onDrill) && value !== null;
  const body = (
    <>
      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", TONE_DOT[chip.tone])} />
      <span className="text-ink-muted">{DRILL_LABELS[chip.kind]}</span>
      <span className="text-ink tabular font-semibold">{countText(value)}</span>
    </>
  );
  const shell = "border-line bg-subtle inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-meta";
  if (!clickable || !onDrill) return <span className={shell}>{body}</span>;
  return (
    <button
      type="button"
      onClick={() => onDrill(chip.kind)}
      aria-label={`${DRILL_LABELS[chip.kind]}: ${countText(value)} — zakazlarni ochish`}
      className={cn(
        shell,
        "hover:border-line-strong hover:bg-surface focus-visible:outline-brand transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
      )}
    >
      {body}
    </button>
  );
}

/** Manzillar: jami va tarkibi (server sonlari, sayt qo'shmaydi). */
export function AddressLine({ addresses }: { addresses: FilialAddresses }) {
  return (
    <p className="text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-0.5 text-dense">
      <MapPin aria-hidden className="text-ink-faint size-4 shrink-0" />
      <span>Manzillar</span>
      <span className="text-ink tabular font-semibold">{countText(addresses.addressesTotal)}</span>
      <span className="text-ink-faint text-meta">
        <span>{`yetkazilgan ${countText(addresses.deliveredOrders)}`}</span>
        {" · "}
        <span>{`qo'shimcha ${countText(addresses.extraAddressesTotal)}`}</span>
        {" · "}
        <span>{`atkaz ${countText(addresses.refusedAddresses)}`}</span>
      </span>
    </p>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Pul
// ─────────────────────────────────────────────────────────────────────────────

export type ReceiptRow = {
  key: string;
  /** Oldingi qatorga nisbatan amal — chek kabi o'qiladi. */
  sign?: "+" | "−" | "=";
  label: string;
  hint?: string;
  value: number | null;
  /** Natija qatori — kattaroq, ustida chiziq. */
  total?: boolean;
  tone?: "ok" | "warn";
};

/**
 * Pul cheki: «Sotuv − Onlayn = Topshirish kerak …». Har qator — server soni;
 * belgilar faqat qatorlar orasidagi bog'lanishni ko'rsatadi, sayt hisoblamaydi.
 */
export function Receipt({ rows, footnotes }: { rows: ReceiptRow[]; footnotes?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <dl className="flex flex-col text-dense">
        {rows.map((row) => (
          <div
            key={row.key}
            className={cn(
              "flex items-baseline gap-2 py-1.5",
              row.total && "border-line-strong mt-1 border-t border-dashed pt-2.5",
            )}
          >
            <span aria-hidden className="text-ink-faint tabular w-3 shrink-0 text-center">
              {row.sign ?? ""}
            </span>
            <dt className={cn("min-w-0 flex-1", row.total ? "text-ink font-semibold" : "text-ink-muted")}>
              {row.label}
              {row.hint ? <span className="text-ink-faint ml-1.5 text-fine font-normal">{row.hint}</span> : null}
            </dt>
            <dd
              className={cn(
                "tabular shrink-0 text-right",
                row.total ? "text-ink text-lg2 font-semibold" : "text-ink",
                row.tone === "warn" && "text-warn",
                row.tone === "ok" && "text-ok",
                row.value === null && "text-ink-faint",
              )}
            >
              {moneyText(row.value)}
            </dd>
          </div>
        ))}
      </dl>
      {footnotes ? <div className="text-ink-faint flex flex-col gap-1 pl-5 text-fine">{footnotes}</div> : null}
    </div>
  );
}

function debtTone(value: number | null): ReceiptRow["tone"] {
  if (value === null) return undefined;
  return value > 0 ? "warn" : "ok";
}

/**
 * Filial puli bitta zanjir (187 §3): sotuv − onlayn = davrda topshirish kerak;
 * `own` filialda davom etadi: + o'tgan qarz = jami − topshirildi = qarz.
 * `hub` filialda zanjir qatorlari `null` — umuman chizilmaydi.
 */
export function MoneyReceipt({ money, ownChain }: { money: FilialMoney; ownChain: boolean }) {
  const rows: ReceiptRow[] = [
    { key: "sales", label: "Sotuv", hint: "skidkadan keyin", value: money.salesAmount },
    { key: "online", sign: "−", label: "Onlayn", value: money.onlineAmount },
    {
      key: "due",
      sign: "=",
      label: ownChain ? "Davrda topshirish kerak" : "Topshirish kerak",
      value: money.dueAmount,
      total: !ownChain,
    },
  ];
  if (ownChain) {
    rows.push(
      { key: "opening", sign: "+", label: "O'tgan qarz", value: money.openingDebt },
      { key: "due_total", sign: "=", label: "Jami topshirish kerak", value: money.dueTotal },
      { key: "handed", sign: "−", label: "Topshirildi", value: money.handedOver, tone: "ok" },
      {
        key: "closing",
        sign: "=",
        label: "Qarz",
        value: money.closingDebt,
        total: true,
        tone: debtTone(money.closingDebt),
        hint: money.closingDebt !== null && money.closingDebt < 0 ? "ortiqcha topshirilgan — keyingi kunga o'tadi" : undefined,
      },
    );
  }
  return (
    <Receipt
      rows={rows}
      footnotes={
        <>
          <p>
            {"Kartaga: "}
            <span className="tabular">{moneyText(money.cardAmount)}</span>
            {" — sotuv ichida, ayirilmaydi"}
          </p>
          <p>
            {"Skidka: "}
            <span className="tabular">{moneyText(money.discountAmount)}</span>
            {" — sotuvdan ayirilgan"}
          </p>
          {money.pendingSalesAmount !== null && money.pendingSalesAmount !== 0 ? (
            <p>
              {"Sotuvdan tasdiqlanmagan (kuryer bosgan, hali yopilmagan): "}
              <span className="tabular">{moneyText(money.pendingSalesAmount)}</span>
            </p>
          ) : null}
        </>
      }
    />
  );
}

/**
 * Kartadagi ixcham pul qatori: sotuv, topshirish kerak va (`own`) qarz.
 * To'liq chek — filial sahifasida.
 */
export function MoneyStrip({ money, ownChain }: { money: FilialMoney; ownChain: boolean }) {
  const cells: { key: string; label: string; value: number | null; strong?: boolean; tone?: ReceiptRow["tone"] }[] = [
    { key: "sales", label: "Sotuv", value: money.salesAmount },
    { key: "due", label: "Topshirish kerak", value: money.dueAmount, strong: !ownChain },
  ];
  if (ownChain) cells.push({ key: "closing", label: "Qarz", value: money.closingDebt, strong: true, tone: debtTone(money.closingDebt) });
  return (
    // Telefonda uch ustun tor — «Qarz» ikkinchi qatorga to'liq kenglikda tushadi.
    <dl className={cn("bg-subtle grid grid-cols-2 gap-px overflow-hidden rounded-xl", ownChain && "sm:grid-cols-3")}>
      {cells.map((cell) => (
        <div key={cell.key} className={cn("min-w-0 px-3 py-2.5", cell.key === "closing" && "col-span-2 sm:col-span-1")}>
          <dt className="text-ink-muted truncate text-meta">{cell.label}</dt>
          <dd
            className={cn(
              "tabular mt-0.5 truncate text-dense",
              cell.strong ? "text-ink text-lg2 font-semibold" : "text-ink",
              cell.tone === "warn" && "text-warn",
              cell.tone === "ok" && cell.strong && "text-ok",
              cell.value === null && "text-ink-faint",
            )}
          >
            {moneyText(cell.value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
