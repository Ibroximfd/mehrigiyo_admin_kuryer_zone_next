"use client";

import type { LogisticsRef } from "@/lib/logistics";

import { cashErrorText, editorLogistics } from "../cash";
import type { CourierCash } from "../cash";
import { onlineHint } from "../cash-view";
import { moneyText } from "../display";
import { needsOnlineManualConfirm, onlineManualWarning } from "../online-manual";
import type { CourierRef } from "../types";
import { useCourierDayLogistics } from "../use-courier-day-logistics";
import { useSaveCourierOnline } from "../use-sales-sheet";
import { LogisticsEntryEditor } from "./logistics-entry-editor";

/**
 * Click/onlayn (egasi, 2026-11-20) — bosh kuryer o'zi yozadi, bir kuryer + bir
 * kun (+ logistika, 206 §5) = bitta yozuv; `0` — o'chirish. «Topshirishi kerak»
 * serverda qayta hisoblanadi. Server qo'lda yozilganini (`online_manual`) hali
 * bermasa — tizim summasi o'qish uchun (noto'g'ri son tahrirga qo'yilmaydi, hujjat 101 §1).
 * `fixed` — filial tanlangan jadval (234-A §3.1): Click shu filialniki va shu filialga yoziladi.
 */
export function CourierOnlineEditor({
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
  const save = useSaveCourierOnline(day.rememberFrom);
  if (cash.onlineManual === null) {
    return (
      <div className="text-right">
        <span className="text-ink tabular block font-semibold whitespace-nowrap">{moneyText(cash.onlineAmount)}</span>
        <span className="text-ink-faint block text-fine">Click · Payme</span>
      </div>
    );
  }
  return (
    <LogisticsEntryEditor
      choices={editorLogistics(cash, day.known)}
      fixed={fixed}
      entry={cash.onlineEntry}
      total={cash.onlineManual}
      mutation={save}
      label={`${courier.fullName}: Click, so'm`}
      toInput={(amount, logistics) => ({ courierId: courier.id, date, amount: amount ?? 0, note: "", logisticsId: logistics?.id ?? null })}
      successText={(amount, logistics) => {
        const text = amount === null ? `${courier.fullName}: Click o'chirildi` : `${courier.fullName}: Click saqlandi`;
        return logistics ? `${text} — ${logistics.name}` : text;
      }}
      errorText={(error) => cashErrorText(error, { fallback: "Click summasini saqlab bo'lmadi", forbidden: "Bu kuryer sizga biriktirilmagan" })}
      hint={onlineHint(cash)}
      // 193 §7.3: eshikdagi QR tizimga o'zi tushadi — qayta yozilsa qarz ikki marta kamayadi.
      warning={onlineManualWarning(cash)}
      confirmBefore={(amount) => (needsOnlineManualConfirm(amount, cash) ? onlineManualWarning(cash) : null)}
    />
  );
}
