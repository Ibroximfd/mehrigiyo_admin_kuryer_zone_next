"use client";

import { Siren } from "lucide-react";
import Link from "next/link";

import { StatusPill } from "@/components/kit/status-pill";
import { TransferCloseReason, TransferPair } from "@/features/chief/components/transfer-parts";
import {
  closeTextOf,
  isDirectTransfer,
  TRANSFER_TICK_MS,
  transferMinutesLeft,
  transferStatusColor,
  transferStatusLabel,
} from "@/features/orders/courier-transfer";
import type { CourierTransfer } from "@/features/orders/courier-transfer";
import { useNowTick } from "@/hooks/use-now-tick";
import { formatDateTime } from "@/lib/format";
import { ROUTES } from "@/lib/routes";

import type { CourierTransferRow, TransferOrderSummary } from "../types";

/**
 * So'rovlar ro'yxati — faqat ko'rish (203 §7.4): zakaz №, A → B, sabab, so'ralgan
 * vaqt, ochiq so'rovda qolgan daqiqa, yopilganda yakuniy holat va sababi.
 * Kengda jadval, torda karta (gorizontal skroll yo'q). Zakaz raqami — zakaz
 * detali («Zakazlar» sahifasida `?order=`).
 */
export function TransferList({ rows }: { rows: CourierTransferRow[] }) {
  // Bitta «hozir» — hamma qatordagi ortga sanoq birga yangilanadi.
  const now = useNowTick(TRANSFER_TICK_MS);
  return (
    <>
      <table className="hidden w-full text-dense md:table">
        <thead>
          <tr className="text-ink-faint border-line border-b text-meta">
            <th className="px-4 py-2.5 text-left font-medium">Zakaz</th>
            <th className="px-3 py-2.5 text-left font-medium">Kimdan → kimga</th>
            <th className="px-3 py-2.5 text-left font-medium">Sabab</th>
            <th className="px-3 py-2.5 text-left font-medium">So&apos;raldi</th>
            <th className="px-4 py-2.5 text-left font-medium">Holat</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ transfer, order }) => (
            <tr key={transfer.id} className="border-line border-b align-top last:border-0">
              <td className="px-4 py-3">
                <OrderCell transfer={transfer} order={order} />
              </td>
              <td className="text-ink px-3 py-3">
                <TransferPair from={transfer.fromCourier?.fullName ?? null} to={transfer.toCourier?.fullName ?? null} />
              </td>
              <td className="text-ink-muted max-w-sm px-3 py-3 break-words" data-no-translit>
                {transfer.reason || "—"}
              </td>
              <td className="text-ink-muted tabular px-3 py-3 whitespace-nowrap">
                {transfer.requestedAt ? formatDateTime(transfer.requestedAt) : "—"}
              </td>
              <td className="px-4 py-3">
                <StatusCell transfer={transfer} now={now} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-line divide-y md:hidden">
        {rows.map(({ transfer, order }) => (
          <li key={transfer.id} className="flex flex-col gap-1.5 px-4 py-3">
            <span className="flex items-start justify-between gap-3">
              <OrderCell transfer={transfer} order={order} />
              <span className="text-ink-faint tabular shrink-0 text-meta">
                {transfer.requestedAt ? formatDateTime(transfer.requestedAt) : null}
              </span>
            </span>
            <TransferPair
              from={transfer.fromCourier?.fullName ?? null}
              to={transfer.toCourier?.fullName ?? null}
              className="text-ink text-dense font-medium"
            />
            {transfer.reason ? (
              <p className="text-ink-muted text-dense break-words" data-no-translit>
                {`«${transfer.reason}»`}
              </p>
            ) : null}
            <StatusCell transfer={transfer} now={now} />
          </li>
        ))}
      </ul>
    </>
  );
}

function OrderCell({ transfer, order }: { transfer: CourierTransfer; order: TransferOrderSummary | null }) {
  const orderId = transfer.orderId || order?.id || "";
  const number = transfer.orderNumber || order?.orderNumber || "—";
  const place = [order?.clientName, order?.district].filter(Boolean).join(" · ");
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="flex flex-wrap items-center gap-1.5">
        {orderId ? (
          <Link href={ROUTES.orderDetail(orderId)} className="text-link tabular font-semibold hover:underline" data-no-translit>
            {number}
          </Link>
        ) : (
          <span className="text-ink tabular font-semibold" data-no-translit>
            {number}
          </span>
        )}
        {order?.isUrgent ? <StatusPill label="Shoshilinch" color="var(--danger)" size="sm" Icon={Siren} /> : null}
      </span>
      {place ? (
        <span className="text-ink-faint truncate text-meta" data-no-translit>
          {place}
        </span>
      ) : null}
    </span>
  );
}

/**
 * Holat: ochiq — qolgan daqiqa; yopiq — natija, logist, izoh yoki yopilish
 * sababi; kuryer o'zi bergani (hujjat 226) — «Kuryer o'zi berdi».
 */
function StatusCell({ transfer, now }: { transfer: CourierTransfer; now: Date }) {
  const left = transferMinutesLeft(transfer, now);
  const decidedBy = transfer.decidedBy?.fullName || null;
  return (
    <span className="flex flex-col items-start gap-1">
      <StatusPill label={transferStatusLabel(transfer)} color={transferStatusColor(transfer.status)} size="sm" />
      {isDirectTransfer(transfer) ? <span className="text-ink-muted text-meta">Kuryer o&apos;zi berdi</span> : null}
      {left === null ? null : left > 0 ? (
        <span className="text-warn tabular text-meta font-medium">{`${left} daq qoldi`}</span>
      ) : (
        <span className="text-ink-muted text-meta">Muddati tugadi — server yopmoqda</span>
      )}
      {transfer.status === "auto_closed" ? (
        <span className="text-ink-muted text-meta">
          <TransferCloseReason close={closeTextOf(transfer)} />
        </span>
      ) : null}
      {decidedBy ? (
        <span className="text-ink-muted text-meta">
          {"Logist: "}
          <span data-no-translit>{decidedBy}</span>
        </span>
      ) : null}
      {transfer.decisionNote ? (
        <span className="text-ink-muted text-meta break-words" data-no-translit>
          {`«${transfer.decisionNote}»`}
        </span>
      ) : null}
      {transfer.status !== "pending" && transfer.decidedAt ? (
        <span className="text-ink-faint tabular text-meta">{formatDateTime(transfer.decidedAt)}</span>
      ) : null}
    </span>
  );
}
