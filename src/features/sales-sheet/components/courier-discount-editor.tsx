"use client";

import type { LogisticsRef } from "@/lib/logistics";

import { cashErrorText, editorLogistics } from "../cash";
import type { CourierCash } from "../cash";
import { discountHint } from "../cash-view";
import { moneyText } from "../display";
import type { CourierRef } from "../types";
import { useCourierDayLogistics } from "../use-courier-day-logistics";
import { useSaveCourierDiscount } from "../use-sales-sheet";
import { LogisticsEntryEditor } from "./logistics-entry-editor";

/**
 * Skidka (hujjat 85 §2) — bosh kuryer o'zi yozadi, bir kuryer + bir kun (+
 * logistika, 206 §5) = bitta yozuv; `0` — o'chirish. «Olinishi kerak» va qarz
 * serverda qayta hisoblanadi. Server qo'lda yozilganini ajratib bermasa — faqat
 * jami ko'rinadi (noto'g'ri son tahrirga qo'yilmaydi). `fixed` — filial tanlangan
 * jadval (234-A §3.1): skidka shu filialniki va shu filialga yoziladi.
 */
export function CourierDiscountEditor({
  courier,
  date,
  cash,
  fixed = null,
}: {
  courier: CourierRef;
  date: string;
  cash: CourierCash;
  fixed?: LogisticsRef | null;
}) {
  const day = useCourierDayLogistics(courier.id, date);
  const save = useSaveCourierDiscount(day.rememberFrom);
  if (cash.discountManual === null) {
    return <span className="text-ink tabular block text-right font-semibold whitespace-nowrap">{moneyText(cash.discountAmount)}</span>;
  }
  return (
    <LogisticsEntryEditor
      choices={editorLogistics(cash, day.known)}
      fixed={fixed}
      entry={cash.discountEntry}
      total={cash.discountManual}
      mutation={save}
      label={`${courier.fullName}: skidka, so'm`}
      toInput={(amount, logistics) => ({ courierId: courier.id, date, amount: amount ?? 0, note: "", logisticsId: logistics?.id ?? null })}
      successText={(amount, logistics) => {
        const text = amount === null ? `${courier.fullName}: skidka o'chirildi` : `${courier.fullName}: skidka saqlandi`;
        return logistics ? `${text} — ${logistics.name}` : text;
      }}
      errorText={(error) => cashErrorText(error, { fallback: "Skidkani saqlab bo'lmadi", forbidden: "Bu kuryer sizga biriktirilmagan" })}
      hint={discountHint(cash)}
    />
  );
}
