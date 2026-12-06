"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Combine, MapPinned, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { assignChiefOrder, fetchChiefCandidates } from "@/features/chief/api";
import { assignWarningToasts } from "@/features/chief/assign-toasts";
import { CourierCandidatesList } from "@/features/couriers/components/courier-candidates";
import type { CourierCandidate } from "@/features/couriers/candidates";
import { mergePartners, sameClientFilials } from "@/features/orders/same-client";
import type { LogistOrder } from "@/features/orders/types";
import { createStop } from "@/features/stops/api";
import { isStaleStopError, stopErrorMessage } from "@/features/stops/error-hints";
import { errorMessage } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { SameClientList } from "./same-client-list";

type AssignMode = "merge" | "single";

/**
 * Zakazni o'z kuryeriga berish — logistning nomzodlar oynasi bilan bir xil,
 * faqat manba bosh kuryer jamoasi (`chief/orders/{id}/candidates/`).
 *
 * Shu mijozning boshqa ochiq zakazi bo'lsa (188 §1, §3) — oyna buni aytadi va
 * «Birlashtirib berish» (hammasi tanlangan kuryerga, bitta manzil —
 * `POST chief/stops/`) yoki «Alohida berish» (oddiy `assign/`) ni tanlatadi.
 */
export function ChiefAssignDialog({
  order,
  onClose,
}: {
  order: LogistOrder | null;
  onClose: () => void;
}) {
  // Kuryeri bor zakaz (shoshilinch «Almashtirish», yo'ldagi) — oyna almashtirish deb ataladi.
  const current = order?.courier && !order.courier.isVirtual ? order.courier : null;
  return (
    <Dialog open={order !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[85vh] w-[30rem] max-w-[calc(100vw-2rem)] flex-col">
        <DialogTitle>{current ? "Kuryerni almashtirish" : "Kuryerga berish"}</DialogTitle>
        <DialogDescription>
          {/* Raqam lotinda qoladi — kirill rejimida «ОРД-…» bo'lib ketmasin. */}
          {order ? (
            <>
              <span data-no-translit>{order.orderNumber}</span>
              {current ? (
                <>
                  {" — hozir: "}
                  <span data-no-translit>{current.fullName}</span>
                </>
              ) : (
                " — jamoangizdan mos kuryer"
              )}
            </>
          ) : null}
        </DialogDescription>
        {/* Har zakaz uchun yangi holat — tanlov oldingi zakazdan qolmasin. */}
        {order ? <AssignBody key={order.id} order={order} onClose={onClose} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function AssignBody({ order, onClose }: { order: LogistOrder; onClose: () => void }) {
  const queryClient = useQueryClient();
  const partners = mergePartners(order);
  const [mode, setMode] = useState<AssignMode>("merge");
  const merging = mode === "merge" && partners.length > 0;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.chief });
    void queryClient.invalidateQueries({ queryKey: ["orders"] });
  };

  const assign = useMutation({
    mutationFn: async (candidate: CourierCandidate) => {
      if (merging) {
        await createStop([order.id, ...partners.map((partner) => partner.id)], candidate.courier.id);
        return { merged: true, warnings: [] as string[], moved: 0 };
      }
      const result = await assignChiefOrder(order.id, candidate.courier.id);
      return { merged: false, warnings: result.warnings, moved: result.stop?.orderIds.length ?? 0 };
    },
    onSuccess: (result, candidate) => {
      if (result.merged) {
        toast.success(`${order.orderNumber} · ${candidate.courier.fullName}`, {
          description: "Birlashtirildi · kuryer bir marta boradi",
        });
      } else {
        toast.success(`${order.orderNumber} · ${candidate.courier.fullName}`, {
          // Zakaz birlashtirilgan manzilda edi — butun manzil birga o'tdi (188 §3).
          description: result.moved > 1 ? `Birlashtirilgan manzil · ${result.moved} ta zakaz birga o'tdi` : undefined,
        });
        assignWarningToasts(result.warnings);
      }
      refresh();
      onClose();
    },
    onError: (error) => {
      if (merging) {
        // Xato bo'lsa server hech bir zakazni ko'chirmagan — «Alohida berish» bilan davom etsa bo'ladi.
        toast.error(stopErrorMessage(error, "Zakazlarni birlashtirishda xatolik"));
        if (isStaleStopError(error)) refresh();
        return;
      }
      toast.error(errorMessage(error, "Kuryerga biriktirishda xatolik"));
    },
  });

  return (
    <div className="scrollbar-thin -mx-1 mt-2 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1">
      {order.stopId !== null ? (
        <p className="bg-brand-soft text-ink flex items-start gap-2 rounded-xl px-3 py-2.5 text-meta">
          <MapPinned aria-hidden className="text-brand mt-0.5 size-4 shrink-0" />
          Zakaz birlashtirilgan manzilda — kuryer berilsa, manzildagi hamma zakaz shu kuryerga o&apos;tadi.
        </p>
      ) : null}
      {order.sameClientOpen ? (
        <SameClientNotice order={order} hasPartners={partners.length > 0} mode={mode} onMode={setMode} disabled={assign.isPending} />
      ) : null}
      <CourierCandidatesList
        orderId={order.id}
        currentCourierId={order.courier?.id ?? null}
        pendingCourierId={assign.isPending ? (assign.variables?.courier.id ?? null) : null}
        disabled={assign.isPending}
        onPick={(candidate) => assign.mutate(candidate)}
        source={{
          queryKey: queryKeys.chiefCandidates(order.id),
          fetch: fetchChiefCandidates,
        }}
      />
    </div>
  );
}

/**
 * «Shu mijozga yana {n} ta zakaz bor (markaz) — birlashtirib berasizmi?»
 * (188 §3). Son — serverniki (`same_client_open.count`). Birlashtirsa
 * bo'ladigan hamkor bo'lmasa (faqat telefon mos yoki boshqa manzilda) —
 * tanlov chiqmaydi, ro'yxat ogohlantirish bo'lib qoladi.
 */
function SameClientNotice({
  order,
  hasPartners,
  mode,
  onMode,
  disabled,
}: {
  order: LogistOrder;
  hasPartners: boolean;
  mode: AssignMode;
  onMode: (mode: AssignMode) => void;
  disabled: boolean;
}) {
  const info = order.sameClientOpen;
  if (!info) return null;
  const filials = sameClientFilials(info);
  return (
    <section className="border-warn/40 bg-warn-soft flex flex-col gap-2 rounded-xl border p-3">
      <p className="text-ink flex flex-wrap items-center gap-x-1.5 text-dense font-semibold">
        <Users aria-hidden className="text-warn size-4 shrink-0" />
        <span>{`Shu mijozga yana ${info.count} ta zakaz bor`}</span>
        {filials.length > 0 ? (
          <span className="text-ink-muted font-normal" data-no-translit>{`(${filials.join(", ")})`}</span>
        ) : null}
      </p>
      <SameClientList orders={info.orders} className="bg-surface" />
      {hasPartners ? (
        <fieldset className="flex flex-col gap-1.5" disabled={disabled}>
          <legend className="sr-only">Qanday berasiz</legend>
          <ModeOption
            active={mode === "merge"}
            onSelect={() => onMode("merge")}
            title="Birlashtirib berish"
            hint="Hammasi tanlangan kuryerga, bitta manzil — kuryer bir marta boradi"
            merge
          />
          <ModeOption
            active={mode === "single"}
            onSelect={() => onMode("single")}
            title="Alohida berish"
            hint="Faqat shu zakaz beriladi"
          />
        </fieldset>
      ) : (
        <p className="text-ink-muted text-meta">Birlashtirish uchun avval manzilni tuzating — zakaz detalida «Manzilni tuzatish».</p>
      )}
    </section>
  );
}

function ModeOption({
  active,
  onSelect,
  title,
  hint,
  merge = false,
}: {
  active: boolean;
  onSelect: () => void;
  title: string;
  hint: string;
  merge?: boolean;
}) {
  return (
    <label
      className={cn(
        "bg-surface flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2 text-dense",
        active ? "border-brand text-ink" : "border-line text-ink-muted hover:bg-subtle",
      )}
    >
      <input type="radio" name="assign-mode" checked={active} onChange={onSelect} className="accent-brand mt-1" />
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1.5 font-medium">
          {merge ? <Combine aria-hidden className="text-brand size-3.5" /> : null}
          {title}
        </span>
        <span className="text-ink-faint text-meta">{hint}</span>
      </span>
    </label>
  );
}
