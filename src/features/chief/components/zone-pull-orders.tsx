"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRightLeft, LoaderCircle, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ErrorView } from "@/components/kit/state-views";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchAllChiefOrders, fetchChiefCouriers } from "@/features/chief/api";
import type { Courier } from "@/features/couriers/types";
import { errorMessage } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

import { useReassign } from "../use-reassign";
import { isEmptyPlan, planFromServer, planZonePull } from "../zone-pull";
import type { ForeignOpenOrders } from "../zone-pull";
import { CourierPicker } from "./courier-picker";

/**
 * Zona saqlangach: unga yangi qo'shilgan tumanlarning eski ochiq zakazlari
 * boshqa zona kuryerida qolgan bo'lsa — yangi zona kuryeriga o'tkazish
 * (egasi, 2026-11-30; `zone-pull.ts`). Server zakazlarni o'zi aytsa
 * (`foreign`, 147-javob B5) — qo'shimcha so'rov yo'q; aytmasa (eski server,
 * yangi zona) — har tuman ro'yxati so'raladi. O'tkazish — `bulk-reassign/`
 * `reason=zone_pull`. O'tkaziladigan zakaz bo'lmasa oyna o'zi yopiladi.
 * Zonada bitta kuryer bo'lsa u oldindan tanlangan.
 */
export function ZonePullOrders({
  zoneId,
  zoneName,
  districts,
  foreign,
  districtLabel,
  onDone,
}: {
  zoneId: number;
  zoneName: string;
  /** Zonaga yangi qo'shilgan tumanlar. */
  districts: string[];
  /** Zona PATCH javobidagi ro'yxat; `null` — server bermadi. */
  foreign: ForeignOpenOrders | null;
  districtLabel: (code: string) => string;
  onDone: () => void;
}) {
  const couriers = useQuery({ queryKey: queryKeys.chiefCouriers, queryFn: ({ signal }) => fetchChiefCouriers(signal) });
  const orders = useQuery({
    queryKey: queryKeys.chiefZonePull(zoneId, districts),
    enabled: foreign === null,
    queryFn: async ({ signal }) => {
      const parts = await Promise.all(
        districts.map((district) => fetchAllChiefOrders({ scope: "active", district }, signal)),
      );
      return { orders: parts.flatMap((part) => part.orders), truncated: parts.some((part) => part.truncated) };
    },
  });
  const reassign = useReassign();
  const [picked, setPicked] = useState<Courier | null>(null);

  const zoneCouriers = useMemo(
    () => (couriers.data ?? []).filter((courier) => courier.isActive && courier.zoneIds.includes(zoneId)),
    [couriers.data, zoneId],
  );
  const zoneCourierIds = useMemo(() => new Set(zoneCouriers.map((courier) => courier.id)), [zoneCouriers]);
  // Kuryerlar kelguncha — skelet: «zonada kuryer yo'q» deb adashtirmasin.
  const plan = useMemo(() => {
    if (!couriers.data) return null;
    if (foreign) return planFromServer(foreign);
    return orders.data ? planZonePull(orders.data.orders, zoneCourierIds) : null;
  }, [foreign, orders.data, couriers.data, zoneCourierIds]);
  // Zonada bitta kuryer — o'sha oldindan tanlangan.
  const target = picked ?? (zoneCouriers.length === 1 ? zoneCouriers[0]! : null);
  const nothingToDo = plan !== null && isEmptyPlan(plan);

  useEffect(() => {
    if (nothingToDo && !reassign.running) onDone();
  }, [nothingToDo, reassign.running, onDone]);

  const move = async () => {
    if (!plan || !target) return;
    const result = await reassign.run(plan.movableIds, target, "zone_pull");
    if (result && result.failed.length === 0 && plan.blockedCount === 0) onDone();
  };

  if (orders.isError || couriers.isError) {
    return (
      <Shell zoneName={zoneName}>
        <div className="px-5 py-4">
          <ErrorView
            message={errorMessage(orders.error ?? couriers.error, "Eski zakazlarni tekshirib bo'lmadi")}
            onRetry={() => {
              void orders.refetch();
              void couriers.refetch();
            }}
          />
        </div>
        <Footer>
          <Button variant="ghost" onClick={onDone}>
            Yopish
          </Button>
        </Footer>
      </Shell>
    );
  }

  if (!plan || nothingToDo) {
    return (
      <Shell zoneName={zoneName}>
        <div className="space-y-2 px-5 py-4" aria-busy>
          <p className="text-ink-muted text-meta">Qo&apos;shilgan tumanlardagi eski zakazlar tekshirilmoqda…</p>
          <Skeleton className="h-14 rounded-xl" />
          <Skeleton className="h-14 rounded-xl" />
        </div>
      </Shell>
    );
  }

  const movable = plan.movableIds.length;
  return (
    <Shell zoneName={zoneName}>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
        {movable > 0 ? (
          <div className="bg-subtle space-y-1.5 rounded-xl p-3">
            <p className="text-ink text-dense font-semibold">{`${movable} ta ochiq zakaz boshqa kuryerda turibdi`}</p>
            {districts.length > 0 ? (
              <p className="text-ink-muted text-meta">
                {"Tumanlar: "}
                <span data-no-translit>{districts.map(districtLabel).join(", ")}</span>
              </p>
            ) : null}
            <ul className="space-y-0.5">
              {plan.fromCouriers.map((row) => (
                <li key={row.id} className="text-ink-muted flex justify-between gap-3 text-meta">
                  <span className="truncate" data-no-translit>
                    {row.fullName}
                  </span>
                  <span className="tabular">{`${row.count} ta`}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {plan.blockedCount > 0 ? (
          <p role="status" className="bg-warn-soft text-warn flex items-start gap-2 rounded-xl px-3 py-2 text-meta">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {`${plan.blockedCount} tasini kuryer yakunlagan («qaytaraman» yoki «yetkazdim») — ular o'tkazilmaydi, kerak bo'lsa tekshiruvdan keyin qo'lda almashtirasiz.`}
          </p>
        ) : null}
        {orders.data?.truncated ? (
          <p role="status" className="text-ink-faint text-meta">
            Zakaz juda ko&apos;p — faqat birinchi 1000 tasi ko&apos;rildi.
          </p>
        ) : null}
        {movable > 0 ? (
          <>
            <p className="text-ink text-dense font-semibold">
              {zoneCouriers.length === 0 ? "Zonada kuryer yo'q — kimga berilsin?" : "Kimga o'tkazilsin?"}
            </p>
            <CourierPicker
              couriers={couriers}
              picked={target}
              onPick={setPicked}
              disabled={reassign.running}
              preferredIds={zoneCourierIds}
            />
          </>
        ) : null}
      </div>
      <Footer>
        <p className="text-ink-muted min-w-0 flex-1 text-meta" aria-live="polite">
          {reassign.progress ? `O'tkazilmoqda… ${reassign.progress.done}/${reassign.progress.total}` : null}
        </p>
        <Button variant="ghost" onClick={onDone} disabled={reassign.running}>
          {movable > 0 ? "Kerak emas" : "Tushunarli"}
        </Button>
        {movable > 0 ? (
          <Button onClick={() => void move()} disabled={!target || reassign.running}>
            {reassign.running ? <LoaderCircle className="animate-spin" /> : <ArrowRightLeft />}
            {`${movable} ta zakazni o'tkazish`}
          </Button>
        ) : null}
      </Footer>
    </Shell>
  );
}

function Shell({ zoneName, children }: { zoneName: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-line border-b px-5 pt-5 pb-4">
        <p className="text-brand text-meta font-semibold" data-no-translit>
          {zoneName}
        </p>
        <DialogTitle className="text-ink text-title">Eski zakazlar ham yangi kuryerga o&apos;tsinmi?</DialogTitle>
        <DialogDescription className="text-ink-muted mt-1 text-meta">
          Zona saqlandi. Qo&apos;shilgan tumanlarning yetkazilmagan zakazlari eski kuryerda qolgan bo&apos;lishi mumkin.
        </DialogDescription>
      </div>
      {children}
    </div>
  );
}

function Footer({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-line bg-surface pb-safe-4 flex flex-wrap items-center justify-end gap-2 border-t px-5 pt-3.5">
      {children}
    </div>
  );
}
