"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  ArrowRightLeft,
  Combine,
  FileSpreadsheet,
  Inbox,
  LoaderCircle,
  MapPin,
  MapPinned,
  MapPinOff,
  SearchX,
  Send,
  Siren,
  Store,
  Truck,
  Undo2,
  UserPlus,
  Users,
  Wand2,
} from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/kit/confirm-dialog";
import { FilterChips } from "@/components/kit/filter-chips";
import { ProductThumbs } from "@/components/kit/product-thumb";
import { EmptyView, ErrorView, TableSkeleton } from "@/components/kit/state-views";
import { StatusPill } from "@/components/kit/status-pill";
import { NextPageSentinel } from "@/components/kit/next-page-sentinel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { assignChiefOrder, fetchChiefOrders } from "@/features/chief/api";
import type { ChiefMe, ChiefOrderScope } from "@/features/chief/types";
import { dispatchFilters } from "@/features/chief/order-params";
import { ORDER_SORT_LABELS } from "@/features/chief/order-sort";
import { isActiveUrgent } from "@/features/chief/urgent";
import { useOrderFilters } from "@/features/chief/use-order-filters";
import { useUrgentOrders } from "@/features/chief/use-urgent-orders";
import { formatDeliveryAddress } from "@/features/orders/address";
import { isTransferPending } from "@/features/orders/courier-transfer";
import { isInReview, reviewLabel, reviewRequesterText } from "@/features/orders/review";
import { orderStatusInfo } from "@/features/orders/types";
import type { LogistOrder } from "@/features/orders/types";
import { StopsSheet } from "@/features/stops/components/stops-sheet";
import { useRowActivation } from "@/hooks/use-row-activation";
import { ApiError, errorMessage } from "@/lib/api-client";
import { formatPhone, formatSom } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { canAttachAfterDelivery } from "../delivered-reassign";
import { useOwnCourierIds } from "../use-own-courier-ids";
import { districtBadge, zoneMovedBadge } from "../district-view";
import { fieldErrors } from "../order-action-rules";
import { addressChangedBy, isOpenOrder, productsPreview, shortOrderNumber } from "../order-view";
import { isSelectable, selectionActions } from "../selection-actions";
import { useReassign } from "../use-reassign";
import { AttachCourierDialog } from "./attach-courier-dialog";
import { AutoAssignPreview } from "./auto-assign-preview";
import { BulkAssignDialog } from "./bulk-assign-dialog";
import { ChiefAssignDialog } from "./chief-assign-dialog";
import { CourierOrdersExcelButton } from "./courier-orders-excel-button";
import { CourierOrdersShareButton } from "./courier-orders-share-button";
import { OrderDetailSheet } from "./order-detail-sheet";
import { OrderFilters } from "./order-filters";
import { OrderProductsLine } from "./order-products-line";
import { ReopenOrdersDialog } from "./reopen-dialog";
import { SelectedAssignDialog } from "./selected-assign-dialog";
import { SelectionBar } from "./selection-bar";
import { UrgentSection } from "./urgent-section";

/**
 * Bosh kuryer zakazlari (§5a, 2-bosqich): holat chiplari, qidiruv va
 * filtrlar (URLda), kartada mahsulotlar. Bir bosish zakazni belgilaydi, ikki
 * bosish (yoki Enter) — to'liq detal (egasi, 2026-11-30); belgilanganlar
 * pastdagi panel bilan birga beriladi, almashtiriladi yoki kuryerdan olinadi.
 * Avto-taqsimlash avval reja ko'rsatadi, tasdiqlangach yuboradi.
 */
export function ChiefOrders({ me }: { me: ChiefMe }) {
  const queryClient = useQueryClient();
  const controls = useOrderFilters();
  const { scope, filters } = controls;
  const [openId, setOpenId] = useQueryState("order", parseAsString);
  const [assigning, setAssigning] = useState<LogistOrder | null>(null);
  // Yetkazilgan, kuryersiz yopilgan zakazga kuryerni keyin biriktirish (hujjat 125 C).
  const [attaching, setAttaching] = useState<LogistOrder | null>(null);
  // Yashirin o'rinni (bosh kuryerning o'zi) haqiqiy kuryerdan ajratish uchun — 125 C.
  const ownCourierIds = useOwnCourierIds();
  const [planning, setPlanning] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  // «Birlashtirish» oynasi (hujjat 188) — takliflar va birlashtirilgan manzillar.
  const [merging, setMerging] = useState(false);
  // Shoshilinch zakaz oddiy ro'yxat filtrida bo'lmasligi mumkin — detal uchun nusxa shundan olinadi.
  const urgent = useUrgentOrders();

  // Filtr va tartib — faqat serverda (60-javob); sayt o'zi saralamaydi.
  // Excel/PDF ham shu so'rov bilan (hujjat 213) — ro'yxat va fayl bitta manbadan.
  const listQuery = { scope, ...filters };
  const orders = useInfiniteQuery({
    queryKey: queryKeys.chiefOrders(listQuery),
    queryFn: ({ pageParam, signal }) => fetchChiefOrders({ ...listQuery, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last, all) => (last.hasMore ? all.length + 1 : undefined),
  });
  const rows = orders.data?.pages.flatMap((page) => page.orders) ?? [];
  const total = orders.data?.pages[0]?.count ?? 0;
  // Ro'yxat bo'sh — faylda ham zakaz yo'q (server `404 no_orders`), tugma behuda so'rov yubormaydi.
  const listEmpty = orders.isSuccess && total === 0;
  // Summa son bo'lmasa server `400 fields.amount_min/max` qaytaradi — maydon ostida ko'rsatiladi.
  const amountError = orders.isError ? amountFieldError(orders.error) : null;
  const filtered = controls.activeCount > 0 || controls.hasQuery;
  // Taqsimlash ekrandagi filtrni `filters` qilib yuboradi — ko'ringan va beriladigan zakazlar bir xil (hujjat 68).
  const toDispatch = dispatchFilters(filters);
  // «Shu mijoz» filtri ham `filters` da ishlaydi (192 §3.3) — ommaviy berish har doim ochiq.
  const showDispatch = scope === "incoming";
  // Son — ro'yxatdagi `count`; yuklanayotganda tugma o'chiq turadi.
  const dispatchCount = orders.isSuccess ? total : 0;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.chief });
    void queryClient.invalidateQueries({ queryKey: ["orders"] });
  };

  /*
   * Belgilanganlar — faqat id. Ro'yxat (holat yoki filtr) almashsa tanlov
   * tozalanadi: ko'rinmaydigan zakazga amal qilinmasin.
   */
  const listKey = JSON.stringify(queryKeys.chiefOrders(listQuery));
  const [selection, setSelection] = useState<{ key: string; ids: ReadonlySet<string> }>({ key: listKey, ids: new Set() });
  const selectedIds = selection.key === listKey ? selection.ids : EMPTY_IDS;
  const setSelected = (update: (ids: ReadonlySet<string>) => ReadonlySet<string>) =>
    setSelection((current) => ({ key: listKey, ids: update(current.key === listKey ? current.ids : EMPTY_IDS) }));
  const toggleSelected = (id: string) =>
    setSelected((ids) => {
      const next = new Set(ids);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const selectedOrders = rows.filter((order) => selectedIds.has(order.id));
  const actions = selectionActions(selectedOrders);
  const selectable = rows.filter(isSelectable);
  const [assigningSelected, setAssigningSelected] = useState<typeof rows | null>(null);
  // Yo'lga qaytarish (javob 166): bosilgan paytdagi tanlov — oyna ochiqligida ro'yxat yangilansa ham o'zgarmaydi.
  const [reopening, setReopening] = useState<{ orders: LogistOrder[]; leftOut: LogistOrder[] } | null>(null);
  const [confirmTake, setConfirmTake] = useState(false);
  const take = useReassign();
  const dropSelected = (ids: readonly string[]) =>
    setSelected((current) => new Set([...current].filter((id) => !ids.includes(id))));

  const unassign = useMutation({
    mutationFn: (order: LogistOrder) => assignChiefOrder(order.id, null),
    onSuccess: ({ order }) => {
      toast.success(`${order.orderNumber} — yana «Kelganlar» da`);
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error, "Kuryerdan olishda xatolik")),
  });

  return (
    <div className="flex flex-col gap-3">
      <UrgentSection canDispatch onOpen={(orderId) => void setOpenId(orderId)} onAssign={setAssigning} />
      <div className="flex flex-wrap items-center gap-2">
        <FilterChips<ChiefOrderScope>
          label="Holat"
          options={[
            { value: "incoming", label: "Kelganlar", count: me.summary.incoming },
            { value: "active", label: "Faoliyatda", count: me.summary.active },
            { value: "delivered", label: "Yetkazilgan" },
            { value: "all", label: "Hammasi" },
          ]}
          value={scope}
          onChange={(next) => controls.set({ scope: next === "incoming" ? null : next })}
          className="min-w-0 flex-1"
        />
        {/*
          Ekrandagi ro'yxat faylda (hujjat 213): Excel yuklab olish va PDF ni Telegram'ga ulashish
          (egasi, 2026-12-07) — ro'yxat so'rovining aynan o'sha filtrlari bilan, kuryer shart emas.
        */}
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <CourierOrdersExcelButton query={listQuery} disabled={listEmpty} />
          <CourierOrdersShareButton query={listQuery} disabled={listEmpty} />
        </div>
        <Button variant="outline" onClick={() => setMerging(true)} className="w-full sm:w-auto">
          <Combine />
          Birlashtirish
        </Button>
        {showDispatch ? (
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <Button variant="outline" disabled={dispatchCount === 0} onClick={() => setBulkOpen(true)}>
              <Send />
              <span className="truncate">{`Kuryerga berish (${dispatchCount})`}</span>
            </Button>
            <Button disabled={dispatchCount === 0} onClick={() => setPlanning(true)}>
              <Wand2 />
              <span className="truncate">{`Avto taqsimlash (${dispatchCount})`}</span>
            </Button>
          </div>
        ) : null}
      </div>

      <OrderFilters me={me} controls={controls} amountError={amountError} />

      {orders.isPending ? (
        <TableSkeleton rows={6} className="border-line overflow-hidden rounded-2xl border" />
      ) : orders.isError ? (
        <ErrorView
          message={errorMessage(orders.error, "Zakazlarni yuklashda xatolik")}
          onRetry={() => void orders.refetch()}
          className="border-line bg-surface rounded-2xl border"
        />
      ) : rows.length === 0 && filtered ? (
        <EmptyView
          Icon={SearchX}
          title="Hech narsa topilmadi"
          description="Qidiruv yoki filtrlarni o'zgartiring."
          action={
            <Button variant="outline" onClick={controls.clear}>
              Filtrni tozalash
            </Button>
          }
          className="border-line bg-surface rounded-2xl border"
        />
      ) : rows.length === 0 ? (
        <EmptyView
          Icon={Inbox}
          title={scope === "incoming" ? "Kelgan zakaz yo'q" : "Zakaz yo'q"}
          description={
            scope === "incoming" ? "Logist zakazni sizga bersa shu yerda paydo bo'ladi." : "Bu ro'yxatda hozircha zakaz yo'q."
          }
          className="border-line bg-surface rounded-2xl border"
        />
      ) : (
        <div className="border-line bg-surface overflow-hidden rounded-2xl border">
          <p className="text-ink-faint border-line border-b px-4 py-2 text-meta">
            <span>{`${total} zakaz`}</span>
            {" · "}
            <span>{ORDER_SORT_LABELS[controls.selection.sort]}</span>
          </p>
          <ul className={cn("divide-line divide-y", selectedOrders.length > 0 && "pb-24 md:pb-16")}>
            {rows.map((order) => (
              <ChiefOrderRow
                key={order.id}
                order={order}
                selected={selectedIds.has(order.id)}
                onToggle={() => toggleSelected(order.id)}
                canAttach={canAttachAfterDelivery(order, ownCourierIds)}
                busy={unassign.isPending && unassign.variables?.id === order.id}
                onOpen={() => void setOpenId(order.id)}
                onAssign={() => setAssigning(order)}
                onUnassign={() => unassign.mutate(order)}
                onAttach={() => setAttaching(order)}
              />
            ))}
          </ul>
          <NextPageSentinel
            hasMore={orders.hasNextPage}
            isLoading={orders.isFetchingNextPage}
            onLoadMore={() => void orders.fetchNextPage()}
          />
        </div>
      )}

      <StopsSheet open={merging} onClose={() => setMerging(false)} onOpenOrder={(orderId) => void setOpenId(orderId)} />
      <OrderDetailSheet
        orderId={openId}
        fallback={
          rows.find((order) => order.id === openId) ?? urgent.board?.orders.find((order) => order.id === openId) ?? null
        }
        canDispatch
        regions={me.regions}
        onClose={() => void setOpenId(null)}
        onAssign={setAssigning}
        onAttach={setAttaching}
      />
      <ChiefAssignDialog order={assigning} onClose={() => setAssigning(null)} />
      <AttachCourierDialog order={attaching} onClose={() => setAttaching(null)} />
      {planning ? <AutoAssignPreview filters={toDispatch} filtered={filtered} onClose={() => setPlanning(false)} /> : null}
      <SelectionBar
        count={selectedOrders.length}
        selectableCount={selectable.length}
        actions={actions}
        canDispatch
        progress={take.progress}
        onSelectAll={() => setSelected(() => new Set(selectable.map((order) => order.id)))}
        onClear={() => setSelected(() => EMPTY_IDS)}
        onAssign={() => setAssigningSelected(actions.assignable)}
        onTake={() => setConfirmTake(true)}
        onReopen={() => setReopening({ orders: actions.reopenable, leftOut: actions.notReopenable })}
      />
      {reopening ? (
        <ReopenOrdersDialog
          orders={reopening.orders}
          leftOut={reopening.leftOut}
          onClose={() => setReopening(null)}
          onDone={dropSelected}
        />
      ) : null}
      <SelectedAssignDialog
        orders={assigningSelected}
        isReassign={actions.isReassign}
        onClose={() => setAssigningSelected(null)}
        onDone={dropSelected}
      />
      <ConfirmDialog
        open={confirmTake}
        onOpenChange={setConfirmTake}
        title={`${actions.takeable.length} ta zakazni kuryerdan olasizmi?`}
        description="Zakazlar yana «Kelganlar» ga qaytadi, keyin boshqa kuryerga berasiz."
        consequence="Kuryerlar bu zakazlarni ilovada ko'rmay qoladi."
        confirmLabel="Kuryerdan olish"
        isPending={take.running}
        onConfirm={() => {
          const ids = actions.takeable.map((order) => order.id);
          setConfirmTake(false);
          void take.run(ids, null).then((result) => result && dropSelected(result.succeeded));
        }}
      />
      <BulkAssignDialog
        open={bulkOpen}
        count={dispatchCount}
        filters={toDispatch}
        filtered={filtered}
        onClose={() => setBulkOpen(false)}
      />
    </div>
  );
}

const EMPTY_IDS: ReadonlySet<string> = new Set();

function ChiefOrderRow({
  order,
  selected,
  onToggle,
  canAttach,
  busy,
  onOpen,
  onAssign,
  onUnassign,
  onAttach,
}: {
  order: LogistOrder;
  /** Belgilangan (bir marta bosilgan) — pastdagi panel uchun. */
  selected: boolean;
  onToggle: () => void;
  /** Yetkazilgan, haqiqiy kuryersiz yopilgan zakaz — «Kuryerni biriktirish» (125 C). */
  canAttach: boolean;
  busy: boolean;
  onOpen: () => void;
  onAssign: () => void;
  onUnassign: () => void;
  onAttach: () => void;
}) {
  const status = orderStatusInfo(order.status);
  const address = formatDeliveryAddress(order);
  const products = productsPreview(order);
  const changedBy = addressChangedBy(order);
  const landmark = order.deliveryInfo?.landmark ?? null;
  const district = districtBadge(order.zoning);
  const zoneMoved = zoneMovedBadge(order.zoning);
  // Sotgan markaz (`sales_filial`, 187/188); eski serverda — `filial`.
  const sellingFilial = order.salesFilial ?? order.filial;
  // Shu mijozning boshqa ochiq zakazi (188 §1) — faqat ochiq zakazda; son serverniki.
  const sameClient = isOpenOrder(order) ? order.sameClientOpen : null;
  // Bir bosish — belgilash, ikki bosish/Enter — detal; ichidagi tugmalar o'z ishini qiladi.
  const activation = useRowActivation<HTMLLIElement>({ onSelect: onToggle, onOpen });

  const courierLine = (
    <>
      <span className="inline-flex min-w-0 items-center gap-1">
        <Truck className="size-3.5 shrink-0" aria-hidden />
        {order.courier ? (
          <span className="truncate" data-no-translit>
            {order.courier.fullName}
          </span>
        ) : (
          <span>Kuryersiz</span>
        )}
      </span>
      {sellingFilial ? (
        <span className="text-ink-faint inline-flex min-w-0 items-center gap-1" title="Sotgan filial">
          <Store className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate" data-no-translit>
            {sellingFilial.name}
          </span>
        </span>
      ) : null}
    </>
  );

  return (
    <li
      {...activation}
      aria-current={selected || undefined}
      className={cn(
        "flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3.5 transition-colors sm:py-3",
        "focus-visible:outline-brand focus-visible:outline-2 focus-visible:-outline-offset-2",
        selected ? "bg-brand-soft outline-brand/60 outline-2 -outline-offset-2" : "hover:bg-subtle",
      )}
    >
      {/* Telefonda bir tegish detalni ochadi — belgilash shu katakcha bilan. */}
      <Checkbox
        checked={selected}
        onCheckedChange={onToggle}
        aria-label={`${order.orderNumber}: belgilash`}
        className="hidden shrink-0 pointer-coarse:flex"
      />
      <div className="min-w-0 flex-1 basis-64 text-left">
        <span className="flex items-start gap-2">
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
            {/* Telefonda qisqa raqam (kuryer ilovasidagidek), to'liq — kompyuterda. */}
            <span className="text-ink tabular text-dense font-semibold sm:hidden" data-no-translit>
              {`#${shortOrderNumber(order.orderNumber)}`}
            </span>
            <span className="text-ink tabular text-dense hidden font-semibold sm:inline" data-no-translit>
              {order.orderNumber}
            </span>
            <StatusPill label={status.label} color={status.color} size="sm" />
            {isActiveUrgent(order) ? <StatusPill label="Shoshilinch" color="var(--danger)" size="sm" Icon={Siren} /> : null}
            {/* Hujjat 203: kuryer boshqa kuryerga berishni so'ragan, logist tasdig'i kutilmoqda (faqat belgi). */}
            {isTransferPending(order.courierTransfer) ? (
              <StatusPill label="Kuryer almashish so'raldi" color="var(--warn)" size="sm" Icon={ArrowLeftRight} />
            ) : null}
            {/* 205 C2: kim so'ragani — belgi ustidagi izohda. */}
            {isInReview(order) ? (
              <span title={reviewRequesterText(order.review) ?? undefined} className="inline-flex">
                <StatusPill label={reviewLabel(order)} color="var(--order-review)" size="sm" />
              </span>
            ) : null}
            {changedBy ? <StatusPill label="Manzil o'zgardi" color="var(--warn)" size="sm" Icon={MapPinned} /> : null}
            {district ? <StatusPill label={district.label} color={district.color} size="sm" Icon={MapPinOff} /> : null}
            {zoneMoved ? <StatusPill label={zoneMoved.label} color={zoneMoved.color} size="sm" Icon={ArrowRightLeft} /> : null}
            {order.stopId !== null ? <StatusPill label="Birlashtirilgan" color="var(--brand)" size="sm" Icon={Combine} /> : null}
            {/* Fayldan yuklangan zakaz (javob 189 §2): `import` yoki `source: filial_import`. */}
            {order.importRef || order.source === "filial_import" ? (
              <StatusPill label="Fayldan" color="var(--info)" size="sm" Icon={FileSpreadsheet} />
            ) : null}
            {sameClient ? (
              <StatusPill label={`Shu mijozning yana ${sameClient.count} zakazi`} color="var(--warn)" size="sm" Icon={Users} />
            ) : null}
            <span className="text-ink hidden truncate text-dense sm:inline" data-no-translit>
              {order.client.fullName || formatPhone(order.client.phone)}
            </span>
          </span>
          <span className="text-ink tabular shrink-0 text-body font-semibold sm:hidden">{formatSom(order.payableAmount)}</span>
        </span>
        <span className="text-ink mt-1 block truncate text-dense sm:hidden" data-no-translit>
          {order.client.fullName || formatPhone(order.client.phone)}
        </span>
        {products.shown.length > 0 ? (
          <span className="mt-1.5 flex min-w-0 items-center gap-2">
            <ProductThumbs items={order.items} />
            <OrderProductsLine preview={products} className="text-ink-muted text-meta" />
          </span>
        ) : null}
        <span className="text-ink-faint mt-1 flex min-w-0 items-center gap-1 text-meta">
          <MapPin className="size-3 shrink-0" aria-hidden />
          <span className="truncate" data-no-translit>{address ?? "Manzil yo'q"}</span>
        </span>
        {landmark ? (
          <span className="text-ink-faint mt-0.5 block truncate text-meta">
            {"Mo'ljal: "}
            <span data-no-translit>{landmark}</span>
          </span>
        ) : null}
        <span className="text-ink-muted mt-1.5 flex min-w-0 items-center gap-3 text-meta sm:hidden">{courierLine}</span>
      </div>
      <span className="hidden shrink-0 flex-col items-end gap-0.5 text-meta sm:flex">
        <span className="text-ink tabular text-dense font-semibold">{formatSom(order.payableAmount)}</span>
        <span className="text-ink-muted flex flex-col items-end gap-0.5">{courierLine}</span>
      </span>
      {isOpenOrder(order) ? (
        <span className="grid w-full shrink-0 auto-cols-fr grid-flow-col gap-2 sm:flex sm:w-auto sm:justify-end sm:gap-1.5">
          {order.courier ? (
            <Button
              variant="outline"
              disabled={busy}
              onClick={onUnassign}
              title="Kuryerdan olib, «Kelganlar» ga qaytarish"
              className="sm:h-8 sm:px-3 sm:text-meta"
            >
              {busy ? <LoaderCircle className="animate-spin" /> : <Undo2 />}
              Olish
            </Button>
          ) : null}
          <Button
            variant={order.courier ? "outline" : "default"}
            onClick={onAssign}
            className="sm:h-8 sm:px-3 sm:text-meta"
          >
            <Truck />
            {order.courier ? "Almashtirish" : "Kuryerga berish"}
          </Button>
        </span>
      ) : null}
      {canAttach ? (
        <span className="grid w-full shrink-0 sm:flex sm:w-auto sm:justify-end">
          <Button variant="outline" onClick={onAttach} title="Zakazni kim yetkazganini yozish" className="sm:h-8 sm:px-3 sm:text-meta">
            <UserPlus />
            Kuryerni biriktirish
          </Button>
        </span>
      ) : null}
    </li>
  );
}

function amountFieldError(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.status !== 400) return null;
  const fields = fieldErrors(error.data, ["amount_min", "amount_max"] as const);
  return fields.amount_min ?? fields.amount_max ?? null;
}
