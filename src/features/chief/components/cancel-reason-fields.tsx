"use client";

import { Check } from "lucide-react";
import { useRef } from "react";

import { Field, inputClass } from "@/components/kit/field";
import type { CancelFixField } from "@/features/chief/cancel-fix";
import { FIX_NOTE_MAX } from "@/features/chief/closed-fix";
import type { FieldErrors } from "@/features/chief/order-action-rules";
import { CANCEL_REASONS, CANCEL_REASON_NEEDS_NOTE } from "@/features/orders/cancel-reasons";
import type { CancelReason } from "@/features/orders/cancel-reasons";
import { cn } from "@/lib/utils";

/**
 * Atkaz sababi va izoh — server ro'yxati (192 §3.2) bir joyda. Atkaz sababini
 * tuzatish (187 §7) va ochiq zakazni bekor qilish (199 K1) oynalari ishlatadi.
 *
 * Sabablar — ikki ustunli ixcham tugmalar (to'qqiz qator ro'yxat telefonda
 * ekranni to'ldirardi); ichida haqiqiy radio — klaviatura va ekran o'quvchi
 * uchun. «Boshqa sabab» tanlansa, izoh maydoni o'zi fokuslanadi.
 */
export function CancelReasonFields({
  idPrefix,
  reason,
  note,
  errors,
  disabled,
  currentLabel,
  onReasonChange,
  onNoteChange,
}: {
  idPrefix: string;
  reason: CancelReason | "";
  note: string;
  errors: FieldErrors<CancelFixField>;
  disabled: boolean;
  /** Tuzatishda joriy sabab matni; bekor qilishda yo'q. */
  currentLabel?: string;
  onReasonChange: (reason: CancelReason) => void;
  onNoteChange: (note: string) => void;
}) {
  const noteRef = useRef<HTMLInputElement>(null);
  const noteRequired = reason === CANCEL_REASON_NEEDS_NOTE;

  return (
    <>
      <fieldset className="mt-5" disabled={disabled} aria-invalid={Boolean(errors.cancel_reason)}>
        <legend className="text-ink mb-2 flex w-full items-baseline justify-between gap-3 text-dense font-medium">
          Sabab
          {currentLabel ? (
            <span className="text-ink-faint text-meta font-normal">
              {"Hozirgi: "}
              <span className="text-ink-muted">{currentLabel}</span>
            </span>
          ) : null}
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {CANCEL_REASONS.map((option) => {
            const checked = reason === option.value;
            return (
              <label
                key={option.value}
                className={cn(
                  "relative flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-dense leading-snug",
                  "transition-colors duration-(--dur-micro) ease-out",
                  "has-focus-visible:ring-brand/30 has-focus-visible:ring-2",
                  checked
                    ? "border-brand bg-brand-soft text-ink font-medium"
                    : "border-line text-ink-muted hover:border-line-strong hover:bg-subtle hover:text-ink",
                  // To'qqizinchisi — «Boshqa sabab» — butun qator: izoh bilan birga o'qiladi.
                  option.value === CANCEL_REASON_NEEDS_NOTE && "col-span-2",
                )}
              >
                <input
                  type="radio"
                  name={`${idPrefix}-reason`}
                  value={option.value}
                  checked={checked}
                  onChange={() => {
                    onReasonChange(option.value);
                    if (option.value === CANCEL_REASON_NEEDS_NOTE) requestAnimationFrame(() => noteRef.current?.focus());
                  }}
                  className="sr-only"
                />
                <span className="min-w-0 flex-1">{option.label}</span>
                {checked ? <Check aria-hidden className="text-brand size-4 shrink-0" /> : null}
              </label>
            );
          })}
        </div>
        {errors.cancel_reason ? (
          <p role="alert" className="text-danger text-meta mt-1.5 font-medium">
            {errors.cancel_reason}
          </p>
        ) : null}
      </fieldset>

      <Field
        label={noteRequired ? "Izoh (majburiy)" : "Izoh"}
        htmlFor={`${idPrefix}-note`}
        className="mt-4"
        error={errors.cancel_note}
        hint={noteRequired ? "«Boshqa sabab» uchun nima bo'lganini yozing" : "Ixtiyoriy — tarixga yoziladi"}
      >
        <input
          ref={noteRef}
          id={`${idPrefix}-note`}
          value={note}
          maxLength={FIX_NOTE_MAX}
          disabled={disabled}
          required={noteRequired}
          placeholder="Qisqacha yozing"
          aria-invalid={Boolean(errors.cancel_note)}
          onChange={(event) => onNoteChange(event.target.value)}
          className={inputClass}
        />
      </Field>
    </>
  );
}
