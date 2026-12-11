"use client";

import type { UseMutationResult } from "@tanstack/react-query";
import { HandCoins, LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";

import { Field, inputClass } from "@/components/kit/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { createAttemptKey } from "@/lib/attempt-key";
import { formatClock, formatMoneyInput, formatSom, groupThousands, parseMoneyInput, todayIso } from "@/lib/format";
import type { LogisticsRef } from "@/lib/logistics";
import { cn } from "@/lib/utils";

import { receiptSignature } from "../api";
import type { CashReceiptInput, CashReceiptResult } from "../api";
import { cashErrorText, receiptLogistics } from "../cash";
import type { CashReceipt, CourierCash } from "../cash";
import { canCancelReceipt, receiptHint, receiptTarget, remainingDebt } from "../cash-view";
import { fullDate, moneyText } from "../display";
import type { CourierRef } from "../types";
import { useCourierDayLogistics } from "../use-courier-day-logistics";
import { useAddCashReceipt, useCancelCashReceipt } from "../use-sales-sheet";

/**
 * «Oldim» oynasi (hujjat 85 §2; logist Kassa'sidagi «Oldim» bilan bir xil
 * tartib): summa qolgan qarz bilan to'ldirilgan, izoh ixtiyoriy, kam yoki ko'p
 * yozilsa jonli ogohlantirish. Saqlangach jadval qayta so'raladi — yangi qarzni
 * server beradi. Shu kungi yozuvlar ro'yxati ham shu yerda: noto'g'ri yozilgani
 * «Bekor qilish» bilan o'chiriladi (server ruxsat bergan bo'lsa).
 *
 * Pul har filialda alohida (234-A §2.2): `fixed` — filial tanlangan jadval
 * (`cash_logistics`), pul shu filialdan olinadi; «Hammasi»da kuryer qarzi ikki va ko'p
 * filialda bo'lsa avval filial tanlanadi (`receiptTarget`).
 *
 * `cash` — jadvaldagi joriy raqamlar: yozuv bekor qilinsa oyna ochiq qoladi va
 * yangi raqamlar bilan qayta chiziladi.
 */
export function CashReceiptDialog({
  courier,
  date,
  cash,
  canAccept,
  fixed = null,
  onClose,
}: {
  courier: CourierRef;
  date: string;
  cash: CourierCash;
  canAccept: boolean;
  fixed?: LogisticsRef | null;
  onClose: () => void;
}) {
  const receive = useAddCashReceipt();
  const remaining = remainingDebt(cash);
  return (
    <Dialog open onOpenChange={(next) => !next && !receive.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle>
          <span data-no-translit>{courier.fullName}</span>
          {" — pul olish"}
        </DialogTitle>
        <DialogDescription>
          {fixed ? (
            <>
              <span className="text-ink font-semibold" data-no-translit>
                {fixed.name}
              </span>
              {" · "}
            </>
          ) : null}
          {`${fullDate(date)} · olinishi kerak ${moneyText(cash.dueTotal)}`}
          {cash.received ? ` · olindi ${moneyText(cash.received)} · qoldi ${moneyText(cash.closingDebt)}` : null}
        </DialogDescription>

        <ReceiptList receipts={cash.receipts} canAccept={canAccept} showLogistics={fixed === null} />

        {canAccept ? (
          // Qarz o'zgarsa (yozuv bekor qilindi) — forma yangi qoldiq bilan qayta to'ldiriladi.
          <ReceiptForm key={remaining} courier={courier} date={date} cash={cash} fixed={fixed} mutation={receive} onDone={onClose} />
        ) : (
          <div className="mt-5 flex justify-end">
            <Button type="button" variant="ghost" onClick={onClose}>
              Yopish
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

const amountDraft = (remaining: number | null) => (remaining !== null && remaining > 0 ? formatMoneyInput(remaining) : "");

function ReceiptForm({
  courier,
  date,
  cash,
  fixed,
  mutation,
  onDone,
}: {
  courier: CourierRef;
  date: string;
  cash: CourierCash;
  fixed: LogisticsRef | null;
  mutation: UseMutationResult<CashReceiptResult, Error, CashReceiptInput>;
  onDone: () => void;
}) {
  const id = useId();
  // 234-A §2.3: `400` dagi filiallar ro'yxati eslab qolinadi — tanlagich chiqadi va qayta yuboriladi.
  const day = useCourierDayLogistics(courier.id, date, "receipt");
  // 206 «Qo'shimcha»: bir urinish — bitta `Idempotency-Key`; qayta bosilsa server yozuvni takrorlamaydi.
  const [attempt] = useState(createAttemptKey);
  const [chosenId, setChosenId] = useState<number | null>(null);
  const choices = receiptLogistics(cash, day.known);
  const target = receiptTarget({ cash, choices, chosenId, fixed });
  const [draft, setDraft] = useState(amountDraft(target.remaining));
  /** Summani bosh kuryer o'zi yozdi — filial almashsa ham o'zgartirilmaydi. */
  const [typed, setTyped] = useState(false);
  const [note, setNote] = useState("");
  const amount = parseMoneyInput(draft);
  const valid = Number.isFinite(amount) && amount > 0;
  const waitingChoice = target.multi && target.chosen === null;
  const hint = valid && target.remaining !== null ? receiptHint(target.remaining, amount) : null;
  const serverError = mutation.isError
    ? cashErrorText(mutation.error, { fallback: "Pulni yozib bo'lmadi", forbidden: "Bu kuryer sizga biriktirilmagan" })
    : undefined;

  return (
    <form
      className="mt-4 flex flex-col gap-3"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!valid || waitingChoice || mutation.isPending) return;
        const input = { courierId: courier.id, date, amount, note, logisticsId: target.chosen?.id ?? null };
        // Filial boshqa — iz boshqa, demak yangi kalit (234-A §4.1).
        const idempotencyKey = attempt.keyFor(receiptSignature(input));
        mutation.mutate(
          { ...input, idempotencyKey },
          {
            onSuccess: (result) => {
              // `deduplicated` — takror so'rov, yozuv bitta: bu ham muvaffaqiyat, xato emas.
              toast.success(
                `${formatSom(amount)} olindi`,
                result.deduplicated ? { description: "Bu yozuv avval yozilgan edi — takror yozilmadi" } : undefined,
              );
              onDone();
            },
            onError: (error) => {
              attempt.settle(error);
              day.rememberFrom(error);
            },
          },
        );
      }}
    >
      {target.multi ? (
        <ReceiptLogisticsSelect
          choices={choices}
          cash={cash}
          value={target.chosen?.id ?? null}
          disabled={mutation.isPending}
          onChange={(next) => {
            setChosenId(next);
            mutation.reset();
            if (!typed) setDraft(amountDraft(receiptTarget({ cash, choices, chosenId: next, fixed }).remaining));
          }}
        />
      ) : null}
      <Field
        label="Olingan summa, so'm"
        htmlFor={`${id}-amount`}
        error={serverError ?? (draft && !valid ? "Summa noldan katta bo'lsin" : undefined)}
      >
        <input
          id={`${id}-amount`}
          autoFocus={!target.multi}
          inputMode="numeric"
          autoComplete="off"
          value={draft}
          aria-invalid={Boolean(serverError) || (Boolean(draft) && !valid)}
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            setDraft(formatMoneyInput(event.target.value));
            setTyped(true);
            if (mutation.isError) mutation.reset();
          }}
          className={cn(inputClass, "tabular text-lg2 font-semibold")}
        />
      </Field>
      <Field label="Izoh" htmlFor={`${id}-note`}>
        <input
          id={`${id}-note`}
          value={note}
          maxLength={255}
          placeholder="Ixtiyoriy"
          onChange={(event) => setNote(event.target.value)}
          className={inputClass}
        />
      </Field>
      {hint ? (
        <p role="status" className="bg-warn-soft text-warn rounded-lg px-3 py-2 text-meta font-medium">
          {hint.kind === "short"
            ? `Kam olindi: ${groupThousands(hint.amount)} — qarz bo'lib ertangi kunga qo'shiladi`
            : `Olinishi kerakdan ${groupThousands(hint.amount)} ko'p — ortig'i ertangi qarzdan ayriladi`}
        </p>
      ) : null}
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onDone} disabled={mutation.isPending}>
          Yopish
        </Button>
        <Button type="submit" disabled={!valid || waitingChoice || mutation.isPending}>
          {mutation.isPending ? <LoaderCircle className="animate-spin" /> : <HandCoins />}
          Oldim
        </Button>
      </div>
    </form>
  );
}

/**
 * Pul qaysi filialdan olinadi (234-A §2.2) — yonida shu filialdagi qarz (server soni).
 * Ortiqcha olingan pul boshqa filial qarzini yopmaydi, shuning uchun tanlov majburiy.
 */
function ReceiptLogisticsSelect({
  choices,
  cash,
  value,
  disabled,
  onChange,
}: {
  choices: readonly LogisticsRef[];
  cash: CourierCash;
  value: number | null;
  disabled: boolean;
  onChange: (id: number | null) => void;
}) {
  const id = useId();
  return (
    <Field
      label="Logistika"
      htmlFor={id}
      hint={value === null ? "Avval logistikani tanlang" : "Pul faqat shu logistika qarzidan ayriladi"}
    >
      <select
        id={id}
        autoFocus
        value={value === null ? "" : String(value)}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
        className={cn(inputClass, value === null && "text-ink-muted")}
      >
        <option value="">Logistikani tanlang</option>
        {choices.map((choice) => {
          const debt = cash.byLogistics.find((part) => part.logistics.id === choice.id)?.closingDebt ?? null;
          return (
            <option key={choice.id} value={String(choice.id)} data-no-translit>
              {debt !== null && debt > 0 ? `${choice.name} · ${groupThousands(debt)}` : choice.name}
            </option>
          );
        })}
      </select>
    </Field>
  );
}

/**
 * Shu kungi «Oldim» yozuvlari; bekor qilish — ikki qadam (tasodifiy bosish pulni o'chirmasin).
 * `showLogistics` — «Hammasi»da yozuv qaysi filialniki (234-A §2.2, server bersa).
 */
function ReceiptList({ receipts, canAccept, showLogistics }: { receipts: readonly CashReceipt[]; canAccept: boolean; showLogistics: boolean }) {
  const cancel = useCancelCashReceipt();
  const [confirming, setConfirming] = useState<number | null>(null);
  if (receipts.length === 0) return null;
  const today = todayIso();
  return (
    <section aria-label="Olingan pullar" className="mt-4">
      <h3 className="text-ink-muted text-meta font-semibold">Olingan pullar</h3>
      <ul className="border-line divide-line mt-1.5 divide-y rounded-xl border">
        {receipts.map((receipt) => (
          <li key={receipt.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
            <span className="text-ink tabular text-dense font-semibold">{moneyText(receipt.amount)}</span>
            <span className="text-ink-faint tabular text-meta">{receipt.at ? formatClock(receipt.at) : "—"}</span>
            {showLogistics && receipt.logistics ? (
              <span className="text-ink-muted text-meta font-medium" data-no-translit>
                {receipt.logistics.name}
              </span>
            ) : null}
            {receipt.byName ? (
              <span className="text-ink-muted text-meta" data-no-translit>
                {receipt.byName}
              </span>
            ) : null}
            {receipt.note ? (
              <span className="text-ink-faint min-w-0 truncate text-meta" title={receipt.note} data-no-translit>
                {receipt.note}
              </span>
            ) : null}
            {canAccept && canCancelReceipt(receipt, today) ? (
              confirming === receipt.id ? (
                <span className="ml-auto flex items-center gap-1.5">
                  <span className="text-danger text-meta font-medium">Bekor qilinsinmi?</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={cancel.isPending}
                    onClick={() =>
                      cancel.mutate(receipt.id, {
                        onSuccess: () => {
                          setConfirming(null);
                          toast.success(`${moneyText(receipt.amount)} so'm yozuvi bekor qilindi`);
                        },
                      })
                    }
                  >
                    {cancel.isPending ? <LoaderCircle className="animate-spin" /> : null}
                    Ha, bekor qilish
                  </Button>
                  <Button type="button" size="sm" variant="ghost" disabled={cancel.isPending} onClick={() => setConfirming(null)}>
                    Yo&apos;q
                  </Button>
                </span>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="ml-auto"
                  onClick={() => {
                    cancel.reset();
                    setConfirming(receipt.id);
                  }}
                >
                  Bekor qilish
                </Button>
              )
            ) : null}
          </li>
        ))}
      </ul>
      {cancel.isError ? (
        <p role="alert" className="text-danger mt-1.5 text-meta font-medium">
          {cashErrorText(cancel.error, {
            fallback: "Yozuvni bekor qilib bo'lmadi",
            forbidden: "Faqat bugun va o'zingiz yozgan yozuv bekor qilinadi",
          })}
        </p>
      ) : null}
    </section>
  );
}
