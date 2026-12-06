"use client";

import { ArrowLeftRight } from "lucide-react";

import { TRANSFER_TICK_MS, transferMinutesLeft } from "@/features/orders/courier-transfer";
import type { CourierTransfer } from "@/features/orders/courier-transfer";
import { useNowTick } from "@/hooks/use-now-tick";
import { formatDateTime } from "@/lib/format";

import { TransferPair } from "./transfer-parts";

/**
 * Zakaz detalidagi ochiq uzatish so'rovi (hujjat 203 §7.4-2): kim kimga, sabab,
 * qolgan vaqt. Tugma yo'q — tasdiqlash va rad etish faqat logistda (§1, §10).
 * Muddat o'tib, server hali yopmagan bo'lsa (§11) — «muddati tugadi»; yakuniy
 * holat soket hodisasi bilan keladi.
 */
export function CourierTransferNotice({ transfer }: { transfer: CourierTransfer }) {
  const now = useNowTick(TRANSFER_TICK_MS);
  const left = transferMinutesLeft(transfer, now);

  return (
    <section aria-label="Kuryer almashish so'rovi" className="border-warn/30 bg-warn-soft flex flex-col gap-1.5 rounded-xl border p-3">
      <p className="text-warn flex flex-wrap items-center gap-x-1.5 text-dense font-semibold">
        <ArrowLeftRight className="size-4 shrink-0" aria-hidden />
        <span>Kuryer almashish so&apos;raldi</span>
        {left === null ? null : left > 0 ? (
          <span className="tabular">{`· ${left} daq qoldi`}</span>
        ) : (
          <span>· muddati tugadi</span>
        )}
      </p>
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
      <p className="text-ink-muted flex flex-wrap gap-x-1.5 text-meta">
        <span>Logist tasdig&apos;i kutilmoqda — tasdiqlash va rad etish logistda</span>
        {transfer.requestedAt ? (
          <>
            <span aria-hidden>·</span>
            <span>{formatDateTime(transfer.requestedAt)}</span>
          </>
        ) : null}
      </p>
    </section>
  );
}
