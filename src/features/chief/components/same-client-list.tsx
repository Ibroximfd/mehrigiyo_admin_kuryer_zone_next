"use client";

import { Truck } from "lucide-react";

import { StatusPill } from "@/components/kit/status-pill";
import { sameClientMatchLabel } from "@/features/orders/same-client";
import type { SameClientOrder } from "@/features/orders/same-client";
import { orderStatusInfo } from "@/features/orders/types";
import { formatSom } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Shu mijozning boshqa ochiq zakazlari (188 §1) — raqam, markaz, kuryer,
 * summa va moslik turi. `onOpen` berilsa raqam bosiladi (zakaz detali).
 * Faqat telefon mos (`phone`) zakazga «avval manzilni tuzating» yoziladi —
 * uni birlashtirib bo'lmaydi.
 */
export function SameClientList({
  orders,
  onOpen,
  className,
}: {
  orders: readonly SameClientOrder[];
  onOpen?: (orderId: string) => void;
  className?: string;
}) {
  return (
    <ul className={cn("border-line divide-line divide-y overflow-hidden rounded-xl border", className)}>
      {orders.map((order) => (
        <SameClientRow key={order.id} order={order} onOpen={onOpen} />
      ))}
    </ul>
  );
}

function SameClientRow({ order, onOpen }: { order: SameClientOrder; onOpen?: (orderId: string) => void }) {
  const status = orderStatusInfo(order.status);
  const number = (
    <span className="text-ink tabular text-dense font-semibold" data-no-translit>
      {order.orderNumber}
    </span>
  );
  return (
    <li className="flex flex-col gap-1 px-3 py-2.5">
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {onOpen ? (
          <button
            type="button"
            onClick={() => onOpen(order.id)}
            className="hover:text-brand focus-visible:outline-brand rounded underline-offset-2 hover:underline focus-visible:outline-2"
          >
            {number}
          </button>
        ) : (
          number
        )}
        <StatusPill label={status.label} color={status.color} size="sm" />
        {order.salesFilial ? (
          <span className="text-ink-muted text-meta" data-no-translit>
            {order.salesFilial.name}
          </span>
        ) : null}
        {order.payableAmount !== null ? (
          <span className="text-ink tabular ml-auto text-dense font-semibold">{formatSom(order.payableAmount)}</span>
        ) : null}
      </span>
      <span className="text-ink-faint flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-meta">
        <span className="inline-flex min-w-0 items-center gap-1">
          <Truck aria-hidden className="size-3.5 shrink-0" />
          {order.courier ? (
            <span className="truncate" data-no-translit>
              {order.courier.fullName}
            </span>
          ) : (
            <span>Kuryersiz</span>
          )}
        </span>
        <span>{`· ${sameClientMatchLabel(order.match)}`}</span>
        {order.stopId !== null ? <span>· boshqa birlashtirilgan manzilda</span> : null}
        {order.stopId === null && order.match === "phone" ? (
          <span className="text-warn">· avval manzilni tuzating</span>
        ) : null}
      </span>
    </li>
  );
}
