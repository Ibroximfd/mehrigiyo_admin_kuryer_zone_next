"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, PackageX } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, inputClass } from "@/components/kit/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { updateChiefCancelReason } from "@/features/chief/api";
import { canEditCancelReason, cancelFixErrors, cancelFixFailure, initialCancelReason } from "@/features/chief/cancel-fix";
import type { CancelFixField } from "@/features/chief/cancel-fix";
import { FIX_NOTE_MAX } from "@/features/chief/closed-fix";
import { hasErrors } from "@/features/chief/order-action-rules";
import type { FieldErrors } from "@/features/chief/order-action-rules";
import { storeOrderDetail } from "@/features/chief/order-cache";
import { CANCEL_REASONS, CANCEL_REASON_NEEDS_NOTE, cancelReasonLabel } from "@/features/orders/cancel-reasons";
import type { CancelReason } from "@/features/orders/cancel-reasons";
import type { LogistOrder } from "@/features/orders/types";
import { useSalesCenters } from "@/features/sales-centers/use-sales-centers";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

/**
 * «Atkaz sababi» — atkaz zakazda sabab va izoh. Logistsiz (`auto_confirm`)
 * filial zakazida bosh kuryer sababni tuzatadi (hujjat 187 §7); boshqa
 * filialda uni logist tuzatadi — tugma chizilmaydi.
 */
export function CancelReasonRow({ order }: { order: LogistOrder }) {
  const [open, setOpen] = useState(false);
  const { centers } = useSalesCenters();
  if (order.status !== "cancelled") return null;
  const label = cancelReasonLabel(order.cancel?.reason);
  const note = order.cancel?.note?.trim() ?? "";
  const editable = canEditCancelReason(order, centers);
  if (!label && !note && !editable) return null;

  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-ink-muted shrink-0">Atkaz sababi</dt>
      <dd className="flex min-w-0 flex-col items-end gap-0.5 text-right">
        <span className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
          <span className="text-ink">{label || "—"}</span>
          {editable ? (
            <Button size="xs" variant="outline" onClick={() => setOpen(true)}>
              <PackageX />
              O&apos;zgartirish
            </Button>
          ) : null}
        </span>
        {note ? (
          <span className="text-ink-faint text-meta" data-no-translit>
            {note}
          </span>
        ) : null}
      </dd>
      {open ? <CancelReasonDialog order={order} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

function CancelReasonDialog({ order, onClose }: { order: LogistOrder; onClose: () => void }) {
  const queryClient = useQueryClient();
  const current = { reason: order.cancel?.reason ?? null, note: order.cancel?.note ?? null };
  const [reason, setReason] = useState<CancelReason | "">(() => initialCancelReason(current.reason));
  const [note, setNote] = useState(current.note ?? "");
  const [touched, setTouched] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors<CancelFixField>>({});
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const formErrors = cancelFixErrors({ reason, note }, current);
  const valid = !hasErrors(formErrors);
  const errorOf = (field: CancelFixField) => (touched ? formErrors[field] : undefined) ?? serverErrors[field];
  const currentLabel = cancelReasonLabel(current.reason);

  const save = useMutation({
    mutationFn: () => updateChiefCancelReason(order.id, { reason, note }),
    onSuccess: (detail) => {
      storeOrderDetail(queryClient, detail);
      toast.success(`${order.orderNumber} — atkaz sababi o'zgardi`);
      onClose();
    },
    onError: (error) => {
      const failure = cancelFixFailure(error, "Atkaz sababini o'zgartirishda xatolik");
      setServerErrors(failure.fields);
      setServerMessage(hasErrors(failure.fields) ? null : failure.message);
      // Qulf yoki filial sozlamasi o'zgargan — tugma holati yangilansin.
      if (failure.kind === "locked" || failure.kind === "not_auto_confirm") {
        void queryClient.invalidateQueries({ queryKey: queryKeys.chief });
      }
    },
  });

  return (
    <Dialog open onOpenChange={(next) => (next || save.isPending ? null : onClose())}>
      <DialogContent className="sm:max-w-md">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setTouched(true);
            setServerMessage(null);
            if (valid && !save.isPending) save.mutate();
          }}
        >
          <DialogTitle className="flex items-center gap-2">
            <PackageX className="text-brand size-4" aria-hidden />
            Atkaz sababi
          </DialogTitle>
          <DialogDescription>
            <span data-no-translit>{order.orderNumber}</span>
            {" · zakaz logistsiz yopilgan, sababni siz tuzatasiz."}
          </DialogDescription>

          <fieldset className="mt-4" disabled={save.isPending}>
            <legend className="text-ink mb-2 text-dense font-medium">Sabab</legend>
            {currentLabel ? (
              <p className="text-ink-faint text-meta mb-2">
                {"Hozirgi: "}
                <span className="text-ink-muted">{currentLabel}</span>
              </p>
            ) : null}
            <div className="flex flex-col gap-1.5">
              {CANCEL_REASONS.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-dense",
                    reason === option.value ? "border-brand bg-brand-soft text-ink" : "border-line text-ink-muted hover:bg-subtle",
                  )}
                >
                  <input
                    type="radio"
                    name="cancel-reason"
                    checked={reason === option.value}
                    onChange={() => {
                      setReason(option.value);
                      setServerErrors((errors) => ({ ...errors, cancel_reason: undefined }));
                      setServerMessage(null);
                    }}
                    className="accent-brand"
                  />
                  <span className="min-w-0 flex-1">{option.label}</span>
                </label>
              ))}
            </div>
            {errorOf("cancel_reason") ? (
              <p role="alert" className="text-danger text-meta mt-1.5 font-medium">
                {errorOf("cancel_reason")}
              </p>
            ) : null}
          </fieldset>

          <Field
            label="Izoh"
            htmlFor="cancel-reason-note"
            className="mt-3"
            error={errorOf("cancel_note")}
            hint={reason === CANCEL_REASON_NEEDS_NOTE ? "Majburiy — «Boshqa sabab» uchun" : "Ixtiyoriy"}
          >
            <input
              id="cancel-reason-note"
              value={note}
              maxLength={FIX_NOTE_MAX}
              disabled={save.isPending}
              aria-invalid={Boolean(errorOf("cancel_note"))}
              onChange={(event) => {
                setNote(event.target.value);
                setServerErrors((errors) => ({ ...errors, cancel_note: undefined }));
              }}
              className={inputClass}
            />
          </Field>

          <p className="text-ink-faint text-meta mt-3">Manzil sonini bu yerda o&apos;zgartirib bo&apos;lmaydi — uni logist tuzatadi.</p>

          {serverMessage ? (
            <p role="alert" className="bg-danger-soft text-danger text-meta mt-4 rounded-lg px-3 py-2 font-medium">
              {serverMessage}
            </p>
          ) : null}

          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={save.isPending} onClick={onClose}>
              Bekor qilish
            </Button>
            <Button type="submit" disabled={save.isPending || (touched && !valid)}>
              {save.isPending ? <LoaderCircle className="animate-spin" /> : null}
              Saqlash
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
