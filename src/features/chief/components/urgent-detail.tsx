"use client";

import { Check, LoaderCircle, Siren } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { OrderUrgent } from "@/features/orders/urgent";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

import { urgentWording } from "../urgent";
import { useAckUrgent } from "../use-urgent-orders";

/**
 * Zakaz detalidagi shoshilinch blok (hujjat 123): sabab, kim va qachon bergani,
 * bosh kuryer qabul qilgani. Faol va tasdiqlanmagan bo'lsa «Qabul qildim» shu
 * yerdan ham bosiladi. Yopilgan zakazda belgi tarix sifatida ko'rinadi.
 * Logist kuryerni o'zi tanlagan bo'lsa (hujjat 177) — kimga bergani va «Ko'rdim».
 */
export function UrgentDetail({
  orderId,
  urgent,
  directNotice,
}: {
  orderId: string;
  urgent: OrderUrgent;
  /** Logist to'g'ridan-to'g'ri bergan va zakaz hali kuryerda (`isDirectNotice`). */
  directNotice: boolean;
}) {
  const ack = useAckUrgent();
  const waiting = urgent.isActive && urgent.ackedAt === null;
  const wording = urgentWording(directNotice);

  return (
    <section
      aria-label="Shoshilinch zakaz"
      className={cn(
        "flex flex-col gap-1.5 rounded-xl border p-3",
        urgent.isActive ? "border-danger/30 bg-danger-soft" : "border-line bg-subtle",
      )}
    >
      <p className={cn("flex items-center gap-1.5 text-dense font-semibold", urgent.isActive ? "text-danger" : "text-ink-muted")}>
        <Siren className="size-4 shrink-0" aria-hidden />
        {urgent.isActive ? "Shoshilinch zakaz" : "Shoshilinch edi"}
      </p>
      {urgent.reason ? (
        <p className="text-ink text-dense" data-no-translit>
          {urgent.reason}
        </p>
      ) : null}
      <p className="text-ink-muted flex flex-wrap gap-x-1.5 text-meta">
        <span>{"Logist: "}</span>
        <span data-no-translit>{urgent.setBy?.fullName || "—"}</span>
        {urgent.setAt ? (
          <>
            <span aria-hidden>·</span>
            <span>{formatDateTime(urgent.setAt)}</span>
          </>
        ) : null}
      </p>
      {urgent.direct ? (
        <p className="text-ink flex flex-wrap gap-x-1.5 text-meta font-medium">
          {urgent.directCourier?.fullName ? (
            <>
              <span>{"Logist to'g'ridan-to'g'ri kuryerga berdi: "}</span>
              <span data-no-translit>{urgent.directCourier.fullName}</span>
            </>
          ) : (
            <span>Logist to&apos;g&apos;ridan-to&apos;g&apos;ri kuryerga berdi</span>
          )}
        </p>
      ) : null}
      {urgent.ackedAt ? (
        <p className="text-ink-muted flex flex-wrap gap-x-1.5 text-meta">
          <span>{`${wording.acked} `}</span>
          {urgent.ackedBy?.fullName ? <span data-no-translit>{urgent.ackedBy.fullName}</span> : null}
          <span aria-hidden>·</span>
          <span>{formatDateTime(urgent.ackedAt)}</span>
        </p>
      ) : urgent.isActive ? (
        <p className="text-danger text-meta font-medium">{wording.waiting}</p>
      ) : null}
      {waiting ? (
        <Button disabled={ack.isPending} onClick={() => ack.mutate(orderId)} className="mt-1 w-full sm:w-auto sm:self-start">
          {ack.isPending ? <LoaderCircle className="animate-spin" /> : <Check />}
          {wording.ack}
        </Button>
      ) : null}
    </section>
  );
}
