"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, Lock, SearchX, ServerCog, TriangleAlert, WifiOff } from "lucide-react";

import { FilterChips } from "@/components/kit/filter-chips";
import { NextPageSentinel } from "@/components/kit/next-page-sentinel";
import { SelectField } from "@/components/kit/select-field";
import { EmptyView, ErrorView, TableSkeleton } from "@/components/kit/state-views";
import { Button } from "@/components/ui/button";
import { fetchChiefCouriers } from "@/features/chief/api";
import { errorMessage } from "@/lib/api-client";
import { isAccessDenied, isEndpointMissing } from "@/lib/api-availability";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { TRANSFER_STATUS_FILTER_LABELS, TRANSFER_STATUS_FILTERS, visibleTransferRows } from "../types";
import type { TransferStatusFilter } from "../types";
import { useCourierTransfers, useTransferFilters, useTransferPendingCount } from "../use-courier-transfers";
import { TransferList } from "./transfer-list";

const BOX = "border-line bg-surface rounded-2xl border";

/**
 * «Kuryer almashish» (hujjat 203 §7.4): bosh kuryer jamoasidagi uzatish so'rovlari —
 * faqat ko'rish, tasdiqlash va rad etish logistda. Filtr (holat, kuryer) URLda.
 * Holatlar: skelet · bo'sh · topilmadi · xato + qayta urinish · oflayn · tayyor.
 * Ro'yxat soket hodisasi bilan o'zi yangilanadi (`CourierTransferLive`).
 */
export function TransferListView() {
  const { filters, filtered, setStatus, setCourier, clear } = useTransferFilters();
  const list = useCourierTransfers(filters);
  const pending = useTransferPendingCount();
  const couriers = useQuery({ queryKey: queryKeys.chiefCouriers, queryFn: ({ signal }) => fetchChiefCouriers(signal) });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <FilterChips<TransferStatusFilter>
          label="Holat"
          options={TRANSFER_STATUS_FILTERS.map((value) => ({
            value,
            label: TRANSFER_STATUS_FILTER_LABELS[value],
            // Son — serverning `pending_count` i; saytda sanalmaydi.
            count: value === "pending" ? (pending.data ?? undefined) : undefined,
          }))}
          value={filters.status}
          onChange={setStatus}
          className="min-w-0 flex-1"
        />
        <SelectField
          label="Kuryer"
          allLabel="Hamma kuryer"
          value={filters.courierId === null ? null : String(filters.courierId)}
          options={(couriers.data ?? []).map((courier) => ({ value: String(courier.id), label: courier.fullName, translate: false }))}
          onChange={(value) => setCourier(value === null ? null : Number(value))}
          className="lg:w-56"
        />
      </div>
      <TransferListBody list={list} filtered={filtered} onClear={clear} />
    </div>
  );
}

function TransferListBody({
  list,
  filtered,
  onClear,
}: {
  list: ReturnType<typeof useCourierTransfers>;
  filtered: boolean;
  onClear: () => void;
}) {
  if (list.data === undefined) {
    if (list.isError) {
      if (isAccessDenied(list.error)) {
        return (
          <EmptyView
            Icon={Lock}
            title="Kuryer almashish sizga ochilmagan"
            description="Bo'lim bosh kuryer akkauntida ochiladi."
            className={BOX}
          />
        );
      }
      if (isEndpointMissing(list.error)) {
        return (
          <EmptyView
            Icon={ServerCog}
            title="Kuryer almashish backend'ni kutmoqda"
            description="Server bu bo'limni chiqarishi bilan so'rovlar shu yerda ko'rinadi. Qolgan bo'limlar odatdagidek ishlaydi."
            className={BOX}
          />
        );
      }
      return (
        <ErrorView
          message={errorMessage(list.error, "Kuryer almashish so'rovlarini yuklashda xatolik")}
          onRetry={() => void list.refetch()}
          className={BOX}
        />
      );
    }
    // Internet yo'q va kesh ham yo'q: so'rov to'xtab turadi — cheksiz skelet o'rniga sababi aytiladi.
    if (list.fetchStatus === "paused") {
      return (
        <EmptyView
          Icon={WifiOff}
          title="Internet aloqasi yo'q"
          description="Ulanish tiklanishi bilan ma'lumot o'zi yuklanadi."
          className={BOX}
        />
      );
    }
    return <TableSkeleton rows={5} className="border-line overflow-hidden rounded-2xl border" />;
  }

  const rows = visibleTransferRows(list.data.pages.flatMap((page) => page.rows));
  const total = list.data.pages[0]?.count ?? null;

  if (rows.length === 0) {
    return filtered ? (
      <EmptyView
        Icon={SearchX}
        title="Bu filtr bo'yicha so'rov yo'q"
        description="Holat yoki kuryer filtrini o'zgartiring."
        action={
          <Button variant="outline" onClick={onClear}>
            Filtrni tozalash
          </Button>
        }
        className={BOX}
      />
    ) : (
      <EmptyView
        Icon={ArrowLeftRight}
        title="Ochiq so'rov yo'q"
        description="Kuryer ilovada «Boshqa kuryerga berish» ni bossa, so'rov shu yerda chiqadi. Tasdiqlash va rad etish — logistda."
        className={BOX}
      />
    );
  }

  return (
    <>
      {/* Keshdagi ro'yxat ko'rinib turadi; internet uzilganini panel ustidagi umumiy ogohlantirish aytadi. */}
      {list.isRefetchError || list.isFetchNextPageError ? (
        <p role="status" className="bg-warn-soft text-warn flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-3.5 py-2 text-meta font-medium">
          <TriangleAlert aria-hidden className="size-4 shrink-0" />
          <span className="min-w-0 flex-1">Yangilab bo&apos;lmadi — ko&apos;rsatilgani oxirgi yuklangan holat</span>
          <Button size="sm" variant="outline" onClick={() => void list.refetch()}>
            Qayta urinish
          </Button>
        </p>
      ) : null}
      <div className={cn(BOX, "overflow-hidden")}>
        <p className="text-ink-faint border-line border-b px-4 py-2 text-meta">
          {total !== null ? <span>{`${total} ta so'rov`}</span> : null}
          {total !== null ? " · " : null}
          <span>Tasdiqlash va rad etish — logistda, bu yerda faqat kuzatasiz</span>
        </p>
        <TransferList rows={rows} />
        <NextPageSentinel
          hasMore={list.hasNextPage}
          isLoading={list.isFetchingNextPage}
          onLoadMore={() => void list.fetchNextPage()}
        />
      </div>
    </>
  );
}
