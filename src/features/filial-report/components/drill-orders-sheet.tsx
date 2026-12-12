"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { Inbox, Truck, X } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";

import { NextPageSentinel } from "@/components/kit/next-page-sentinel";
import { EmptyView, ErrorView, TableSkeleton } from "@/components/kit/state-views";
import { StatusPill } from "@/components/kit/status-pill";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { OrderDetailSheet } from "@/features/chief/components/order-detail-sheet";
import { cancelReasonLabel } from "@/features/orders/cancel-reasons";
import { orderStatusInfo } from "@/features/orders/types";
import type { LogistOrder } from "@/features/orders/types";
import { useSalesCenters } from "@/features/sales-centers/use-sales-centers";
import { errorMessage } from "@/lib/api-client";
import { formatPhone, formatSom, groupThousands } from "@/lib/format";
import { dayTitle } from "@/lib/iso-day";
import { queryKeys } from "@/lib/query-keys";

import { fetchDrillOrders } from "../api";
import { DRILL_LABELS, drillParams, isCurrentStateKind } from "../links";
import type { DrillKind, DrillRange } from "../links";
import { shownFilialName } from "../names";
import type { FilialNames } from "../names";

const NOOP = () => undefined;

/**
 * Son ostidagi zakazlar (178 A.4): `chief/orders/` 187 §3 parametrlari bilan —
 * ro'yxat soni kartadagi son bilan teng (216: kartaning hamma markazi —
 * `salesFilialIds`). Zakaz bosilsa — to'liq detal (o'sha oynaning o'zi: yo'lga
 * qaytarish, hisobot kuni, atkaz sababi). Berish va manzil amallari bu yerda
 * yo'q — ular «Zakazlar» bo'limida.
 */
export function DrillOrdersSheet({
  kind,
  filialId,
  salesFilialIds,
  range,
  names,
  onClose,
}: {
  kind: DrillKind;
  /** Karta (sarlavhadagi nom uchun). */
  filialId: number;
  /** Ro'yxat qaysi markazlar bo'yicha — kartaning `center_ids` i (`drillFilialIds`). */
  salesFilialIds: readonly number[];
  range: DrillRange;
  names: FilialNames;
  onClose: () => void;
}) {
  const [openId, setOpenId] = useQueryState("order", parseAsString);
  const { centers } = useSalesCenters();
  const center = centers?.find((item) => item.id === filialId) ?? null;
  const params = drillParams(kind, salesFilialIds, range);
  const orders = useInfiniteQuery({
    queryKey: queryKeys.chiefFilialDrill(params),
    queryFn: ({ pageParam, signal }) => fetchDrillOrders(params, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last, all) => (last.hasMore ? all.length + 1 : undefined),
  });
  const rows = orders.data?.pages.flatMap((page) => page.orders) ?? [];
  const total = orders.data?.pages[0]?.count ?? null;
  const filialName = center ? shownFilialName(names, center).name : `#${filialId}`;
  const periodText = isCurrentStateKind(kind)
    ? "hozirgi holat"
    : range.dateFrom === range.dateTo
      ? dayTitle(range.dateFrom)
      : `${dayTitle(range.dateFrom)} — ${dayTitle(range.dateTo)}`;

  return (
    <>
      <Sheet open onOpenChange={(next) => !next && onClose()}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="data-[side=right]:w-full data-[side=right]:sm:max-w-xl gap-0 overflow-y-auto p-0"
        >
          <header className="border-line bg-surface sticky top-0 z-10 flex items-start gap-2 border-b py-3 pr-3 pl-5 sm:pt-5 sm:pb-4">
            <div className="min-w-0 flex-1">
              <SheetTitle className="text-ink text-title">{DRILL_LABELS[kind]}</SheetTitle>
              <SheetDescription className="text-ink-muted mt-1 flex flex-wrap gap-x-2 text-meta">
                <span data-no-translit>{filialName}</span>
                <span>{`· ${periodText}`}</span>
                {total !== null ? <span className="tabular">{`· ${groupThousands(total)} zakaz`}</span> : null}
              </SheetDescription>
            </div>
            <Button variant="ghost" size="icon-lg" onClick={onClose} aria-label="Yopish" className="shrink-0">
              <X />
            </Button>
          </header>
          {orders.isPending ? (
            <TableSkeleton rows={6} />
          ) : orders.isError ? (
            <ErrorView message={errorMessage(orders.error, "Zakazlarni yuklashda xatolik")} onRetry={() => void orders.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyView Icon={Inbox} title="Zakaz yo'q" description="Bu son uchun ro'yxat bo'sh." />
          ) : (
            <>
              <ul className="divide-line divide-y">
                {rows.map((order) => (
                  <DrillRow key={order.id} order={order} onOpen={() => void setOpenId(order.id)} />
                ))}
              </ul>
              <NextPageSentinel
                hasMore={orders.hasNextPage}
                isLoading={orders.isFetchingNextPage}
                onLoadMore={() => void orders.fetchNextPage()}
              />
            </>
          )}
        </SheetContent>
      </Sheet>
      <OrderDetailSheet
        orderId={openId}
        fallback={rows.find((order) => order.id === openId) ?? null}
        canDispatch={false}
        regions={[]}
        onClose={() => void setOpenId(null)}
        onAssign={NOOP}
        onAttach={NOOP}
      />
    </>
  );
}

function DrillRow({ order, onOpen }: { order: LogistOrder; onOpen: () => void }) {
  const status = orderStatusInfo(order.status);
  const reason = order.status === "cancelled" ? cancelReasonLabel(order.cancel?.reason) : "";
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="hover:bg-subtle focus-visible:outline-brand flex w-full flex-col gap-1 px-5 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-ink tabular text-dense font-semibold" data-no-translit>
            {order.orderNumber}
          </span>
          <StatusPill label={status.label} color={status.color} size="sm" />
          <span className="text-ink tabular ml-auto text-dense font-semibold">{formatSom(order.payableAmount)}</span>
        </span>
        <span className="text-ink-muted truncate text-dense" data-no-translit>
          {order.client.fullName || formatPhone(order.client.phone) || "—"}
        </span>
        <span className="text-ink-faint flex min-w-0 items-center gap-1 text-meta">
          <Truck aria-hidden className="size-3.5 shrink-0" />
          {order.courier && !order.courier.isVirtual ? (
            <span className="truncate" data-no-translit>
              {order.courier.fullName}
            </span>
          ) : (
            <span>Kuryersiz</span>
          )}
          {reason ? <span className="truncate">{`· ${reason}`}</span> : null}
        </span>
      </button>
    </li>
  );
}
