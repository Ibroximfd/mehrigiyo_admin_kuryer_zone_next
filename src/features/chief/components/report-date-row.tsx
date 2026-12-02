"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, inputClass } from "@/components/kit/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { updateChiefReportDate } from "@/features/chief/api";
import {
  FIX_NOTE_MAX,
  REPORT_DATE_FIELDS,
  closedFixFailure,
  reportDateErrors,
  reportDayOptions,
  shownLockedReason,
} from "@/features/chief/closed-fix";
import type { ReportDateField } from "@/features/chief/closed-fix";
import { hasErrors } from "@/features/chief/order-action-rules";
import type { FieldErrors } from "@/features/chief/order-action-rules";
import { storeOrderDetail } from "@/features/chief/order-cache";
import type { ReportDateRange } from "@/features/orders/closed-fix";
import type { LogistOrder } from "@/features/orders/types";
import { todayIso } from "@/lib/format";
import { dayTitle } from "@/lib/iso-day";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

/**
 * «Hisobot kuni» — yetkazilgan yoki atkaz zakazning sotuvi, skladi va puli
 * yozilgan kun (hujjat 164 §2, javob 166 §2). Bosh kuryer uni server bergan
 * oraliqda o'zgartiradi (`report_date_editable`); yopiq bo'lsa — sababi.
 * «Jarayonda» zakazda kun yo'q (`order_not_closed`) — qator chizilmaydi.
 */
export function ReportDateRow({ order }: { order: LogistOrder }) {
  const [open, setOpen] = useState(false);
  const closed = order.status === "delivered" || order.status === "cancelled";
  if (!closed || !order.reportDate) return null;
  const range = order.reportDateRange;
  const lockText = range ? null : shownLockedReason(order.reportDateLockedReason);

  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-ink-muted shrink-0">Hisobot kuni</dt>
      <dd className="flex min-w-0 flex-col items-end gap-0.5 text-right">
        <span className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
          <span className="text-ink tabular">{dayTitle(order.reportDate)}</span>
          {range ? (
            <Button size="xs" variant="outline" onClick={() => setOpen(true)}>
              <CalendarDays />
              O&apos;zgartirish
            </Button>
          ) : null}
        </span>
        {lockText ? <span className="text-ink-faint text-meta">{lockText}</span> : null}
      </dd>
      {open && range ? (
        <ReportDateDialog order={order} current={order.reportDate} range={range} onClose={() => setOpen(false)} />
      ) : null}
    </div>
  );
}

function ReportDateDialog({
  order,
  current,
  range,
  onClose,
}: {
  order: LogistOrder;
  current: string;
  range: ReportDateRange;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [day, setDay] = useState(current);
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors<ReportDateField>>({});
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const formErrors = reportDateErrors({ day, note }, range, current);
  const valid = !hasErrors(formErrors);
  const errorOf = (field: ReportDateField) => (touched ? formErrors[field] : undefined) ?? serverErrors[field];
  const today = todayIso();

  const save = useMutation({
    mutationFn: () => updateChiefReportDate(order.id, { reportDate: day, note }),
    onSuccess: (detail) => {
      storeOrderDetail(queryClient, detail);
      toast.success(`${order.orderNumber} — hisobot kuni o'zgardi`, {
        description: "Sotuv, sklad va kuryer puli shu kunga ko'chdi",
      });
      onClose();
    },
    onError: (error) => {
      const failure = closedFixFailure(error, REPORT_DATE_FIELDS, "Hisobot kunini o'zgartirishda xatolik");
      setServerErrors(failure.fields);
      setServerMessage(hasErrors(failure.fields) ? null : failure.message);
      // Qulf (masalan, yangi kun uchun «Oldim» bosilgan) — qator holati yangilansin.
      if (failure.kind === "locked") void queryClient.invalidateQueries({ queryKey: queryKeys.chief });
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
            <CalendarDays className="text-brand size-4" aria-hidden />
            Hisobot kuni
          </DialogTitle>
          <DialogDescription>
            <span data-no-translit>{order.orderNumber}</span>
            {" · sotuv, sklad va kuryer puli tanlangan kunga ko'chadi."}
          </DialogDescription>

          <fieldset className="mt-4" disabled={save.isPending}>
            <legend className="text-ink mb-2 text-dense font-medium">Kun</legend>
            <div className="flex flex-col gap-1.5">
              {reportDayOptions(range).map((option) => (
                <label
                  key={option}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-dense",
                    day === option ? "border-brand bg-brand-soft text-ink" : "border-line text-ink-muted hover:bg-subtle",
                  )}
                >
                  <input
                    type="radio"
                    name="report-day"
                    checked={day === option}
                    onChange={() => {
                      setDay(option);
                      setServerErrors((errors) => ({ ...errors, report_date: undefined }));
                      setServerMessage(null);
                    }}
                    className="accent-brand"
                  />
                  <span className="tabular min-w-0 flex-1">{dayTitle(option)}</span>
                  {option === current ? <span className="text-ink-faint text-meta">Hozirgi</span> : null}
                  {option === today && option !== current ? <span className="text-ink-faint text-meta">Bugun</span> : null}
                </label>
              ))}
            </div>
            {errorOf("report_date") ? (
              <p role="alert" className="text-danger text-meta mt-1.5 font-medium">
                {errorOf("report_date")}
              </p>
            ) : (
              <p className="text-ink-faint text-meta mt-1.5">Pul tasdiqlangan («Oldim») kunga o&apos;tkazib bo&apos;lmaydi</p>
            )}
          </fieldset>

          <Field label="Izoh" htmlFor="report-day-note" className="mt-3" error={errorOf("note")} hint="Ixtiyoriy — tarixga yoziladi">
            <input
              id="report-day-note"
              value={note}
              maxLength={FIX_NOTE_MAX}
              disabled={save.isPending}
              aria-invalid={Boolean(errorOf("note"))}
              onChange={(event) => {
                setNote(event.target.value);
                setServerErrors((errors) => ({ ...errors, note: undefined }));
              }}
              className={inputClass}
            />
          </Field>

          {serverMessage ? (
            <p role="alert" className="bg-danger-soft text-danger text-meta mt-4 rounded-lg px-3 py-2 font-medium">
              {serverMessage}
            </p>
          ) : null}

          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={save.isPending} onClick={onClose}>
              Bekor qilish
            </Button>
            <Button type="submit" disabled={save.isPending || day === current || (touched && !valid)}>
              {save.isPending ? <LoaderCircle className="animate-spin" /> : null}
              Saqlash
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
