"use client";

import { ChevronRight, MapPin } from "lucide-react";

import { Money } from "@/components/kit/money";
import { SplitBar } from "@/components/kit/split-bar";
import type { SplitPart, SplitTone } from "@/components/kit/split-bar";
import { SumLine } from "@/components/kit/sum-line";
import type { SumTerm } from "@/components/kit/sum-line";
import { groupThousands } from "@/lib/format";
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

type CountKey = { kind: DrillKind; key: keyof FilialOrders; dot: string };

const PERIOD_COUNTS: CountKey[] = [
  { kind: "received", key: "received", dot: "bg-brand" },
  { kind: "delivered", key: "delivered", dot: "bg-(--order-delivered-mark)" },
  { kind: "refused", key: "refused", dot: "bg-(--order-cancelled-mark)" },
];

/** Rang — zakaz holatiniki (butun saytda bir xil): berilmagan · yo'lda · jarayonda. */
const NOW_PARTS: { kind: DrillKind; key: keyof FilialOrders; tone: SplitTone }[] = [
  { kind: "incoming", key: "incoming", tone: "teal" },
  { kind: "on_road", key: "onRoad", tone: "blue" },
  { kind: "in_review", key: "inReview", tone: "amber" },
];

const openLabel = (kind: DrillKind, value: number | null) => `${DRILL_LABELS[kind]}: ${countText(value)} — zakazlarni ochish`;

/**
 * Zakazlar: davr natijasi (uch yirik son) va hozir yopilmaganlari (bitta
 * chiziq bo'laklarga bo'lingan). Son bosilsa — o'sha zakazlar; `onDrill`
 * berilmasa («Jami») — oddiy son.
 */
export function OrderFigures({
  orders,
  onDrill,
  order = 0,
  className,
}: {
  orders: FilialOrders;
  onDrill?: (kind: DrillKind) => void;
  /** Kirish animatsiyasidagi tartib. */
  order?: number;
  className?: string;
}) {
  const parts: SplitPart[] = NOW_PARTS.map((part) => {
    const value = orders[part.key];
    const clickable = onDrill !== undefined && value !== null && value > 0;
    return {
      key: part.kind,
      label: DRILL_LABELS[part.kind],
      value,
      shown: countText(value),
      tone: part.tone,
      onClick: clickable ? () => onDrill(part.kind) : undefined,
      action: openLabel(part.kind, value),
    };
  });
  return (
    <div className={cn("flex min-w-0 flex-col gap-4", className)}>
      <div className="flex flex-col gap-1">
        <p className="text-ink-faint text-meta">Davr bo&apos;yicha</p>
        <div className="-mx-2 grid grid-cols-3">
          {PERIOD_COUNTS.map((item) => (
            <CountFigure key={item.kind} item={item} value={orders[item.key]} onDrill={onDrill} />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-ink-faint flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-meta">
          <span>Hozir</span>
          {/* Yo'lda qolganlar (190 §3) — server soni; kalit kelmasa — chizilmaydi. */}
          {orders.undelivered !== null ? (
            <span className="text-ink-muted inline-flex items-baseline gap-1.5">
              <span>Yo&apos;lda qolganlar</span>
              <span className="text-ink tabular font-semibold">{countText(orders.undelivered)}</span>
            </span>
          ) : null}
          {/* Shoshilinch (197 H8) — hozir faol shoshilinchlar, server soni. Kalit kelmasa — chizilmaydi. */}
          {orders.urgent !== null ? (
            <span className="text-ink-muted ml-auto inline-flex items-baseline gap-1.5">
              <span>Shoshilinch (hozir)</span>
              <span className={cn("tabular font-semibold", orders.urgent > 0 ? "text-danger" : "text-ink")}>{countText(orders.urgent)}</span>
            </span>
          ) : null}
        </p>
        <SplitBar label="Hozir yopilmagan zakazlar" parts={parts} order={order} />
      </div>
    </div>
  );
}

function CountFigure({ item, value, onDrill }: { item: CountKey; value: number | null; onDrill?: (kind: DrillKind) => void }) {
  const clickable = onDrill !== undefined && value !== null && value > 0;
  const body = (
    <>
      <span className="text-ink-muted flex items-center gap-1.5 text-meta">
        <span aria-hidden className={cn("size-2 shrink-0 rounded-full", item.dot)} />
        <span className="min-w-0 break-words">{DRILL_LABELS[item.kind]}</span>
      </span>
      <span className="text-ink flex items-center gap-0.5 text-h1">
        {countText(value)}
        {clickable ? (
          <ChevronRight aria-hidden className="text-ink-faint size-4 transition-transform duration-(--dur-standard) group-hover/count:translate-x-0.5" />
        ) : null}
      </span>
    </>
  );
  const shell = "flex min-w-0 flex-col gap-0.5 rounded-xl px-2 py-1.5";
  if (!clickable) return <div className={shell}>{body}</div>;
  return (
    <button
      type="button"
      onClick={() => onDrill(item.kind)}
      aria-label={openLabel(item.kind, value)}
      className={cn(shell, "group/count hover:bg-subtle text-left transition-colors")}
    >
      {body}
    </button>
  );
}

/** Manzillar: jami va tarkibi (server sonlari, sayt qo'shmaydi). */
export function AddressLine({ addresses, className }: { addresses: FilialAddresses; className?: string }) {
  return (
    <p className={cn("text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-0.5 text-dense", className)}>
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

function debtTone(value: number | null): "ok" | "warn" | undefined {
  if (value === null) return undefined;
  return value > 0 ? "warn" : "ok";
}

/**
 * Filial puli bir qarashda: yirik son — sotuv, ostida u nimalardan iborat —
 * topshirish kerak bo'lgan naqd va onlayn (187 §3: sotuv − onlayn). `own`
 * filialda yonida hozirgi qarz.
 */
export function MoneyLead({
  money,
  ownChain,
  size = "big",
  order = 0,
  className,
}: {
  money: FilialMoney;
  ownChain: boolean;
  size?: "lead" | "big";
  order?: number;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="text-ink-muted text-dense">Sotuv</p>
          <Money value={money.salesAmount} size={size} rolling className="text-ink" />
        </div>
        {ownChain ? (
          <div className={cn("rounded-xl px-3 py-2", debtTone(money.closingDebt) === "warn" ? "bg-warn-soft text-warn" : "bg-ok-soft text-ok")}>
            <p className="text-meta">Qarz</p>
            <Money value={money.closingDebt} size="lg" />
          </div>
        ) : null}
      </div>
      <SplitBar
        label="Sotuv: topshirish kerak va onlayn"
        order={order}
        parts={[
          { key: "due", label: "Topshirish kerak", value: money.dueAmount, shown: <Money value={money.dueAmount} />, tone: "brand" },
          { key: "online", label: "Onlayn", value: money.onlineAmount, shown: <Money value={money.onlineAmount} />, tone: "teal" },
        ]}
      />
    </div>
  );
}

/** Davr puli: sotuv − onlayn = topshirish kerak (187 §3). */
export function salesTerms(money: FilialMoney, ownChain: boolean): SumTerm[] {
  return [
    { key: "sales", label: "Sotuv", hint: "skidkadan keyin", value: money.salesAmount },
    { key: "online", sign: "−", label: "Onlayn", value: money.onlineAmount },
    { key: "due", sign: "=", label: ownChain ? "Davrda topshirish kerak" : "Topshirish kerak", value: money.dueAmount, result: true },
  ];
}

/** Qarz zanjirining hamma joydagi bir xil shakli (`own` filial va logistika, 187 §3, 206 §2). */
export type DebtChain = {
  openingDebt: number | null;
  dueAmount: number | null;
  dueTotal: number | null;
  handedOver: number | null;
  closingDebt: number | null;
};

/**
 * Qarz: o'tgan qarz + davrda topshirish kerak − topshirildi = qarz. «Jami
 * kerak» — serverning `due_total` i, izoh bo'lib turadi.
 */
export function debtTerms(chain: DebtChain, dueHint: string | null = null): SumTerm[] {
  const { closingDebt, dueTotal } = chain;
  return [
    { key: "opening", label: "O'tgan qarz", value: chain.openingDebt },
    { key: "due", sign: "+", label: "Davrda topshirish kerak", hint: dueHint, value: chain.dueAmount },
    {
      key: "handed",
      sign: "−",
      label: "Topshirildi",
      hint: dueTotal === null ? null : `jami kerak ${groupThousands(dueTotal)}`,
      value: chain.handedOver,
      tone: "ok",
    },
    {
      key: "closing",
      sign: "=",
      label: "Qarz",
      hint: closingDebt !== null && closingDebt < 0 ? "ortiqcha topshirilgan — keyingi kunga o'tadi" : null,
      value: closingDebt,
      result: true,
      tone: debtTone(closingDebt),
    },
  ];
}

/** Filial sahifasidagi to'liq hisob: davr puli, (`own`) qarz va izohlar. */
export function MoneySums({ money, ownChain }: { money: FilialMoney; ownChain: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <SumLine terms={salesTerms(money, ownChain)} />
      {ownChain ? <SumLine terms={debtTerms(money)} /> : null}
      <div className="text-ink-faint flex flex-col gap-1 text-meta">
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
      </div>
    </div>
  );
}
