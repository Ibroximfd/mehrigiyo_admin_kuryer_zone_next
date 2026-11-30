"use client";

import { useQuery } from "@tanstack/react-query";
import { LoaderCircle, Truck } from "lucide-react";
import { useMemo, useState } from "react";

import { ADAPTIVE_DIALOG } from "@/components/kit/adaptive-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { fetchChiefCouriers } from "@/features/chief/api";
import type { Courier } from "@/features/couriers/types";
import type { LogistOrder } from "@/features/orders/types";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { useReassign } from "../use-reassign";
import { CourierPicker } from "./courier-picker";

/**
 * Belgilangan zakazlarni bitta kuryerga berish yoki almashtirish (egasi,
 * 2026-11-30). Zakazlar zonasidagi kuryerlar ro'yxat boshida. Allaqachon
 * tanlangan kuryerdagi zakazga so'rov yuborilmaydi.
 */
export function SelectedAssignDialog({
  orders,
  isReassign,
  onClose,
  onDone,
}: {
  /** `null` — oyna yopiq. */
  orders: LogistOrder[] | null;
  isReassign: boolean;
  onClose: () => void;
  /** O'tgan zakazlar — tanlovdan chiqariladi. */
  onDone: (succeeded: string[]) => void;
}) {
  return (
    <Dialog open={orders !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={cn(ADAPTIVE_DIALOG, "sm:max-w-lg")}>
        {orders ? <Body orders={orders} isReassign={isReassign} onClose={onClose} onDone={onDone} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function Body({
  orders,
  isReassign,
  onClose,
  onDone,
}: {
  orders: LogistOrder[];
  isReassign: boolean;
  onClose: () => void;
  onDone: (succeeded: string[]) => void;
}) {
  const couriers = useQuery({ queryKey: queryKeys.chiefCouriers, queryFn: ({ signal }) => fetchChiefCouriers(signal) });
  const [picked, setPicked] = useState<Courier | null>(null);
  const reassign = useReassign();

  // Zakazlar zonasining kuryerlari — ro'yxat boshida.
  const preferredIds = useMemo(() => {
    const zoneIds = new Set(orders.map((order) => order.zoning.zoneId).filter((id): id is number => id !== null));
    return new Set(
      (couriers.data ?? []).filter((courier) => courier.zoneIds.some((id) => zoneIds.has(id))).map((courier) => courier.id),
    );
  }, [couriers.data, orders]);

  const toSend = picked ? orders.filter((order) => order.courier?.id !== picked.id) : orders;
  const already = orders.length - toSend.length;
  const title = `${isReassign ? "Almashtirish" : "Kuryerga berish"} · ${orders.length} ta zakaz`;

  const send = async () => {
    if (!picked || toSend.length === 0) return;
    const result = await reassign.run(toSend.map((order) => order.id), picked);
    if (!result) return;
    onDone(result.succeeded);
    if (result.failed.length === 0) onClose();
  };

  return (
    <>
      <div className="border-line border-b px-5 pt-5 pb-4">
        <DialogTitle className="text-ink text-title">{title}</DialogTitle>
        <DialogDescription className="text-ink-muted mt-1 text-meta">
          Belgilangan zakazlar tanlangan kuryerga o&apos;tadi, kuryerga push boradi.
        </DialogDescription>
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-5 py-4">
        <CourierPicker
          couriers={couriers}
          picked={picked}
          onPick={setPicked}
          disabled={reassign.running}
          preferredIds={preferredIds}
        />
      </div>

      <div className="border-line bg-surface pb-safe-4 flex flex-wrap items-center gap-2 border-t px-5 pt-3.5">
        <p className="text-ink-muted min-w-0 flex-1 text-meta" aria-live="polite">
          {reassign.progress
            ? `Berilmoqda… ${reassign.progress.done}/${reassign.progress.total}`
            : picked
              ? toSend.length === 0
                ? "Hammasi allaqachon shu kuryerda"
                : already > 0
                  ? `${already} tasi allaqachon shu kuryerda`
                  : picked.fullName
              : "Kuryerni tanlang"}
        </p>
        <Button variant="ghost" onClick={onClose} disabled={reassign.running}>
          Bekor qilish
        </Button>
        <Button onClick={() => void send()} disabled={!picked || reassign.running || toSend.length === 0}>
          {reassign.running ? <LoaderCircle className="animate-spin" /> : <Truck />}
          {`${toSend.length} ta zakazni berish`}
        </Button>
      </div>
    </>
  );
}
