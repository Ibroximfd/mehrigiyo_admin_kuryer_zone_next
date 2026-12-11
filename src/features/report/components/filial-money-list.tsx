"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";

import { Expand } from "@/components/kit/expand";
import { Meter, meterMax } from "@/components/kit/meter";
import { Money } from "@/components/kit/money";
import { Panel } from "@/components/kit/panel";
import { regionLabel } from "@/features/orders/regions";
import { formatSom, groupThousands } from "@/lib/format";
import { cn } from "@/lib/utils";

import type { ChiefFinance, FinanceFilialRow, RegionFee } from "../types";
import { feeText } from "./money-hero";

/**
 * Filiallar bilan hisob: har filialda bitta yetakchi son — qancha topshirish
 * kerak; chiziq filiallarni o'zaro taqqoslaydi. Viloyat kesimi bosilganda ochiladi.
 */
export function FilialMoneyList({ report }: { report: ChiefFinance }) {
  // Bitta filialda taqqoslash yo'q — chiziq chizilmaydi.
  const max = report.byFilial.length > 1 ? meterMax(report.byFilial.map((row) => row.toHandOver)) : 0;
  return (
    <Panel title="Filiallar" hint="Har filialga hozir qancha topshirish kerak">
      <ul className="divide-line divide-y">
        {report.byFilial.map((row, index) => (
          <FilialMoneyRow key={row.filial?.id ?? "none"} row={row} max={max} order={index} />
        ))}
      </ul>
      <p className="border-line text-ink-faint border-t px-4 py-3 text-meta sm:px-5">
        {"Haqingiz — viloyatdagi manzillar soni × o'sha kungi viloyat narxi; filial uni alohida to'laydi."}
        {report.addressDefinition ? (
          <span className="block" data-no-translit>
            {report.addressDefinition}
          </span>
        ) : null}
      </p>
    </Panel>
  );
}

function FilialMoneyRow({ row, max, order }: { row: FinanceFilialRow; max: number; order: number }) {
  const [open, setOpen] = useState(false);
  const regionsId = useId();
  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          {row.filial ? (
            <h3 className="text-ink text-body font-semibold break-words" data-no-translit>
              {row.filial.name}
            </h3>
          ) : (
            <h3 className="text-ink-muted text-body font-semibold">Taqsimlanmagan</h3>
          )}
          <p className="text-ink-muted tabular text-meta">
            <span>{`${groupThousands(row.delivered)} zakaz`}</span>
            {" · "}
            <span>{`${groupThousands(row.addresses)} manzil`}</span>
          </p>
        </div>
        <div className="ml-auto text-right">
          <Money value={row.toHandOver} size="title" className={row.toHandOver > 0 ? "text-warn" : "text-ok"} />
          <p className="text-ink-muted text-meta">Topshirish kerak</p>
        </div>
      </div>

      {max > 0 ? <Meter value={row.toHandOver} max={max} tone="amber" order={order} /> : null}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
        <RowFigure label="Kuryerlardan olindi" value={formatSom(row.cashAccepted)} />
        <RowFigure label="Topshirildi" value={formatSom(row.handedOver)} />
        <RowFigure
          label="Haqingiz"
          value={feeText(row.fee)}
          note={row.missingRate ? "to'liq emas" : null}
        />
      </dl>

      {row.byRegion.length > 0 ? (
        <div>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={regionsId}
            onClick={() => setOpen((current) => !current)}
            className="text-ink-muted hover:text-ink inline-flex items-center gap-1 text-meta font-medium transition-colors"
          >
            Viloyatlar bo&apos;yicha haq
            <ChevronDown aria-hidden className={cn("size-3.5 transition-transform duration-(--dur-standard)", open && "rotate-180")} />
          </button>
          <Expand open={open} id={regionsId}>
            <ul className="divide-line mt-2 divide-y">
              {row.byRegion.map((region) => (
                <RegionRow key={region.region || "none"} region={region} />
              ))}
            </ul>
          </Expand>
        </div>
      ) : null}
    </li>
  );
}

function RowFigure({ label, value, note = null }: { label: string; value: string; note?: string | null }) {
  return (
    <div className="min-w-0">
      <dt className="text-ink-muted text-meta">{label}</dt>
      <dd className="text-ink tabular text-dense font-semibold">
        {value}
        {note ? <span className="text-warn block text-fine font-normal">{note}</span> : null}
      </dd>
    </div>
  );
}

/** Narx har viloyatda o'z (va kunma-kun o'zgaradi) — `per_address` faqat shu yerda. */
function RegionRow({ region }: { region: RegionFee }) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 text-dense">
      <span className="text-ink min-w-0 flex-1">
        {region.region ? regionLabel(region.region) : "Noma'lum (viloyat belgilanmagan)"}
      </span>
      <span className="text-ink-muted tabular">
        <span>{`${groupThousands(region.addresses)} manzil`}</span>{" "}
        <span>{region.perAddress === null ? "narx yo'q" : `× ${formatSom(region.perAddress)}`}</span>
      </span>
      <span className={cn("tabular font-semibold", region.missingRate ? "text-warn" : "text-ink")}>{feeText(region.fee)}</span>
    </li>
  );
}
