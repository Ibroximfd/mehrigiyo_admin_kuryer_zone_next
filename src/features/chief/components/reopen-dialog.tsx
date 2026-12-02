"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, LoaderCircle, RotateCcw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, inputClass } from "@/components/kit/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { reopenChiefOrder, reopenChiefOrders } from "@/features/chief/api";
import type { ReopenInput } from "@/features/chief/api";
import { leftOutReasons, skipLabel } from "@/features/chief/bulk-reopen";
import type { ReopenSkip } from "@/features/chief/bulk-reopen";
import {
  FIX_NOTE_MAX,
  REOPEN_FIELDS,
  REOPEN_REASONS,
  REOPEN_REASON_LABELS,
  closedFixFailure,
  reopenErrors,
} from "@/features/chief/closed-fix";
import type { ReopenField, ReopenReason } from "@/features/chief/closed-fix";
import { hasErrors } from "@/features/chief/order-action-rules";
import type { FieldErrors } from "@/features/chief/order-action-rules";
import { storeOrderDetail } from "@/features/chief/order-cache";
import { isInReview, reviewLabel } from "@/features/orders/review";
import { orderStatusInfo } from "@/features/orders/types";
import type { LogistOrder } from "@/features/orders/types";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { shortOrderNumber } from "../order-view";

/**
 * «Yo'lga qaytarish» (hujjat 164, javob 166 §1): bosh kuryer «Yetkazildi»,
 * «Atkaz» yoki «Jarayonda» dagi o'z zakazini «Yo'lda»ga qaytaradi — o'sha
 * kuryerda qoladi, hisobotdan chiqadi (sotuv, sklad, kuryer puli qayta
 * hisoblanadi). Ruxsat va qulf — serverda; oyna sabab va izohni yig'adi.
 */

/** Sabab va izoh formasi — bitta va ko'p zakaz oynalari uchun bir xil. */
function useReopenForm() {
  const [reason, setReason] = useState<ReopenReason | "">("");
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors<ReopenField>>({});
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const formErrors = reopenErrors({ reason, note });
  const valid = !hasErrors(formErrors);
  return {
    reason,
    note,
    valid,
    touched,
    serverMessage,
    errorOf: (field: ReopenField) => (touched ? formErrors[field] : undefined) ?? serverErrors[field],
    setReason: (next: ReopenReason) => {
      setReason(next);
      setServerErrors({});
      setServerMessage(null);
    },
    setNote: (next: string) => {
      setNote(next);
      setServerErrors((current) => ({ ...current, note: undefined }));
      setServerMessage(null);
    },
    /** Yuborishdan oldin: xatolar ko'rinsin; forma to'g'ri bo'lsa — kiritilgan qiymat. */
    submit: (): ReopenInput | null => {
      setTouched(true);
      setServerMessage(null);
      return valid && reason ? { reason, note } : null;
    },
    /** Server xatosi oyna ichida: maydon xatosi maydon ostida, qolgani umumiy qatorda. */
    fail: (error: unknown) => {
      const failure = closedFixFailure(error, REOPEN_FIELDS, "Yo'lga qaytarishda xatolik");
      setServerErrors(failure.fields);
      setServerMessage(hasErrors(failure.fields) ? null : failure.message);
      return failure;
    },
  };
}

type ReopenForm = ReturnType<typeof useReopenForm>;

function ReasonFields({ form, disabled }: { form: ReopenForm; disabled: boolean }) {
  return (
    <>
      <fieldset className="mt-4" disabled={disabled}>
        <legend className="text-ink mb-2 text-dense font-medium">Sabab</legend>
        <div className="flex flex-col gap-1.5">
          {REOPEN_REASONS.map((item) => (
            <label
              key={item}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-dense",
                form.reason === item ? "border-brand bg-brand-soft text-ink" : "border-line text-ink-muted hover:bg-subtle",
              )}
            >
              <input
                type="radio"
                name="reopen-reason"
                checked={form.reason === item}
                onChange={() => form.setReason(item)}
                className="accent-brand"
              />
              {REOPEN_REASON_LABELS[item]}
            </label>
          ))}
        </div>
        {form.errorOf("reason") ? (
          <p role="alert" className="text-danger text-meta mt-1.5 font-medium">
            {form.errorOf("reason")}
          </p>
        ) : null}
      </fieldset>
      <Field
        label="Izoh"
        htmlFor="reopen-note"
        className="mt-3"
        error={form.errorOf("note")}
        hint={form.reason === "other" ? "«Boshqa sabab» uchun izoh majburiy" : "Ixtiyoriy — tarixga yoziladi, logist ko'radi"}
      >
        <textarea
          id="reopen-note"
          rows={2}
          value={form.note}
          maxLength={FIX_NOTE_MAX}
          disabled={disabled}
          required={form.reason === "other"}
          aria-invalid={Boolean(form.errorOf("note"))}
          onChange={(event) => form.setNote(event.target.value)}
          className={cn(inputClass, "h-auto py-2")}
        />
      </Field>
    </>
  );
}

function ServerMessage({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="bg-danger-soft text-danger text-meta mt-4 rounded-lg px-3 py-2 font-medium">
      {message}
    </p>
  );
}

/** Zakaz qaysi holatdan qaytadi: «Jarayonda» — kuryer natijasi, aks holda status. */
function closedStateLabel(order: LogistOrder): string {
  return isInReview(order) ? reviewLabel(order) : orderStatusInfo(order.status).label;
}

// ── Bitta zakaz (zakaz paneli) ─────────────────────────────────────────────

export function ReopenOrderDialog({
  order,
  courierName,
  onClose,
}: {
  order: LogistOrder;
  /** Haqiqiy kuryer ismi; kuryersiz yoki bosh kuryerning o'z o'rni — `null`. */
  courierName: string | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const form = useReopenForm();

  const send = useMutation({
    mutationFn: (input: ReopenInput) => reopenChiefOrder(order.id, input),
    onSuccess: (detail) => {
      storeOrderDetail(queryClient, detail);
      toast.success(`${order.orderNumber} — «Yo'lda»ga qaytarildi`, { description: "Hisobotdan chiqdi" });
      onClose();
    },
    onError: (error) => {
      // Qulf (masalan, shu orada «Oldim» bosildi) — tugma holati yangilansin.
      if (form.fail(error).kind === "locked") void queryClient.invalidateQueries({ queryKey: queryKeys.chief });
    },
  });

  return (
    <Dialog open onOpenChange={(next) => (next || send.isPending ? null : onClose())}>
      <DialogContent className="sm:max-w-md">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            const input = form.submit();
            if (input && !send.isPending) send.mutate(input);
          }}
        >
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="text-brand size-4" aria-hidden />
            Yo&apos;lga qaytarish
          </DialogTitle>
          <DialogDescription>
            <span data-no-translit>{order.orderNumber}</span>
            {" · "}
            <span>{closedStateLabel(order)}</span>
            {" → «Yo'lda»"}
          </DialogDescription>
          <div className="bg-warn-soft text-warn text-meta mt-4 flex flex-col gap-1 rounded-lg px-3 py-2 leading-relaxed">
            <p>Zakaz «Yo&apos;lda»ga qaytadi va hisobotdan chiqadi: sotuv, sklad va kuryer puli qayta hisoblanadi.</p>
            {courierName ? (
              <p>
                {"Kuryerda qoladi: "}
                <b className="font-semibold" data-no-translit>
                  {courierName}
                </b>
              </p>
            ) : (
              <p>Zakaz kuryersiz — o&apos;zingizda qoladi.</p>
            )}
          </div>
          <ReasonFields form={form} disabled={send.isPending} />
          <ServerMessage message={form.serverMessage} />
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={send.isPending} onClick={onClose}>
              Bekor qilish
            </Button>
            <Button type="submit" disabled={send.isPending || (form.touched && !form.valid)}>
              {send.isPending ? <LoaderCircle className="animate-spin" /> : <RotateCcw />}
              Yo&apos;lga qaytarish
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Belgilangan zakazlar (tanlash paneli) ───────────────────────────────────

type BulkOutcome = { reopened: number; skipped: ReopenSkip[] };

export function ReopenOrdersDialog({
  orders,
  leftOut,
  onClose,
  onDone,
}: {
  /** Ruxsati bor zakazlar (`canReopen`) — faqat shular yuboriladi. */
  orders: LogistOrder[];
  /** Belgilangan, lekin qaytarib bo'lmaydiganlar — sababi bilan aytiladi, yuborilmaydi. */
  leftOut: LogistOrder[];
  onClose: () => void;
  /** Qaytarilganlar — tanlovdan olinadi. */
  onDone: (reopenedIds: string[]) => void;
}) {
  const queryClient = useQueryClient();
  const form = useReopenForm();
  const [progress, setProgress] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<BulkOutcome | null>(null);
  const total = orders.length;

  const send = useMutation({
    mutationFn: (input: ReopenInput) =>
      reopenChiefOrders(
        orders.map((order) => order.id),
        input,
        setProgress,
      ),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.chief });
      if (result.reopened.length > 0) {
        toast.success(`${result.reopened.length} ta zakaz «Yo'lda»ga qaytarildi`, { description: "Hisobotdan chiqdi" });
      }
      onDone(result.reopened);
      if (result.skipped.length === 0) onClose();
      else setOutcome({ reopened: result.reopened.length, skipped: result.skipped });
    },
    onError: (error) => form.fail(error),
    onSettled: () => setProgress(null),
  });

  return (
    <Dialog open onOpenChange={(next) => (next || send.isPending ? null : onClose())}>
      <DialogContent className="sm:max-w-md">
        {outcome ? (
          <BulkOutcomeView outcome={outcome} orders={orders} onClose={onClose} />
        ) : (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              const input = form.submit();
              if (input && !send.isPending) send.mutate(input);
            }}
          >
            <DialogTitle className="flex items-center gap-2">
              <RotateCcw className="text-brand size-4" aria-hidden />
              {`Yo'lga qaytarish · ${total} ta zakaz`}
            </DialogTitle>
            <DialogDescription>Zakazlar o&apos;z kuryerlarida qoladi.</DialogDescription>
            <p className="bg-warn-soft text-warn text-meta mt-4 rounded-lg px-3 py-2 leading-relaxed">
              Zakazlar «Yo&apos;lda»ga qaytadi va hisobotdan chiqadi: sotuv, sklad va kuryer puli qayta hisoblanadi.
            </p>
            {leftOut.length > 0 ? <LeftOut orders={leftOut} /> : null}
            <ReasonFields form={form} disabled={send.isPending} />
            <ServerMessage message={form.serverMessage} />
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="ghost" disabled={send.isPending} onClick={onClose}>
                Bekor qilish
              </Button>
              <Button type="submit" disabled={send.isPending || (form.touched && !form.valid)}>
                {send.isPending ? <LoaderCircle className="animate-spin" /> : <RotateCcw />}
                {send.isPending && progress !== null && total > 0
                  ? `Qaytarilmoqda… ${progress}/${total}`
                  : `Yo'lga qaytarish (${total})`}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function LeftOut({ orders }: { orders: LogistOrder[] }) {
  return (
    <div className="border-line text-meta mt-3 rounded-lg border px-3 py-2">
      <p className="text-ink font-medium">{`${orders.length} ta zakaz yuborilmaydi:`}</p>
      <ul className="text-ink-muted mt-1 flex flex-col gap-0.5">
        {leftOutReasons(orders).map((group) => (
          <li key={group.label}>
            <span className="tabular">{`${group.count} ta`}</span>
            {" — "}
            <span>{group.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BulkOutcomeView({ outcome, orders, onClose }: { outcome: BulkOutcome; orders: LogistOrder[]; onClose: () => void }) {
  const byId = new Map(orders.map((order) => [order.id, order]));
  return (
    <div>
      <DialogTitle>Natija</DialogTitle>
      <DialogDescription>Qaytarilmagan zakazlar va sababi.</DialogDescription>
      {outcome.reopened > 0 ? (
        <p className="text-ink mt-4 flex items-center gap-2 text-dense">
          <CircleCheck className="text-ok size-4" aria-hidden />
          {`${outcome.reopened} ta zakaz «Yo'lda»ga qaytarildi`}
        </p>
      ) : null}
      <p className="text-ink mt-3 text-dense font-medium">{`${outcome.skipped.length} tasi qaytarilmadi:`}</p>
      <ul className="divide-line border-line mt-2 max-h-72 divide-y overflow-y-auto rounded-lg border">
        {outcome.skipped.map((skip) => {
          const order = byId.get(skip.orderId);
          return (
            <li key={skip.orderId} className="flex flex-col gap-0.5 px-3 py-2">
              <span className="text-ink tabular text-dense font-semibold" data-no-translit>
                {order ? `#${shortOrderNumber(order.orderNumber)}` : skip.orderId}
                {order?.client.fullName ? <span className="text-ink-muted font-normal">{` · ${order.client.fullName}`}</span> : null}
              </span>
              <span className="text-danger text-meta">{skipLabel(skip)}</span>
            </li>
          );
        })}
      </ul>
      <div className="mt-5 flex justify-end">
        <Button type="button" onClick={onClose}>
          Yopish
        </Button>
      </div>
    </div>
  );
}
