"use client";

import { cashErrorText } from "../cash";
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
 * jami ko'rinadi (noto'g'ri son tahrirga qo'yilmaydi).
 */
export function CourierDiscountEditor({ courier, date, cash }: { courier: CourierRef; date: string; cash: CourierCash }) {
  const day = useCourierDayLogistics(courier.id, date);
  const save = useSaveCourierDiscount(day.rememberFrom);
  if (cash.discountManual === null) {
    return <span className="text-ink tabular block text-right font-semibold whitespace-nowrap">{moneyText(cash.discountAmount)}</span>;
  }
  return (
    <LogisticsEntryEditor
      courier={courier}
      date={date}
      cash={cash}
      entry={cash.discountEntry}
      total={cash.discountManual}
      known={day.known}
      mutation={save}
      label={`${courier.fullName}: skidka, so'm`}
      successText={(amount, logistics) => {
        const text = amount === null ? `${courier.fullName}: skidka o'chirildi` : `${courier.fullName}: skidka saqlandi`;
        return logistics ? `${text} — ${logistics.name}` : text;
      }}
      errorText={(error) => cashErrorText(error, { fallback: "Skidkani saqlab bo'lmadi", forbidden: "Bu kuryer sizga biriktirilmagan" })}
      hint={discountHint(cash)}
    />
  );
}
