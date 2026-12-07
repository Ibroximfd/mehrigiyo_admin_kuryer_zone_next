"use client";

import type { UseMutationResult } from "@tanstack/react-query";
import { Check, LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/kit/confirm-dialog";
import { inputClass } from "@/components/kit/field";
import { Button } from "@/components/ui/button";
import { formatMoneyInput } from "@/lib/format";
import { cn } from "@/lib/utils";

import { feeAmountOf } from "../fee";

/**
 * Jadval katagidagi summa — bosh kuryer o'zi yozadigan pul (kuryer xizmati,
 * skidka): bir kuryer + bir kun = bitta yozuv. Saqlash ochiq amal: Enter yoki
 * «Saqlash» tugmasi (maydon o'zgarganda chiqadi); Esc — bekor. Bo'sh yoki `0` —
 * yozuv o'chadi (83 §3, 85 §2 da qoida bir xil). Saqlangach jadval qayta
 * so'raladi, shu kelguncha maydon «saqlanmoqda». Tahrir qilinmayotganda maydon
 * doim serverdagi summani ko'rsatadi.
 */
export function AmountEditor<TInput>({
  label,
  saved,
  mutation,
  toInput,
  successText,
  errorText,
  hint,
  hintIsUserText = false,
  warning = null,
  confirmBefore,
  before = null,
  after = null,
  blocked = null,
}: {
  /** Ekran o'quvchi yorlig'i (kuryer nomi bilan). */
  label: string;
  /** Serverdagi summa; `null` — yozilmagan. */
  saved: number | null;
  mutation: UseMutationResult<void, Error, TInput>;
  /** Maydondagi summa → so'rov; `null` — bo'sh yoki `0`. */
  toInput: (amount: number | null) => TInput;
  successText: (amount: number | null) => string;
  errorText: (error: unknown) => string;
  /** Xato yo'q paytda maydon ostidagi izoh. */
  hint: string;
  /** Izoh bosh kuryer yozgan matn — tarjima qilinmaydi, uzuni qisqartiriladi. */
  hintIsUserText?: boolean;
  /** Tahrir paytida izoh o'rnida turadigan ogohlantirish (masalan 193 §7.3); `null` — yo'q. */
  warning?: string | null;
  /** Saqlashdan oldin tasdiq kerakmi; matn — tasdiq oynasidagi oqibat, `null` — darhol saqlanadi. */
  confirmBefore?: (amount: number | null) => string | null;
  /** Maydon ustida (masalan logistika tanlagichi, 206 §5). */
  before?: React.ReactNode;
  /** Izoh ostida (masalan logistikalar bo'linishi). */
  after?: React.ReactNode;
  /** Saqlash hozircha mumkin emas — sababi izoh o'rnida, maydon va tugma o'chiq; `null` — ochiq. */
  blocked?: string | null;
}) {
  const id = useId();
  /** `null` — tahrir yo'q: serverdagi qiymat ko'rinadi. */
  const [edited, setEdited] = useState<string | null>(null);
  /** Tasdiq oynasidagi oqibat matni; `null` — oyna yopiq. */
  const [confirming, setConfirming] = useState<string | null>(null);

  const draft = edited ?? (saved === null ? "" : formatMoneyInput(saved));
  const amount = feeAmountOf(draft);
  const dirty = edited !== null && amount !== saved;
  const error = mutation.isError ? errorText(mutation.error) : null;

  const cancel = () => {
    setEdited(null);
    mutation.reset();
  };

  const save = () => {
    setConfirming(null);
    mutation.mutate(toInput(amount), {
      onSuccess: () => {
        setEdited(null);
        toast.success(successText(amount));
      },
    });
  };

  const submit = () => {
    if (!dirty || mutation.isPending || blocked !== null) return;
    const consequence = confirmBefore?.(amount) ?? null;
    if (consequence) {
      setConfirming(consequence);
      return;
    }
    save();
  };

  const showWarning = warning !== null && edited !== null && !error;

  return (
    <form
      className="flex flex-col gap-1"
      aria-busy={mutation.isPending}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {before}
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        value={draft}
        disabled={mutation.isPending || blocked !== null}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-note`}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          setEdited(formatMoneyInput(event.target.value));
          if (mutation.isError) mutation.reset();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") cancel();
        }}
        className={cn(inputClass, "tabular h-9 px-2 text-right font-semibold")}
      />
      {error ? (
        <p id={`${id}-note`} role="alert" className="text-danger text-right text-fine font-medium">
          {error}
        </p>
      ) : blocked !== null ? (
        <p id={`${id}-note`} role="status" className="text-warn text-right text-fine font-medium">
          {blocked}
        </p>
      ) : showWarning ? (
        <p id={`${id}-note`} role="status" className="bg-warn-soft text-warn rounded-md px-1.5 py-1 text-right text-fine font-medium">
          {warning}
        </p>
      ) : hintIsUserText ? (
        <p id={`${id}-note`} className="text-ink-faint truncate text-right text-fine" title={hint} data-no-translit>
          {hint}
        </p>
      ) : (
        <p id={`${id}-note`} className="text-ink-faint text-right text-fine">
          {hint}
        </p>
      )}
      {after}
      {(dirty && blocked === null) || mutation.isPending ? (
        <Button type="submit" size="sm" disabled={mutation.isPending}>
          {mutation.isPending ? <LoaderCircle className="animate-spin" /> : <Check />}
          Saqlash
        </Button>
      ) : null}
      {confirmBefore ? (
        <ConfirmDialog
          open={confirming !== null}
          onOpenChange={(next) => (next ? null : setConfirming(null))}
          title="Summa tizimdagi QR ga teng yoki katta"
          consequence={confirming ?? undefined}
          confirmLabel="Baribir saqlash"
          isPending={mutation.isPending}
          onConfirm={save}
        />
      ) : null}
    </form>
  );
}
