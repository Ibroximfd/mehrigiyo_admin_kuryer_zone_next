"use client";

import { ArrowRightLeft, ChevronDown } from "lucide-react";
import { useState } from "react";

import { shortOrderNumber } from "@/features/chief/order-view";
import { formatClock, groupThousands } from "@/lib/format";
import { cn } from "@/lib/utils";

import { reassignReasonLabel, shortDate } from "../display";
import type { ReassignedOrder, SheetReassignedAway } from "../types";

/**
 * «Boshqa kuryerga o'tgan» (147-javob B3.2): davrda kuryerdan olingan yoki
 * boshqa kuryerga berilgan zakazlar, kuryer bo'yicha. Sotuvi bo'lmagani uchun
 * jadvalda qatori yo'q kuryer ham shu yerda. Faqat iz — sonlar serverdan,
 * mol va pul o'zgarmaydi. Sukut yopiq: ro'yxat uzun bo'lishi mumkin.
 */
export function ReassignedAwaySection({ away, multiDay }: { away: SheetReassignedAway; multiDay: boolean }) {
  const [open, setOpen] = useState(false);
  if (away.count === 0) return null;
  return (
    <section aria-label="Boshqa kuryerga o'tgan zakazlar" className="border-line bg-surface rounded-2xl border px-4 py-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-2 text-left focus-visible:underline focus-visible:outline-none"
      >
        <ArrowRightLeft aria-hidden className="text-ink-muted size-4 shrink-0" />
        <span className="text-ink min-w-0 flex-1 text-dense font-semibold">{`Boshqa kuryerga o'tgan: ${groupThousands(away.count)} ta zakaz`}</span>
        <ChevronDown aria-hidden className={cn("text-ink-muted size-4 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      <p className="text-ink-muted mt-1 text-meta">
        Faqat iz: mol va pul o&apos;zgarmaydi — tovar kuryer omboridan zakaz yetkazilganda ayiriladi.
      </p>
      {open ? (
        <div className="mt-3 flex flex-col gap-3">
          {away.byCourier.map((row) => (
            <div key={row.courier.id}>
              <p className="text-ink text-dense font-medium">
                <span data-no-translit>{row.courier.fullName}</span>
                <span className="text-ink-muted font-normal">{` · ${groupThousands(row.count)} ta`}</span>
              </p>
              <ul className="divide-line border-line mt-1.5 divide-y rounded-xl border">
                {row.orders.map((order, index) => (
                  <ReassignedRow key={`${order.orderNumber}-${index}`} order={order} multiDay={multiDay} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function ReassignedRow({ order, multiDay }: { order: ReassignedOrder; multiDay: boolean }) {
  const reason = reassignReasonLabel(order.reason);
  return (
    <li className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-2 text-meta">
      <span className="text-ink tabular text-dense font-semibold" title={order.orderNumber} data-no-translit>
        {`#${shortOrderNumber(order.orderNumber)}`}
      </span>
      <span className="text-ink min-w-0 flex-1 truncate">
        {order.toCourier ? (
          <>
            {"→ "}
            <span data-no-translit>{order.toCourier}</span>
          </>
        ) : (
          "Kuryerdan olindi («Kelganlar»)"
        )}
      </span>
      <span className="text-ink-muted tabular">
        {multiDay && order.date ? `${shortDate(order.date)} ` : null}
        {order.at ? formatClock(order.at) : null}
      </span>
      {reason ? <span className="text-ink-faint">{reason}</span> : null}
    </li>
  );
}
