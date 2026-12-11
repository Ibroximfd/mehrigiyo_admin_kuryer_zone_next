"use client";

import type { UseMutationResult } from "@tanstack/react-query";
import { useId, useState } from "react";

import { inputClass } from "@/components/kit/field";
import { groupThousands } from "@/lib/format";
import type { LogisticsRef } from "@/lib/logistics";
import { cn } from "@/lib/utils";

import { entryTarget, logisticsAmountOf } from "../cash";
import type { CashEntry } from "../cash";
import { moneyText } from "../display";
import { AmountEditor } from "./amount-editor";

/**
 * Skidka, qo'lda Click va kuryer xizmati — logistika bilan (206 §5, egasi qarori B; xizmat —
 * 234-A §2.1). Bir kuryer + kun + logistika = bitta yozuv. Logistikalar ma'lum bo'lsa
 * (`choices` — chaqiruvchi yig'adi: skidka/Click uchun `editorLogistics`, xizmat uchun
 * `feeLogistics`; ikkitadan ko'p) — tanlagich oldindan: maydon tanlangan logistika yozuvini
 * tahrirlaydi, `0` — faqat o'sha yozuvni o'chiradi. Bilinmasa — avvalgidek kuryer-kun summasi;
 * server `400` bilan ro'yxat bersa (chaqiruvchi eslab qoladi) tanlagich chiqadi va qayta
 * yuboriladi. `fixed` — filial tanlangan jadval (234-A §3.1): tanlagichsiz, doim shu filial.
 * Jami va bo'linish — server sonlari, sayt qo'shmaydi.
 */
export function LogisticsEntryEditor<TInput>({
  choices,
  fixed = null,
  entry,
  total,
  mutation: save,
  label,
  toInput,
  successText,
  errorText,
  hint,
  hintIsUserText = false,
  warning = null,
  confirmBefore,
}: {
  choices: readonly LogisticsRef[];
  /** Javobdagi pul shu filialniki (`cash_logistics`) — yozuv doim shu filialga; `null` — tanlov qoidasi. */
  fixed?: LogisticsRef | null;
  /** Shu maydon yozuvi (`cash.discount`, `cash.online` yoki xizmat `fee`). */
  entry: CashEntry | null;
  /** Kuryer-kun qo'lda yozilgan jami (server); `fixed` da — shu filialniki. */
  total: number;
  mutation: UseMutationResult<void, Error, TInput>;
  label: string;
  /** Maydondagi summa (`null` — bo'sh yoki `0`) va logistika → so'rov; logistika `null` — kalitsiz. */
  toInput: (amount: number | null, logistics: LogisticsRef | null) => TInput;
  successText: (amount: number | null, logistics: LogisticsRef | null) => string;
  errorText: (error: unknown) => string;
  hint: string;
  hintIsUserText?: boolean;
  warning?: string | null;
  confirmBefore?: (amount: number | null) => string | null;
}) {
  const [chosenId, setChosenId] = useState<number | null>(null);
  const { multi, chosen, saved, draftKey } = entryTarget({ choices, chosenId, entry, total, fixed });

  return (
    <AmountEditor
      // Logistika almashsa maydon yangidan (`draftKey`): qoralama boshqa logistika yozuviga saqlanmaydi.
      key={draftKey}
      label={chosen ? `${label} — ${chosen.name}` : label}
      saved={saved !== null && saved > 0 ? saved : null}
      mutation={save}
      toInput={(amount) => toInput(amount, chosen)}
      successText={(amount) => successText(amount, chosen)}
      errorText={errorText}
      hint={hint}
      hintIsUserText={hintIsUserText}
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
        // Filial jadvalida hamma pul shu filialniki — bo'linish takror bo'lardi.
        fixed ? null : (
          <>
            {multi ? (
              <p className="text-ink-faint text-right text-fine whitespace-nowrap">
                {"jami "}
                <span className="tabular">{moneyText(total)}</span>
              </p>
            ) : null}
            <LogisticsSplit entry={entry} />
          </>
        )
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
