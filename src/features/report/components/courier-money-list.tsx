"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";

import { Expand } from "@/components/kit/expand";
import { InitialsAvatar } from "@/components/kit/initials-avatar";
import { Meter, meterMax } from "@/components/kit/meter";
import { Money } from "@/components/kit/money";
import { Panel } from "@/components/kit/panel";
import { formatSom, groupThousands } from "@/lib/format";
import { cn } from "@/lib/utils";

import { isIdleCourier } from "../types";
import type { FinanceCourierRow } from "../types";

/**
 * Kuryerlar: qo'lidagi pul — o'ngda yirik, yetkazgani — chiziqda. Davrda hech
 * narsa qilmagan va qo'lida puli yo'q kuryerlar bitta qatorga yig'iladi.
 */
export function CourierMoneyList({ rows }: { rows: readonly FinanceCourierRow[] }) {
  const [open, setOpen] = useState(false);
  const idleId = useId();
  if (rows.length === 0) return null;
  const active = rows.filter((row) => !isIdleCourier(row));
  const idle = rows.filter(isIdleCourier);
  // Bitta kuryerda taqqoslash yo'q — chiziq chizilmaydi.
  const max = active.length > 1 ? meterMax(active.map((row) => row.delivered)) : 0;
  return (
    <Panel title="Kuryerlar" hint="O'ngda — hozir qo'lidagi pul, chiziqda — yetkazgan zakazlari">
      <ul className="divide-line divide-y">
        {active.map((row, index) => (
          <CourierRow key={row.courier.id} row={row} max={max} order={index} />
        ))}
      </ul>
      {idle.length > 0 ? (
        <div className={cn(active.length > 0 && "border-line border-t")}>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={idleId}
            onClick={() => setOpen((current) => !current)}
            className="text-ink-muted hover:text-ink flex w-full items-center gap-1.5 px-4 py-3 text-left text-meta font-medium transition-colors sm:px-5"
          >
            <span className="min-w-0 flex-1">{`Bu davrda ishlamagan kuryerlar: ${idle.length}`}</span>
            <ChevronDown aria-hidden className={cn("size-3.5 transition-transform duration-(--dur-standard)", open && "rotate-180")} />
          </button>
          <Expand open={open} id={idleId}>
            <ul className="flex flex-wrap gap-2 px-4 pb-4 sm:px-5">
              {idle.map((row) => (
                <li key={row.courier.id} className="bg-subtle text-ink-muted rounded-full px-3 py-1 text-meta" data-no-translit>
                  {row.courier.fullName}
                </li>
              ))}
            </ul>
          </Expand>
        </div>
      ) : null}
    </Panel>
  );
}

function CourierRow({ row, max, order }: { row: FinanceCourierRow; max: number; order: number }) {
  const units = row.products.reduce((total, entry) => total + entry.quantity, 0);
  return (
    <li className="flex flex-col gap-2.5 px-4 py-3.5 sm:px-5">
      <div className="flex items-center gap-3">
        <InitialsAvatar name={row.courier.fullName} personId={row.courier.id} size="md" />
        <div className="min-w-0 flex-1">
          <h3 className="text-ink truncate text-body font-semibold" data-no-translit>
            {row.courier.fullName}
          </h3>
          <p className="text-ink-muted tabular text-meta">
            <span>{`${groupThousands(row.delivered)} zakaz`}</span>
            {" · "}
            <span>{`${groupThousands(row.addresses)} manzil`}</span>
            {" · "}
            <span>{`${groupThousands(units)} dona mahsulot`}</span>
          </p>
        </div>
        <div className="shrink-0 text-right">
          <Money value={row.cashWithCourier} size="lg" className={row.cashWithCourier > 0 ? "text-warn" : "text-ink-faint"} />
          <p className="text-ink-faint tabular text-meta">{`topshirdi ${formatSom(row.cashHanded)}`}</p>
        </div>
      </div>
      {max > 0 ? <Meter value={row.delivered} max={max} tone="ok" order={order} /> : null}
    </li>
  );
}
