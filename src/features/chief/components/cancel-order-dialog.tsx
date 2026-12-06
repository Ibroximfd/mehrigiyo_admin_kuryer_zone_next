"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Ban, LoaderCircle, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cancelChiefOrder } from "@/features/chief/api";
import type { CancelFixField } from "@/features/chief/cancel-fix";
import { chiefCancelErrors, chiefCancelFailure } from "@/features/chief/chief-cancel";
import { hasErrors } from "@/features/chief/order-action-rules";
import type { FieldErrors } from "@/features/chief/order-action-rules";
import { storeOrderDetail } from "@/features/chief/order-cache";
import type { CancelReason } from "@/features/orders/cancel-reasons";
import type { LogistOrder } from "@/features/orders/types";
import { queryKeys } from "@/lib/query-keys";

import { CancelReasonFields } from "./cancel-reason-fields";

/**
 * Ochiq zakazni bekor qilish (javob 199 K1): fayldan kelgan yoki logistsiz
 * filial zakazi. Zakaz «Atkaz» bo'ladi; kuryerda bo'lsa, mahsulotni kuryer
 * bosh kuryerga qaytaradi (199 K2). Ko'rinish — `ConfirmDialog` tili:
 * xavf belgisi, oqibat alohida qatorda, xavfli tugma oxirida.
 */
export function CancelOrderDialog({ order, onClose }: { order: LogistOrder; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState<CancelReason | "">("");
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors<CancelFixField>>({});
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const formErrors = chiefCancelErrors({ reason, note });
  const valid = !hasErrors(formErrors);
  const errorOf = (field: CancelFixField) => (touched ? formErrors[field] : undefined) ?? serverErrors[field];

  const cancel = useMutation({
    mutationFn: () => cancelChiefOrder(order.id, { reason, note }),
    onSuccess: (detail) => {
      storeOrderDetail(queryClient, detail);
      toast.success(`${order.orderNumber} — zakaz bekor qilindi`);
      onClose();
    },
    onError: (error) => {
      const failure = chiefCancelFailure(error);
      setServerErrors(failure.fields);
      setServerMessage(hasErrors(failure.fields) ? null : failure.message);
      // Zakaz yopilgan yoki filial sozlamasi o'zgargan — tugma holati yangilansin.
      if (failure.kind === "locked" || failure.kind === "not_auto_confirm") {
        void queryClient.invalidateQueries({ queryKey: queryKeys.chief });
      }
    },
  });

  return (
    <Dialog open onOpenChange={(next) => (next || cancel.isPending ? null : onClose())}>
      <DialogContent className="sm:max-w-md">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setTouched(true);
            setServerMessage(null);
            if (valid && !cancel.isPending) cancel.mutate();
          }}
        >
          <div className="flex gap-3 pr-6">
            <span aria-hidden className="bg-danger-soft mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg">
              <Ban className="text-danger size-4.5" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-ink text-title">Zakazni bekor qilish</DialogTitle>
              <DialogDescription className="text-ink-muted text-dense tabular mt-1 truncate" data-no-translit>
                {order.orderNumber}
              </DialogDescription>
            </div>
          </div>

          <div className="bg-warn-soft text-warn text-meta mt-4 flex gap-2 rounded-lg px-3 py-2 leading-relaxed">
            <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            <p>
              {"Zakaz «Atkaz» bo'ladi va ochiq zakazlardan chiqadi."}
              {order.courier ? " Zakaz kuryerda — kuryer mahsulotni sizga qaytaradi." : null}
            </p>
          </div>

          <CancelReasonFields
            idPrefix="chief-cancel"
            reason={reason}
            note={note}
            disabled={cancel.isPending}
            errors={{ cancel_reason: errorOf("cancel_reason"), cancel_note: errorOf("cancel_note") }}
            onReasonChange={(next) => {
              setReason(next);
              setServerErrors((errors) => ({ ...errors, cancel_reason: undefined }));
              setServerMessage(null);
            }}
            onNoteChange={(next) => {
              setNote(next);
              setServerErrors((errors) => ({ ...errors, cancel_note: undefined }));
            }}
          />

          {serverMessage ? (
            <p role="alert" className="bg-danger-soft text-danger text-meta mt-4 rounded-lg px-3 py-2 font-medium">
              {serverMessage}
            </p>
          ) : null}

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" size="lg" disabled={cancel.isPending} onClick={onClose}>
              Yopish
            </Button>
            <Button type="submit" variant="destructive" size="lg" disabled={cancel.isPending || (touched && !valid)}>
              {cancel.isPending ? <LoaderCircle className="animate-spin" /> : <Ban />}
              Zakazni bekor qilish
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
