"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Combine, LoaderCircle, MapPin, Truck, Unlink, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { FilterChips } from "@/components/kit/filter-chips";
import { QueryStateView } from "@/components/kit/query-state";
import { EmptyView, TableSkeleton } from "@/components/kit/state-views";
import { StatusPill } from "@/components/kit/status-pill";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { orderStatusInfo } from "@/features/orders/types";
import { formatPhone, formatSom, groupThousands, todayIso } from "@/lib/format";
import { dayTitle } from "@/lib/iso-day";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { createStop, fetchStopSuggestions, fetchStops, removeOrderFromStop } from "../api";
import { isStaleStopError, stopErrorMessage } from "../error-hints";
import {
  STOP_STATUS_FILTERS,
  canDetachOrder,
  partialStopProgress,
  stopStatusLabel,
  suggestionKey,
  suggestionState,
} from "../types";
import type { DeliveryStop, StopOrder, StopStatusFilter, StopSuggestion } from "../types";

type Tab = "suggestions" | "stops";

const TABS: Array<{ value: Tab; label: string }> = [
  { value: "suggestions", label: "Takliflar" },
  { value: "stops", label: "Birlashtirilganlar" },
];

/**
 * «Birlashtirish» (hujjat 188): bir mijozning zakazlari — qaysi filialdan
 * bo'lmasin — bitta manzil bo'ladi, kuryer bir marta boradi. Takliflar va
 * birlashtirilgan manzillar serverdan; bosh kuryer uchun real vaqt hodisasi
 * yo'q (188 §7) — oyna ochilganda va har amaldan keyin qayta so'raladi.
 */
export function StopsSheet({
  open,
  onClose,
  onOpenOrder,
}: {
  open: boolean;
  onClose: () => void;
  onOpenOrder: (orderId: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("suggestions");
  const [date, setDate] = useState(todayIso);

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="data-[side=right]:w-full data-[side=right]:sm:max-w-xl gap-0 overflow-y-auto p-0"
      >
        <header className="border-line bg-surface sticky top-0 z-10 flex flex-col gap-3 border-b py-3 pr-3 pl-5 sm:pt-5 sm:pb-4">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <SheetTitle className="text-ink text-title flex items-center gap-2">
                <Combine aria-hidden className="text-brand size-5" />
                Birlashtirish
              </SheetTitle>
              <SheetDescription className="text-ink-muted mt-1 text-meta">
                Bir mijozning zakazlari bitta manzil bo&apos;ladi — kuryer bir marta boradi. Pul va hisobot har zakazda alohida.
              </SheetDescription>
            </div>
            <Button variant="ghost" size="icon-lg" onClick={onClose} aria-label="Yopish" className="shrink-0">
              <X />
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <FilterChips<Tab> label="Bo'lim" options={TABS} value={tab} onChange={setTab} className="min-w-0 flex-1" />
            <DayPicker value={date} onChange={setDate} />
          </div>
        </header>
        {open ? (
          tab === "suggestions" ? (
            <SuggestionsTab date={date} onOpenOrder={onOpenOrder} />
          ) : (
            <StopsTab date={date} onOpenOrder={onOpenOrder} />
          )
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

/** Kun: bo'sh — hamma kun (server `date` siz). */
function DayPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="flex items-center gap-1.5">
      <label className="border-line bg-surface text-ink flex h-(--control-h) items-center gap-1.5 rounded-lg border px-2.5 text-dense">
        <CalendarDays aria-hidden className="text-ink-faint size-4" />
        <span className="sr-only">Kun</span>
        <input type="date" value={value} onChange={(event) => onChange(event.target.value)} className="tabular bg-transparent outline-none" />
      </label>
      {value ? (
        <Button size="sm" variant="ghost" onClick={() => onChange("")}>
          Hamma kun
        </Button>
      ) : null}
    </div>
  );
}

function useRefreshChief() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.chief });
    void queryClient.invalidateQueries({ queryKey: ["orders"] });
  };
}

// ── Takliflar ──────────────────────────────────────────────────────────────

function SuggestionsTab({ date, onOpenOrder }: { date: string; onOpenOrder: (orderId: string) => void }) {
  const refresh = useRefreshChief();
  const suggestions = useQuery({
    queryKey: queryKeys.chiefStopSuggestions(date),
    queryFn: ({ signal }) => fetchStopSuggestions(date, signal),
  });
  const merge = useMutation({
    mutationFn: (input: { suggestion: StopSuggestion; courierId: number | null }) =>
      createStop(input.suggestion.orderIds, input.courierId),
    onSuccess: (_stop, input) => {
      toast.success(`${input.suggestion.orderIds.length} ta zakaz birlashtirildi`, { description: "Kuryer bir marta boradi" });
      refresh();
    },
    onError: (error) => {
      toast.error(stopErrorMessage(error, "Zakazlarni birlashtirishda xatolik"));
      if (isStaleStopError(error)) refresh();
    },
  });
  const pendingKey = merge.isPending && merge.variables ? suggestionKey(merge.variables.suggestion) : null;

  return (
    <div className="px-5 py-4">
      <QueryStateView
        query={suggestions}
        deniedTitle="Birlashtirish sizga ochilmagan"
        missingTitle="Birlashtirish serverda hali yo'q"
        skeleton={<TableSkeleton rows={4} />}
      >
        {(list) =>
          list.length === 0 ? (
            <EmptyView
              Icon={Combine}
              title="Birlashtiradigan zakaz yo'q"
              description={date ? "Bu kunda bir mijozning bir manzildagi ochiq zakazlari topilmadi." : "Bir mijozning bir manzildagi ochiq zakazlari topilmadi."}
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {list.map((suggestion) => (
                <SuggestionCard
                  key={suggestionKey(suggestion)}
                  suggestion={suggestion}
                  pending={pendingKey === suggestionKey(suggestion)}
                  disabled={merge.isPending}
                  onMerge={(courierId) => merge.mutate({ suggestion, courierId })}
                  onOpenOrder={onOpenOrder}
                />
              ))}
            </ul>
          )
        }
      </QueryStateView>
    </div>
  );
}

function SuggestionCard({
  suggestion,
  pending,
  disabled,
  onMerge,
  onOpenOrder,
}: {
  suggestion: StopSuggestion;
  pending: boolean;
  disabled: boolean;
  onMerge: (courierId: number | null) => void;
  onOpenOrder: (orderId: string) => void;
}) {
  const state = suggestionState(suggestion);
  const client = [suggestion.clientName, suggestion.clientPhone ? formatPhone(suggestion.clientPhone) : null].filter(Boolean).join(" · ");
  return (
    <li className="border-line bg-surface flex flex-col gap-2.5 rounded-2xl border p-3.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusPill
          label={suggestion.match === "phone_address" ? "Bir mijoz, bir manzil" : "Bir manzil, telefon boshqa"}
          color={suggestion.match === "phone_address" ? "var(--brand)" : "var(--warn)"}
          size="sm"
        />
        {suggestion.crossDay ? <StatusPill label="Turli kunlar" color="var(--ink-muted)" size="sm" /> : null}
        {suggestion.date ? <span className="text-ink-faint tabular ml-auto text-meta">{dayTitle(suggestion.date)}</span> : null}
      </div>
      {client ? (
        <p className="text-ink text-dense font-semibold" data-no-translit>
          {client}
        </p>
      ) : null}
      {suggestion.addressText ? (
        <p className="text-ink-muted flex items-start gap-1 text-meta">
          <MapPin aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <span data-no-translit>{suggestion.addressText}</span>
        </p>
      ) : null}
      <StopOrderList orders={suggestion.orders} onOpenOrder={onOpenOrder} />
      {state.kind === "ready" ? (
        <div className="flex flex-wrap items-center gap-2">
          {state.note ? <p className="text-ink-faint min-w-0 flex-1 text-meta">{state.note}</p> : <span className="flex-1" />}
          <Button size="sm" disabled={disabled} onClick={() => onMerge(state.courierId)}>
            {pending ? <LoaderCircle className="animate-spin" /> : <Combine />}
            {/* Amal tugmasi — fe'l: «Birlashtirish» lug'atda bo'lim nomi («Объединение»). */}
            Birlashtirib qo&apos;yish
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <p className="text-warn text-meta font-medium">Zakazlar har xil kuryerda — qaysi kuryerda qolsin:</p>
          <div className="flex flex-wrap gap-1.5">
            {state.couriers.map((courier) => (
              <Button key={courier.id} size="sm" variant="outline" disabled={disabled} onClick={() => onMerge(courier.id)}>
                {pending ? <LoaderCircle className="animate-spin" /> : <Truck />}
                <span data-no-translit>{courier.fullName || `#${courier.id}`}</span>
              </Button>
            ))}
          </div>
        </div>
      )}
    </li>
  );
}

// ── Birlashtirilgan manzillar ──────────────────────────────────────────────

function StopsTab({ date, onOpenOrder }: { date: string; onOpenOrder: (orderId: string) => void }) {
  const refresh = useRefreshChief();
  const [status, setStatus] = useState<StopStatusFilter>("open");
  const stops = useQuery({
    queryKey: queryKeys.chiefStopList({ status, date }),
    queryFn: ({ signal }) => fetchStops({ status, date }, signal),
  });
  const detach = useMutation({
    mutationFn: (input: { stop: DeliveryStop; order: StopOrder }) => removeOrderFromStop(input.stop.id, input.order.id),
    onSuccess: (stop, input) => {
      toast.success(`${input.order.orderNumber} — manzildan ajratildi`, {
        description: stop?.status === "cancelled" ? "Bitta zakaz qoldi — manzil tarqatildi" : undefined,
      });
      refresh();
    },
    onError: (error) => {
      toast.error(stopErrorMessage(error, "Zakazni manzildan ajratishda xatolik"));
      if (isStaleStopError(error)) refresh();
    },
  });

  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      <FilterChips<StopStatusFilter>
        label="Manzil holati"
        options={STOP_STATUS_FILTERS.map((item) => ({ value: item.value, label: item.label }))}
        value={status}
        onChange={setStatus}
      />
      <QueryStateView
        query={stops}
        deniedTitle="Birlashtirish sizga ochilmagan"
        missingTitle="Birlashtirish serverda hali yo'q"
        skeleton={<TableSkeleton rows={4} />}
      >
        {(list) =>
          list.length === 0 ? (
            <EmptyView Icon={Combine} title="Birlashtirilgan manzil yo'q" description="Takliflardan yoki berish oynasidan birlashtirilganlar shu yerda ko'rinadi." />
          ) : (
            <ul className="flex flex-col gap-3">
              {list.map((stop) => (
                <StopCard
                  key={stop.id}
                  stop={stop}
                  detachingId={detach.isPending ? (detach.variables?.order.id ?? null) : null}
                  disabled={detach.isPending}
                  onDetach={(order) => detach.mutate({ stop, order })}
                  onOpenOrder={onOpenOrder}
                />
              ))}
            </ul>
          )
        }
      </QueryStateView>
    </div>
  );
}

function StopCard({
  stop,
  detachingId,
  disabled,
  onDetach,
  onOpenOrder,
}: {
  stop: DeliveryStop;
  detachingId: string | null;
  disabled: boolean;
  onDetach: (order: StopOrder) => void;
  onOpenOrder: (orderId: string) => void;
}) {
  const progress = partialStopProgress(stop);
  return (
    <li className="border-line bg-surface flex flex-col gap-2.5 rounded-2xl border p-3.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <StatusPill
          label={stopStatusLabel(stop.status)}
          color={stop.status === "open" ? "var(--brand)" : stop.status === "delivered" ? "var(--ok)" : "var(--ink-muted)"}
          size="sm"
        />
        <span className="text-ink-muted tabular text-meta">{`${groupThousands(stop.ordersCount)} zakaz`}</span>
        {stop.payableTotal !== null ? (
          <span className="text-ink tabular ml-auto text-dense font-semibold">{formatSom(stop.payableTotal)}</span>
        ) : null}
      </div>
      {stop.addressText ? (
        <p className="text-ink flex items-start gap-1 text-dense">
          <MapPin aria-hidden className="text-ink-faint mt-0.5 size-3.5 shrink-0" />
          <span data-no-translit>{stop.addressText}</span>
        </p>
      ) : null}
      <p className="text-ink-faint flex flex-wrap items-center gap-x-2 text-meta">
        {stop.date ? <span className="tabular">{dayTitle(stop.date)}</span> : null}
        <span className="inline-flex items-center gap-1">
          <Truck aria-hidden className="size-3.5" />
          {stop.courier ? <span data-no-translit>{stop.courier.fullName || `#${stop.courier.id}`}</span> : <span>Kuryersiz</span>}
        </span>
        {progress ? <span className="text-warn">{`· ${progress.closed} tasi yopildi, ${progress.left} tasi qoldi`}</span> : null}
      </p>
      <StopOrderList
        orders={stop.orders}
        onOpenOrder={onOpenOrder}
        action={(order) =>
          canDetachOrder(stop, order) ? (
            <Button size="xs" variant="ghost" disabled={disabled} onClick={() => onDetach(order)}>
              {detachingId === order.id ? <LoaderCircle className="animate-spin" /> : <Unlink />}
              Ajratish
            </Button>
          ) : null
        }
      />
    </li>
  );
}

// ── Zakazlar ro'yxati (taklif va manzil uchun umumiy) ─────────────────────

function StopOrderList({
  orders,
  onOpenOrder,
  action,
}: {
  orders: readonly StopOrder[];
  onOpenOrder: (orderId: string) => void;
  action?: (order: StopOrder) => React.ReactNode;
}) {
  return (
    <ul className="border-line divide-line divide-y overflow-hidden rounded-xl border">
      {orders.map((order) => {
        const status = order.status ? orderStatusInfo(order.status) : null;
        return (
          <li key={order.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2">
            <button
              type="button"
              onClick={() => onOpenOrder(order.id)}
              className="text-ink hover:text-brand focus-visible:outline-brand tabular rounded text-dense font-semibold underline-offset-2 hover:underline focus-visible:outline-2"
              data-no-translit
            >
              {order.orderNumber || order.id.slice(0, 8)}
            </button>
            {status ? <StatusPill label={status.label} color={status.color} size="sm" /> : null}
            {order.salesFilial ? (
              <span className="text-ink-muted text-meta" data-no-translit>
                {order.salesFilial.name}
              </span>
            ) : null}
            <span className={cn("text-ink-faint inline-flex min-w-0 items-center gap-1 text-meta", !order.courier && "italic")}>
              <Truck aria-hidden className="size-3.5 shrink-0" />
              {order.courier ? (
                <span className="truncate" data-no-translit>
                  {order.courier.fullName}
                </span>
              ) : (
                <span>Kuryersiz</span>
              )}
            </span>
            <span className="ml-auto flex items-center gap-2">
              {order.payableAmount !== null ? (
                <span className="text-ink tabular text-dense font-semibold">{formatSom(order.payableAmount)}</span>
              ) : null}
              {action?.(order)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
