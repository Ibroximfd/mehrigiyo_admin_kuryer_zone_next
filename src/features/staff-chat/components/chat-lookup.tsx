"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Copy, Phone, Receipt, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { copyPhone } from "@/components/kit/linkified-text";
import type { LinkActions } from "@/components/kit/linkified-text";
import { StatusPill } from "@/components/kit/status-pill";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { shortOrderNumber } from "@/features/chief/order-view";
import { orderStatusInfo } from "@/features/orders/types";
import { lookupOrders } from "@/features/staff-chat/api";
import { lookupOutcome, orderLookupQuery, phoneLookupQuery } from "@/features/staff-chat/chief-chat";
import type { ChatLookupOrder, ChatLookupQuery } from "@/features/staff-chat/chief-chat";
import { staffChatErrorMessage } from "@/features/staff-chat/error-hints";
import { isEndpointMissing } from "@/lib/api-availability";
import { formatDateTime, formatPhone, formatSom, parseDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { ROUTES } from "@/lib/routes";

/**
 * Xabardagi zakaz raqami yoki telefon bosilganda (185 §3.9): server qidiradi,
 * natija shu yerda hal bo'ladi — bitta zakaz darhol ochiladi, bir nechtasi
 * ro'yxat oynasida, topildi-yu ko'rinmasa «sizda ko'rinmaydi», umuman
 * bo'lmasa «topilmadi». Eski server (`lookup/` yo'q) — avvalgi xatti-harakat:
 * zakaz ro'yxat qidiruvida ochiladi, telefon nusxalanadi. Logist saytidagi
 * bilan bir xil (bosh kuryerda zakaz `/?order=` oynasida ochiladi).
 */
type ListState = { query: ChatLookupQuery; orders: ChatLookupOrder[]; more: number; hidden: number };

export function useChatLookup({
  enabled,
  onOpenOrder,
}: {
  enabled: boolean;
  onOpenOrder?: (orderId: string) => void;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [list, setList] = useState<ListState | null>(null);
  const running = useRef<string | null>(null);

  const openOrder = useCallback(
    (orderId: string) => (onOpenOrder ? onOpenOrder(orderId) : router.push(ROUTES.orderDetail(orderId))),
    [onOpenOrder, router],
  );

  const run = useCallback(
    async (query: ChatLookupQuery, fallback: () => void) => {
      const key = `${query.type}:${query.value}`;
      // Ikki marta tez bosish ikki so'rov bermaydi.
      if (running.current === key) return;
      running.current = key;
      try {
        const result = await queryClient.fetchQuery({
          queryKey: queryKeys.staffChatLookup(query.type, query.value),
          queryFn: ({ signal }) => lookupOrders(query, signal),
          staleTime: 30_000,
        });
        const outcome = lookupOutcome(result);
        switch (outcome.kind) {
          case "open":
            openOrder(outcome.order.id);
            return;
          case "list":
            setList({ query, orders: outcome.orders, more: outcome.more, hidden: result.hiddenCount });
            return;
          case "hidden":
            toast.info(
              query.type === "phone" ? "Bu raqamdagi zakazlar sizda ko'rinmaydi" : "Bu zakaz sizda ko'rinmaydi",
            );
            return;
          case "none":
            if (query.type === "phone") {
              toast.info("Bu raqam bo'yicha zakaz topilmadi", {
                action: { label: "Nusxalash", onClick: () => void copyPhone(query.value) },
              });
            } else {
              toast.info("Zakaz topilmadi");
            }
            return;
        }
      } catch (error) {
        if (isEndpointMissing(error)) fallback();
        else toast.error(staffChatErrorMessage(error, "Zakazni qidirib bo'lmadi"));
      } finally {
        running.current = null;
      }
    },
    [openOrder, queryClient],
  );

  const actions = useMemo<LinkActions | null>(() => {
    if (!enabled) return null;
    return {
      onOrder: (orderNumber) => {
        const query = orderLookupQuery(orderNumber);
        if (query) void run(query, () => router.push(ROUTES.orderSearch(query.value)));
      },
      onPhone: (digits) => {
        const query = phoneLookupQuery(digits);
        if (query) void run(query, () => void copyPhone(digits));
        else void copyPhone(digits);
      },
    };
  }, [enabled, router, run]);

  const dialog = (
    <LookupDialog
      state={list}
      onClose={() => setList(null)}
      onOpen={(orderId) => {
        setList(null);
        openOrder(orderId);
      }}
    />
  );

  return { actions, dialog };
}

function LookupDialog({
  state,
  onClose,
  onOpen,
}: {
  state: ListState | null;
  onClose: () => void;
  onOpen: (orderId: string) => void;
}) {
  const isPhone = state?.query.type === "phone";
  const phone = isPhone && state ? formatPhone(state.query.value) : "";

  return (
    <Dialog open={state !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-11/12 w-full flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-lg"
      >
        <header className="flex items-center gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-ink text-title font-bold">
              {isPhone ? "Shu raqamdagi zakazlar" : "Mos kelgan zakazlar"}
            </DialogTitle>
            <DialogDescription className="text-ink-muted mt-0.5 truncate text-dense" data-no-translit>
              {isPhone ? phone : state ? `#${state.query.value}` : ""}
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" aria-label="Yopish" className="size-11 shrink-0 rounded-lg">
              <X className="size-4.5" />
            </Button>
          </DialogClose>
        </header>

        {isPhone && state ? (
          <div className="flex gap-2 px-5 pb-3">
            <Button variant="outline" size="sm" asChild>
              <a href={`tel:+${state.query.value}`}>
                <Phone aria-hidden />
                Qo&apos;ng&apos;iroq qilish
              </a>
            </Button>
            <Button variant="outline" size="sm" onClick={() => void copyPhone(state.query.value)}>
              <Copy aria-hidden />
              Nusxalash
            </Button>
          </div>
        ) : null}

        <div className="border-line border-b" />

        <ul className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-3 py-2">
          {state?.orders.map((order) => (
            <li key={order.id}>
              <LookupRow order={order} onOpen={() => onOpen(order.id)} />
            </li>
          ))}
        </ul>

        {state && (state.more > 0 || state.hidden > 0) ? (
          <footer className="border-line text-ink-muted space-y-0.5 border-t px-5 py-3 text-meta">
            {state.more > 0 ? <p>{`Yana ${state.more} ta zakaz bor — eng yangi 20 tasi ko'rsatildi`}</p> : null}
            {state.hidden > 0 ? <p>{`Yana ${state.hidden} ta zakaz sizda ko'rinmaydi`}</p> : null}
          </footer>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function LookupRow({ order, onOpen }: { order: ChatLookupOrder; onOpen: () => void }) {
  const status = orderStatusInfo(order.status);
  const created = parseDate(order.createdAt);
  const meta = [order.districtName, order.courierName, order.filialName].filter(Boolean).join(" · ");

  return (
    <button
      type="button"
      onClick={onOpen}
      className="hover:bg-subtle focus-visible:ring-brand/40 flex w-full items-start gap-3 rounded-xl px-2 py-2.5 text-left outline-none transition-colors focus-visible:ring-2"
    >
      <span className="bg-brand-soft text-brand mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg">
        <Receipt className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="text-ink tabular truncate text-body font-semibold" title={order.orderNumber} data-no-translit>
            #{shortOrderNumber(order.orderNumber)}
          </span>
          <StatusPill label={status.label} color={status.color} size="sm" />
        </span>
        <span className="text-ink-muted block truncate text-dense" data-no-translit>
          {order.clientName || "Mijoz ko'rsatilmagan"}
        </span>
        {meta ? (
          <span className="text-ink-faint block truncate text-meta" data-no-translit>
            {meta}
          </span>
        ) : null}
      </span>
      <span className="shrink-0 text-right">
        {order.payableAmount !== null ? (
          <span className="text-ink tabular block text-dense font-semibold">{formatSom(order.payableAmount)}</span>
        ) : null}
        {created ? (
          <span className="text-ink-faint tabular block text-meta">{formatDateTime(created)}</span>
        ) : null}
      </span>
    </button>
  );
}
