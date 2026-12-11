"use client";

import { useState } from "react";

import { meterMax } from "@/components/kit/meter";
import { Panel } from "@/components/kit/panel";
import { Segmented } from "@/components/kit/segmented";
import { SPLIT_FILL } from "@/components/kit/split-bar";
import type { SplitTone } from "@/components/kit/split-bar";
import { dayTitle } from "@/lib/iso-day";
import { cn } from "@/lib/utils";

import { countText, moneyText } from "../display";
import { DRILL_LABELS } from "../links";
import type { DrillKind } from "../links";
import type { FilialDay } from "../types";

type Metric = "sales" | "received" | "delivered" | "refused";
type DayView = "chart" | "table";

const METRICS: Record<Metric, { label: string; tone: SplitTone; value: (day: FilialDay) => number | null; text: (value: number | null) => string }> = {
  sales: { label: "Sotuv", tone: "brand", value: (day) => day.money.salesAmount, text: moneyText },
  received: { label: DRILL_LABELS.received, tone: "teal", value: (day) => day.orders.received, text: countText },
  delivered: { label: DRILL_LABELS.delivered, tone: "ok", value: (day) => day.orders.delivered, text: countText },
  refused: { label: DRILL_LABELS.refused, tone: "danger", value: (day) => day.orders.refused, text: countText },
};
const METRIC_OPTIONS = (Object.keys(METRICS) as Metric[]).map((value) => ({ value, label: METRICS[value].label }));

const VIEW_OPTIONS: ReadonlyArray<{ value: DayView; label: string }> = [
  { value: "chart", label: "Grafik" },
  { value: "table", label: "Jadval" },
];

type OnDrill = (kind: DrillKind, day?: string) => void;

/**
 * Kunlar (`days[]`): grafik — har kun bitta ustun, ustunga borilsa yoki
 * bosilsa ostida o'sha kunning hamma soni; jadval — kunlar to'liq ro'yxati.
 */
export function DaysPanel({ days, ownChain, onDrill }: { days: readonly FilialDay[]; ownChain: boolean; onDrill: OnDrill }) {
  const [view, setView] = useState<DayView>("chart");
  return (
    <Panel title="Kunlar" action={<Segmented label="Ko'rinish" options={VIEW_OPTIONS} value={view} onChange={setView} />}>
      {view === "chart" ? (
        <DaysChart days={days} ownChain={ownChain} onDrill={onDrill} />
      ) : (
        <DaysTable days={days} ownChain={ownChain} onDrill={onDrill} />
      )}
    </Panel>
  );
}

/** Ustun ostidagi kun raqami — joy yetmasa oralab yoziladi. */
const MAX_DAY_LABELS = 12;

/** Uzun davr ekranga sig'masa — grafik oxirgi (eng yangi) kunlardan ochiladi. */
function showLatest(node: HTMLDivElement | null) {
  if (node) node.scrollLeft = node.scrollWidth;
}

function DaysChart({ days, ownChain, onDrill }: { days: readonly FilialDay[]; ownChain: boolean; onDrill: OnDrill }) {
  // Vaqt o'qi chapdan o'ngga — server qaysi tartibda bersa ham.
  const ordered = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const [metric, setMetric] = useState<Metric>("sales");
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  const { tone, value, text } = METRICS[metric];
  const max = meterMax(ordered.map(value));
  const step = Math.ceil(ordered.length / MAX_DAY_LABELS);
  const shownDay = ordered.find((day) => day.date === (hovered ?? picked)) ?? ordered.at(-1);

  return (
    <div className="flex flex-col gap-4 px-4 pb-5 sm:px-5">
      <Segmented label="Grafik o'lchovi" options={METRIC_OPTIONS} value={metric} onChange={setMetric} className="self-start" />
      <div>
        {/* O'lchov chizig'i: eng baland ustun shu songa teng. */}
        <p className="border-line text-ink-faint tabular border-b border-dashed pb-1 text-meta">{max > 0 ? text(max) : null}</p>
        <div ref={showLatest} className="scrollbar-none overflow-x-auto" onPointerLeave={() => setHovered(null)}>
          <div role="group" aria-label={METRICS[metric].label} className="border-line-strong flex h-44 min-w-full items-stretch border-b">
            {ordered.map((day, index) => {
              const amount = value(day);
              const active = day.date === shownDay?.date;
              return (
                <button
                  key={day.date}
                  type="button"
                  aria-pressed={active}
                  aria-label={`${dayTitle(day.date)}: ${text(amount)}`}
                  onClick={() => setPicked(day.date)}
                  onPointerEnter={() => setHovered(day.date)}
                  className={cn(
                    "flex min-w-2 flex-1 items-end justify-center px-px transition-colors focus-visible:outline-offset-[-2px]",
                    active && "bg-subtle",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn("col-grow w-full max-w-6 rounded-t-sm transition-opacity", SPLIT_FILL[tone], !active && "opacity-60")}
                    // Balandlik — hisoblangan qiymat, token emas.
                    style={
                      {
                        height: max > 0 ? `${(Math.max(0, amount ?? 0) / max) * 100}%` : "0%",
                        "--fx-i": Math.min(index, 31),
                      } as React.CSSProperties
                    }
                  />
                </button>
              );
            })}
          </div>
          <div aria-hidden className="flex min-w-full pt-1.5">
            {ordered.map((day, index) => (
              <span
                key={day.date}
                className={cn(
                  "tabular flex min-w-2 flex-1 justify-center text-fine",
                  day.date === shownDay?.date ? "text-ink font-semibold" : "text-ink-faint",
                )}
              >
                {index % step === 0 || day.date === shownDay?.date ? Number(day.date.slice(8)) : ""}
              </span>
            ))}
          </div>
        </div>
      </div>
      {shownDay ? <DayReadout day={shownDay} ownChain={ownChain} onDrill={onDrill} /> : null}
    </div>
  );
}

/** Tanlangan kunning hamma soni — bosiladigan son o'sha kun zakazlarini ochadi. */
function DayReadout({ day, ownChain, onDrill }: { day: FilialDay; ownChain: boolean; onDrill: OnDrill }) {
  return (
    <div className="bg-subtle flex flex-col gap-3 rounded-xl px-4 py-3">
      <p className="text-ink tabular text-dense font-semibold">{dayTitle(day.date)}</p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
        {(["received", "delivered", "refused"] as const).map((kind) => (
          <ReadoutItem key={kind} label={DRILL_LABELS[kind]}>
            <DrillCount value={day.orders[kind]} onClick={() => onDrill(kind, day.date)} />
          </ReadoutItem>
        ))}
        <ReadoutItem label="Manzillar">{countText(day.addresses.addressesTotal)}</ReadoutItem>
        <ReadoutItem label="Sotuv">{moneyText(day.money.salesAmount)}</ReadoutItem>
        <ReadoutItem label="Topshirish kerak">{moneyText(day.money.dueAmount)}</ReadoutItem>
        {ownChain ? <ReadoutItem label="Topshirildi">{moneyText(day.money.handedOver)}</ReadoutItem> : null}
        {ownChain ? <ReadoutItem label="Qarz">{moneyText(day.money.closingDebt)}</ReadoutItem> : null}
      </dl>
    </div>
  );
}

function ReadoutItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-ink-muted text-meta">{label}</dt>
      <dd className="text-ink tabular text-body font-semibold">{children}</dd>
    </div>
  );
}

function DrillCount({ value, onClick }: { value: number | null; onClick: () => void }) {
  if (value === null || value === 0) return <>{countText(value)}</>;
  return (
    <button type="button" onClick={onClick} className="text-link tabular rounded-sm hover:underline">
      {countText(value)}
    </button>
  );
}

const TH = "px-3 py-2.5 text-right font-medium whitespace-nowrap";
const TD = "tabular px-3 py-2.5 text-right whitespace-nowrap";

function DaysTable({ days, ownChain, onDrill }: { days: readonly FilialDay[]; ownChain: boolean; onDrill: OnDrill }) {
  return (
    <div className="border-line overflow-x-auto border-t">
      <table className="w-full min-w-3xl text-dense">
        <thead>
          <tr className="text-ink-muted border-line border-b text-meta">
            <th className="px-4 py-2.5 text-left font-medium sm:px-5">Kun</th>
            <th className={TH}>Kelgan</th>
            <th className={TH}>Yetkazildi</th>
            <th className={TH}>Atkaz</th>
            <th className={TH}>Manzil</th>
            <th className={TH}>Sotuv</th>
            <th className={cn(TH, !ownChain && "pr-4 sm:pr-5")}>Topshirish kerak</th>
            {ownChain ? <th className={TH}>Topshirildi</th> : null}
            {ownChain ? <th className={cn(TH, "pr-4 sm:pr-5")}>Qarz</th> : null}
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.date} className="border-line hover:bg-subtle border-b transition-colors last:border-b-0">
              <td className="text-ink tabular px-4 py-2.5 sm:px-5">{dayTitle(day.date)}</td>
              {(["received", "delivered", "refused"] as const).map((kind) => (
                <td key={kind} className={TD}>
                  <DrillCount value={day.orders[kind]} onClick={() => onDrill(kind, day.date)} />
                </td>
              ))}
              <td className={TD}>{countText(day.addresses.addressesTotal)}</td>
              <td className={TD}>{moneyText(day.money.salesAmount)}</td>
              <td className={cn(TD, "text-ink font-semibold", !ownChain && "pr-4 sm:pr-5")}>{moneyText(day.money.dueAmount)}</td>
              {ownChain ? <td className={TD}>{moneyText(day.money.handedOver)}</td> : null}
              {ownChain ? <td className={cn(TD, "pr-4 font-semibold sm:pr-5")}>{moneyText(day.money.closingDebt)}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
