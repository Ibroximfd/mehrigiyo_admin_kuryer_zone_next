"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { HandCoins, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, inputClass } from "@/components/kit/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { FieldErrors } from "@/features/chief/order-action-rules";
import { formatMoneyInput, formatSom, parseMoneyInput, todayIso } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

import { createHandover } from "../api";
import { HANDOVER_NOTE_MAX, handoverErrors, handoverFailure } from "../handover";
import type { HandoverField } from "../handover";
import type { DrillRange } from "../links";

/**
 * «Topshirdim» (187 §5): bosh kuryer `own` filialga topshirgan pulni yozadi.
 * Bir kunda bir nechta yozuv yig'iladi; ortiqcha topshirish mumkin (qarz
 * manfiy bo'lib keyingi kunga o'tadi). `client_action_id` oyna ochilganda bir
 * marta yaratiladi — tarmoq uzilib qayta bosilsa ham ikkinchi yozuv tushmaydi.
 */
export function HandoverDialog({
  filial,
  range,
  onClose,
}: {
  filial: { id: number; name: string; since: string | null };
  range: DrillRange;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const today = todayIso();
  const [clientActionId] = useState(() => crypto.randomUUID());
  const [date, setDate] = useState(range.dateTo < today ? range.dateTo : today);
  const [amountText, setAmountText] = useState("");
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors<HandoverField>>({});
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const amount = parseMoneyInput(amountText);
  const formErrors = handoverErrors({ date, amount, note }, { today, since: filial.since });
  const valid = Object.keys(formErrors).length === 0;
  const errorOf = (field: HandoverField) => (touched ? formErrors[field] : undefined) ?? serverErrors[field];
  const clearServer = (field: HandoverField) => {
    setServerErrors((errors) => ({ ...errors, [field]: undefined }));
    setServerMessage(null);
  };

  const save = useMutation({
    mutationFn: () => createHandover(filial.id, { date, amount, note, clientActionId }, range),
    onSuccess: () => {
      toast.success(`Topshirildi: ${formatSom(amount)}`, { description: filial.name });
      void queryClient.invalidateQueries({ queryKey: queryKeys.chiefFilialReports });
      onClose();
    },
    onError: (error) => {
      const failure = handoverFailure(error, "Topshirilgan pulni yozishda xatolik");
      setServerErrors(failure.fields);
      setServerMessage(failure.message);
      if (failure.stale) void queryClient.invalidateQueries({ queryKey: queryKeys.chiefFilialReports });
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
            <HandCoins className="text-brand size-4" aria-hidden />
            Topshirdim
          </DialogTitle>
          <DialogDescription>
            <span data-no-translit>{filial.name}</span>
            {" · filialga topshirgan pulingiz qarzdan ayiriladi."}
          </DialogDescription>

          <fieldset className="mt-4 flex flex-col gap-3" disabled={save.isPending}>
            <Field label="Sana" htmlFor="handover-date" error={errorOf("date")}>
              <input
                id="handover-date"
                type="date"
                value={date}
                max={today}
                min={filial.since ?? undefined}
                aria-invalid={Boolean(errorOf("date"))}
                onChange={(event) => {
                  setDate(event.target.value);
                  clearServer("date");
                }}
                className={inputClass}
              />
            </Field>
            <Field label="Summa" htmlFor="handover-amount" error={errorOf("amount")} hint="So'mda">
              <input
                id="handover-amount"
                inputMode="numeric"
                autoComplete="off"
                value={amountText}
                aria-invalid={Boolean(errorOf("amount"))}
                onChange={(event) => {
                  setAmountText(formatMoneyInput(event.target.value));
                  clearServer("amount");
                }}
                className={inputClass}
                autoFocus
              />
            </Field>
            <Field label="Izoh" htmlFor="handover-note" error={errorOf("note")} hint="Ixtiyoriy — kimga, qanday">
              <input
                id="handover-note"
                value={note}
                maxLength={HANDOVER_NOTE_MAX}
                aria-invalid={Boolean(errorOf("note"))}
                onChange={(event) => {
                  setNote(event.target.value);
                  clearServer("note");
                }}
                className={inputClass}
              />
            </Field>
          </fieldset>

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
              Yozish
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
