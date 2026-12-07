"use client";

import type { UseMutationResult } from "@tanstack/react-query";
import { useId, useState } from "react";

import { inputClass } from "@/components/kit/field";
import { groupThousands } from "@/lib/format";
import { mergeLogistics } from "@/lib/logistics";
import type { LogisticsRef } from "@/lib/logistics";
import { cn } from "@/lib/utils";

import type { CourierCashEntryInput } from "../api";
import { entryLogistics, entryTarget, logisticsAmountOf } from "../cash";
import type { CashEntry, CourierCash } from "../cash";
import { moneyText } from "../display";
import type { CourierRef } from "../types";
import { AmountEditor } from "./amount-editor";

/**
 * Skidka va qo'lda Click — logistika bilan (206 §5, egasi qarori B). Bir kuryer +
 * kun + logistika = bitta yozuv. Logistikalar ma'lum bo'lsa (avvalgi `400`
 * ro'yxati yoki javobdagi `by_logistics`, ikkitadan ko'p) — tanlagich oldindan:
 * maydon tanlangan logistika yozuvini tahrirlaydi, `0` — faqat o'sha yozuvni
 * o'chiradi. Bilinmasa — avvalgidek kuryer-kun summasi; server `400` bilan
 * ro'yxat bersa tanlagich chiqadi va qayta yuboriladi. Jami va bo'linish —
 * server sonlari, sayt qo'shmaydi.
 *
 * `known` va `mutation` chaqiruvchidan: `useCourierDayLogistics` + saqlash hooki
 * (`400` ro'yxati `rememberFrom` bilan eslab qolinadi).
 */
export function LogisticsEntryEditor({
  courier,
  date,
  cash,
  entry,
  total,
  known,
  mutation: save,
  label,
  successText,
  errorText,
  hint,
  warning = null,
  confirmBefore,
}: {
  courier: CourierRef;
  date: string;
  cash: CourierCash;
  /** Shu maydon yozuvi (`cash.discount` yoki `cash.online`). */
  entry: CashEntry | null;
  /** Kuryer-kun qo'lda yozilgan jami (server). */
  total: number;
  /** Shu kuryer-kun uchun avval `400` bilan kelgan logistikalar. */
  known: readonly LogisticsRef[];
  mutation: UseMutationResult<void, Error, CourierCashEntryInput>;
  label: string;
  successText: (amount: number | null, logistics: LogisticsRef | null) => string;
  errorText: (error: unknown) => string;
  hint: string;
  warning?: string | null;
  confirmBefore?: (amount: number | null) => string | null;
}) {
  // Ikkala maydon (skidka, Click) bir kuryer-kun logistikalarini bo'lishadi.
  const choices = mergeLogistics(known, entryLogistics(cash.discountEntry), entryLogistics(cash.onlineEntry));
  const [chosenId, setChosenId] = useState<number | null>(null);
  const { multi, chosen, saved, draftKey } = entryTarget({ choices, chosenId, entry, total });

  return (
    <AmountEditor
      // Logistika almashsa maydon yangidan (`draftKey`): qoralama boshqa logistika yozuviga saqlanmaydi.
      key={draftKey}
      label={chosen ? `${label} — ${chosen.name}` : label}
      saved={saved !== null && saved > 0 ? saved : null}
      mutation={save}
      toInput={(amount) => ({ courierId: courier.id, date, amount: amount ?? 0, note: "", logisticsId: chosen?.id ?? null })}
      successText={(amount) => successText(amount, chosen)}
      errorText={errorText}
      hint={hint}
      warning={warning}
      confirmBefore={confirmBefore}
      blocked={multi && !chosen ? "Avval logistikani tanlang" : null}
      before={
        multi ? (
          <LogisticsSelect
            choices={choices}
            entry={entry}
            value={chosen?.id ?? null}
            disabled={save.isPending}
            onChange={(id) => {
              setChosenId(id);
              save.reset();
            }}
          />
        ) : null
      }
      after={
        <>
          {multi ? (
            <p className="text-ink-faint text-right text-fine whitespace-nowrap">
              {"jami "}
              <span className="tabular">{moneyText(total)}</span>
            </p>
          ) : null}
          <LogisticsSplit entry={entry} />
        </>
      }
    />
  );
}

function LogisticsSelect({
  choices,
  entry,
  value,
  disabled,
  onChange,
}: {
  choices: readonly LogisticsRef[];
  entry: CashEntry | null;
  value: number | null;
  disabled: boolean;
  onChange: (id: number | null) => void;
}) {
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="sr-only">
        Logistika
      </label>
      <select
        id={id}
        value={value === null ? "" : String(value)}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
        className={cn(inputClass, "h-8 px-2 text-fine", value === null && "text-ink-muted")}
      >
        <option value="">Logistikani tanlang</option>
        {choices.map((choice) => {
          const amount = logisticsAmountOf(entry, choice.id);
          return (
            <option key={choice.id} value={String(choice.id)} data-no-translit>
              {amount !== null && amount > 0 ? `${choice.name} · ${groupThousands(amount)}` : choice.name}
            </option>
          );
        })}
      </select>
    </>
  );
}

/**
 * Logistikalar bo'yicha bo'linish (206 §5, `by_logistics`) — summa ostida, server
 * sonlari. Eski logistikasiz yozuv bo'linishga kirmaydi; bo'sh — chizilmaydi.
 */
export function LogisticsSplit({ entry, className }: { entry: CashEntry | null; className?: string }) {
  if (!entry || entry.byLogistics.length === 0) return null;
  return (
    <ul className={cn("text-ink-faint flex flex-col text-right text-fine", className)}>
      {entry.byLogistics.map((part) => (
        <li key={part.logistics.id} className="whitespace-nowrap">
          <span data-no-translit>{part.logistics.name}</span>
          {": "}
          <span className="tabular">{moneyText(part.amount)}</span>
        </li>
      ))}
    </ul>
  );
}
